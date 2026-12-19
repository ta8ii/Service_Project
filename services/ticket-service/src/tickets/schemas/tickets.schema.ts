// SCHEMA: the shape of one document in the "tickets" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// timestamps: true adds createdAt and updatedAt automatically
@Schema({ collection: 'tickets', timestamps: true })
export class Ticket {
  // Who owns the ticket (the "sub" field of the login token)
  @Prop({ type: String, required: true })
  userId: string;

  // The id of the event. The event itself lives in event-service's database.
  @Prop({ type: String, required: true })
  eventId: string;

  // A copy of the title, so "my tickets" does not need to call event-service
  @Prop({ type: String })
  eventTitle?: string;

  // Example: TCK-7KQ2MX
  @Prop({ type: String, required: true, unique: true })
  code: string;

  @Prop({ type: Boolean, default: false })
  checkedIn: boolean;

  // Filled by "timestamps: true"
  createdAt: Date;
  updatedAt: Date;
}

export type TicketDocument = HydratedDocument<Ticket>;
export const TicketSchema = SchemaFactory.createForClass(Ticket);

// The same user + the same event can exist only once:
// one ticket per student per event. MongoDB itself enforces this.
TicketSchema.index({ userId: 1, eventId: 1 }, { unique: true });
