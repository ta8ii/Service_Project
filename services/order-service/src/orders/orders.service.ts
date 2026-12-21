// SERVICE: the business logic, the database work and the calls to other services.
import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { Model } from 'mongoose';
import { CreateOrderDto } from './dto/create-orders.dto';
import { Order, OrderItem } from './schemas/orders.schema';

type MenuItem = { _id: string; name: string; price: number; available: boolean };
type CampusEvent = { _id: string; title: string };

@Injectable()
export class OrdersService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
  ) {}

  async create(dto: CreateOrderDto, userId: string, authorization: string) {
    // Step 1: read every item from menu-service (in parallel).
    // We NEVER trust a price that comes from the browser.
    const items: OrderItem[] = await Promise.all(
      dto.items.map(async (line) => {
        const item = await this.getMenuItem(line.menuItemId, authorization);
        return { menuItemId: line.menuItemId, name: item.name, price: item.price, qty: line.qty };
      }),
    );
    const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);

    // Step 2 (INTEGRATION with Student 4): check the event and copy its title
    let eventTitle: string | undefined;
    if (dto.eventId) {
      eventTitle = (await this.getEvent(dto.eventId, authorization)).title;
    }

    // Step 3: save. paymentStatus is "pending" by default.
    return this.orderModel.create({
      userId,
      items,
      total,
      eventId: dto.eventId,
      eventTitle,
    });
  }

  // All orders of all students, the newest first (admin only, checked in the controller)
  findAll() {
    return this.orderModel.find().sort({ createdAt: -1 }).limit(200).lean();
  }

  // My orders, the newest first
  findMine(userId: string) {
    return this.orderModel.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  // One order, only if it belongs to this student
  async findOneOfMine(id: string, userId: string) {
    const order = await this.orderModel.findById(id).lean();
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) {
      throw new ForbiddenException('This is not your order');
    }
    return order;
  }

  async pay(id: string, userId: string) {
    const order = await this.findOneOfMine(id, userId);
    if (order.paymentStatus === 'paid') {
      throw new BadRequestException('This order is already paid');
    }

    // A failed order can be tried again, so it goes back to "pending"
    if (order.paymentStatus === 'failed') {
      await this.orderModel.updateOne({ _id: id }, { paymentStatus: 'pending' });
    }

    // Ask the payment company to charge. It answers at once (202) and
    // tells us the result LATER by calling our webhook URL.
    const publicUrl = process.env.PUBLIC_URL;
    try {
      await axios.post(
        `${publicUrl}/fake-payment/charge`,
        {
          orderId: id,
          amount: order.total,
          callbackUrl: `${publicUrl}/webhooks/payment`,
        },
        { timeout: 10000 },
      );
    } catch {
      throw new BadGatewayException('The payment company is not available right now');
    }

    return { message: 'Payment started' };
  }

  // Read one menu item. 400 if it does not exist or is sold out, 502 if menu-service is down.
  private async getMenuItem(id: string, authorization: string): Promise<MenuItem> {
    let item: MenuItem;
    try {
      const response = await axios.get(`${process.env.MENU_SERVICE_URL}/menu/${id}`, {
        headers: { Authorization: authorization }, // forward the user's token (team contract)
        timeout: 10000, // wait 10 seconds at most
      });
      item = response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new BadRequestException(`Menu item ${id} does not exist`);
      }
      throw new BadGatewayException('menu-service is not available right now');
    }
    if (!item.available) {
      throw new BadRequestException(`${item.name} is not available now`);
    }
    return item;
  }

  // INTEGRATION: ask Student 4's event-service for the event
  private async getEvent(id: string, authorization: string): Promise<CampusEvent> {
    try {
      const response = await axios.get(`${process.env.EVENT_SERVICE_URL}/events/${id}`, {
        headers: { Authorization: authorization },
        timeout: 10000,
      });
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new BadRequestException('Event not found');
      }
      // 502 = our service is fine, but the other service did not answer
      throw new BadGatewayException('event-service is not available right now');
    }
  }
}
