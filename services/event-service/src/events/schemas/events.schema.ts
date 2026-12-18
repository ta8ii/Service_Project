// SCHEMA: the shape of one document in the "events" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// timestamps: true adds createdAt and updatedAt automatically
@Schema({ collection: 'events', timestamps: true })
export class CampusEvent {
  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: String })
  description?: string;

  @Prop({ type: String, required: true })
  location: string;

  @Prop({ type: Date, required: true })
  date: Date;

  @Prop({ type: Number, required: true, min: 1 })
  totalTickets: number;

  // Goes down by 1 when a ticket is taken
  @Prop({ type: Number, required: true, min: 0 })
  ticketsLeft: number;

  // Goes up by 1 when a student is checked in
  @Prop({ type: Number, default: 0 })
  attendedCount: number;

  // Filled by "timestamps: true"
  createdAt: Date;
  updatedAt: Date;
}

export type CampusEventDocument = HydratedDocument<CampusEvent>;
export const CampusEventSchema = SchemaFactory.createForClass(CampusEvent);
