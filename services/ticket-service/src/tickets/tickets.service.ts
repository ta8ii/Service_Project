// SERVICE: the business logic and the database work.
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { randomInt } from 'crypto';
import { Model } from 'mongoose';
import { Ticket } from './schemas/tickets.schema';

@Injectable()
export class TicketsService {
  constructor(
    @InjectModel(Ticket.name) private readonly ticketModel: Model<Ticket>,
  ) {}

  async create(eventId: string, userId: string, authorization: string) {
    // Step 1: one ticket per student per event
    const existing = await this.ticketModel.exists({ userId, eventId });
    if (existing) {
      throw new ConflictException('You already have a ticket for this event');
    }

    // Step 2: ask event-service to take one ticket (it answers with the event)
    const event = await this.changeTicketsLeft(eventId, -1, authorization);

    // Step 3: save the ticket in our own database
    try {
      return await this.ticketModel.create({
        userId,
        eventId,
        eventTitle: event.title,
        code: this.generateCode(),
      });
    } catch (error: any) {
      // Saving failed, so give the ticket back. Otherwise it would be lost.
      await this.changeTicketsLeft(eventId, 1, authorization);

      // 11000 = MongoDB "duplicate" error. It happens when the student
      // clicks twice very fast and both requests pass step 1.
      if (error.code === 11000) {
        throw new ConflictException('You already have a ticket for this event');
      }
      throw error;
    }
  }

  // My tickets, the newest first
  findAll() {
    return this.ticketModel.find().sort({ createdAt: -1 }).limit(200).lean();
  }

  findMine(userId: string) {
    return this.ticketModel.find({ userId }).sort({ createdAt: -1 }).lean();
  }

  async checkIn(id: string, authorization: string) {
    // "checkedIn: false" is part of the search, so a ticket is used only once
    const ticket = await this.ticketModel
      .findOneAndUpdate(
        { _id: id, checkedIn: false },
        { checkedIn: true },
        { returnDocument: 'after' },
      )
      .lean();

    if (!ticket) {
      const exists = await this.ticketModel.exists({ _id: id });
      if (!exists) throw new NotFoundException('Ticket not found');
      throw new BadRequestException('This ticket is already checked in');
    }

    // Tell event-service that one more student attended
    try {
      await axios.patch(
        `${process.env.EVENT_SERVICE_URL}/events/${ticket.eventId}/attendance`,
        {},
        { headers: { Authorization: authorization }, timeout: 60000 },
      );
    } catch {
      // event-service did not count it, so undo the check-in. The admin can try again.
      await this.ticketModel.updateOne({ _id: id }, { checkedIn: false });
      throw new BadGatewayException('event-service is not available right now');
    }
    return ticket;
  }

  // Calls PATCH /events/:id/tickets on event-service (service to service)
  private async changeTicketsLeft(
    eventId: string,
    change: 1 | -1,
    authorization: string,
  ) {
    try {
      const response = await axios.patch(
        `${process.env.EVENT_SERVICE_URL}/events/${eventId}/tickets`,
        { change },
        // 60 seconds, because a free Render service may need time to wake up
        { headers: { Authorization: authorization }, timeout: 60000 },
      );
      return response.data;
    } catch (error: any) {
      // Turn event-service's answer into a clear answer for our user
      const status = error.response?.status;
      if (status === 404) throw new NotFoundException('Event not found');
      if (status === 400) throw new ConflictException('Sold out');
      throw new BadGatewayException('event-service is not available right now');
    }
  }

  // "TCK-" + 6 random characters. No 0/O or 1/I, because they look the same.
  private generateCode(): string {
    const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'TCK-';
    for (let i = 0; i < 6; i++) {
      code += characters[randomInt(characters.length)];
    }
    return code;
  }
}
