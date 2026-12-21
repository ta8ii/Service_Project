// SERVICE: saves the webhook and updates the order.
import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Order } from '../orders/schemas/orders.schema';
import { PaymentWebhookDto } from './dto/create-webhooks.dto';
import { WebhookEvent } from './schemas/webhooks.schema';

@Injectable()
export class WebhooksService {
  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<Order>,
    @InjectModel(WebhookEvent.name)
    private readonly webhookEventModel: Model<WebhookEvent>,
  ) {}

  // The newest webhooks first
  findAll() {
    return this.webhookEventModel.find().sort({ receivedAt: -1 }).limit(100).lean();
  }

  async handlePayment(dto: PaymentWebhookDto) {
    // Step 1: keep a log of EVERY webhook, even duplicates
    await this.webhookEventModel.create({
      orderId: dto.orderId,
      status: dto.status,
      paymentRef: dto.paymentRef,
    });

    // Step 2: update the order, but only if it is not paid yet.
    // Payment companies may send the same webhook twice. A paid order must stay paid.
    // The rule and the change happen in ONE database step.
    const updated = await this.orderModel.findOneAndUpdate(
      { _id: dto.orderId, paymentStatus: { $ne: 'paid' } },
      { paymentStatus: dto.status, paymentRef: dto.paymentRef },
    );

    if (!updated) {
      const exists = await this.orderModel.exists({ _id: dto.orderId });
      if (!exists) throw new NotFoundException('Order not found');
      // The order is already paid: a duplicate, so we ignore it
      console.log(`Duplicate webhook ignored for order ${dto.orderId}`);
    } else {
      console.log(`Order ${dto.orderId} is now ${dto.status} (${dto.paymentRef})`);
    }

    return { received: true };
  }
}
