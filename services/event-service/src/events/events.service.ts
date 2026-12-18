// SERVICE: the business logic and the database work.
import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { Model } from 'mongoose';
import { CreateEventDto } from './dto/create-events.dto';
import { CampusEvent } from './schemas/events.schema';

@Injectable()
export class EventsService implements OnModuleInit {
  constructor(
    @InjectModel(CampusEvent.name)
    private readonly eventModel: Model<CampusEvent>,
  ) {}

  // Nest calls this once when the app starts. It adds 2 demo events if there are none.
  async onModuleInit() {
    const count = await this.eventModel.countDocuments();
    if (count > 0) return;

    await this.eventModel.create([
      {
        title: 'Tech Talk: AI on Campus',
        description: 'A short talk about using AI in student projects.',
        location: 'Main Auditorium',
        date: this.daysFromNow(60),
        totalTickets: 10, // only 10, so it is easy to demo
        ticketsLeft: 10,
      },
      {
        title: 'Spring Music Festival',
        description: 'Student bands, food stalls and games.',
        location: 'Central Garden',
        date: this.daysFromNow(90),
        totalTickets: 200,
        ticketsLeft: 200,
      },
    ]);
    console.log('Added 2 demo events');
  }

  // Upcoming events only, the nearest one first
  findUpcoming() {
    return this.eventModel
      .find({ date: { $gte: new Date() } })
      .sort({ date: 1 })
      .lean();
  }

  async findOne(id: string) {
    const event = await this.eventModel.findById(id).lean();
    if (!event) throw new NotFoundException('Event not found');
    return event;
  }

  create(dto: CreateEventDto) {
    // A new event starts with all its tickets available
    return this.eventModel.create({ ...dto, ticketsLeft: dto.totalTickets });
  }

  // change = -1 (ticket taken) or 1 (ticket given back)
  async updateTickets(id: string, change: 1 | -1) {
    const event = await this.findOne(id); // 404 if it does not exist

    // The rule that must be true at the moment of the update
    const rule =
      change === -1
        ? { ticketsLeft: { $gt: 0 } } // there is at least one ticket
        : { ticketsLeft: { $lt: event.totalTickets } }; // not already full

    // ATOMIC: MongoDB checks the rule and changes the number in ONE step.
    // If two students want the last ticket together, only one of them gets it.
    const updated = await this.eventModel
      .findOneAndUpdate(
        { _id: id, ...rule },
        { $inc: { ticketsLeft: change } },
        { returnDocument: 'after' }, // give back the event AFTER the change
      )
      .lean();

    if (!updated) {
      throw new BadRequestException(
        change === -1 ? 'Sold out' : 'All tickets are already available',
      );
    }
    return updated;
  }

  async addAttendance(id: string) {
    const updated = await this.eventModel
      .findByIdAndUpdate(id, { $inc: { attendedCount: 1 } }, { returnDocument: 'after' })
      .lean();
    if (!updated) throw new NotFoundException('Event not found');
    return updated;
  }

  // REAL-TIME (short polling): browsers call this every 5 seconds, so it is kept light:
  //  - select: read only the fields we need
  //  - lean: return plain data instead of heavy Mongoose documents
  async getStats(id: string) {
    const event = await this.eventModel
      .findById(id)
      .select('totalTickets ticketsLeft attendedCount updatedAt')
      .lean();
    if (!event) throw new NotFoundException('Event not found');

    return {
      ticketsLeft: event.ticketsLeft,
      totalTickets: event.totalTickets,
      sold: event.totalTickets - event.ticketsLeft,
      attendedCount: event.attendedCount,
      updatedAt: event.updatedAt,
    };
  }

  // INTEGRATION: ask Student 6's trip-service which buses go to this event
  async getTrips(id: string) {
    const event = await this.findOne(id);

    try {
      const response = await axios.get(
        `${process.env.TRIP_SERVICE_URL}/trips`,
        { params: { eventId: id }, timeout: 10000 }, // wait 10 seconds at most
      );
      return {
        event: { id, title: event.title },
        trips: response.data,
      };
    } catch {
      // 502 = our service is fine, but the other service did not answer
      throw new BadGatewayException('trip-service is not available right now');
    }
  }

  // A small helper for the demo events
  private daysFromNow(days: number): Date {
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }
}
