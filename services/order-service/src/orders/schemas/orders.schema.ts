// SCHEMA: the shape of one document in the "orders" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type PaymentStatus = 'pending' | 'paid' | 'failed';

// One line of the order. _id: false = no extra id for each line.
@Schema({ _id: false })
export class OrderItem {
  @Prop({ type: String, required: true })
  menuItemId: string;

  // name and price are COPIED from menu-service when the order is made,
  // so a later price change does not change old orders
  @Prop({ type: String, required: true })
  name: string;

  @Prop({ type: Number, required: true })
  price: number;

  @Prop({ type: Number, required: true, min: 1 })
  qty: number;
}
const OrderItemSchema = SchemaFactory.createForClass(OrderItem);

// timestamps: true adds createdAt and updatedAt automatically
@Schema({ collection: 'orders', timestamps: true })
export class Order {
  // The student's id, taken from the login token
  @Prop({ type: String, required: true })
  userId: string;

  @Prop({ type: [OrderItemSchema], required: true })
  items: OrderItem[];

  // The sum of price * qty, in EGP. Computed by the server, never sent by the client.
  @Prop({ type: Number, required: true })
  total: number;

  // Optional: the order is for an event (Student 4's event-service)
  @Prop({ type: String })
  eventId?: string;

  @Prop({ type: String })
  eventTitle?: string;

  // Changed by the webhook, not by the student
  @Prop({ type: String, enum: ['pending', 'paid', 'failed'], default: 'pending' })
  paymentStatus: PaymentStatus;

  // The payment company's reference, for example "PAY-7K2M9Q"
  @Prop({ type: String })
  paymentRef?: string;

  // Filled by "timestamps: true"
  createdAt: Date;
  updatedAt: Date;
}

export type OrderDocument = HydratedDocument<Order>;
export const OrderSchema = SchemaFactory.createForClass(Order);
