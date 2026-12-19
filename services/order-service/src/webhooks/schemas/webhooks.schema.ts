// SCHEMA: one document in "webhookevents" = one webhook we received.
// It is a log: we can show in the discussion exactly what the payment company sent, and when.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'webhookevents' })
export class WebhookEvent {
  @Prop({ type: String, required: true })
  orderId: string;

  // "paid" or "failed"
  @Prop({ type: String, required: true })
  status: string;

  @Prop({ type: String, required: true })
  paymentRef: string;

  @Prop({ type: Date, default: Date.now })
  receivedAt: Date;
}

export type WebhookEventDocument = HydratedDocument<WebhookEvent>;
export const WebhookEventSchema = SchemaFactory.createForClass(WebhookEvent);
