// SCHEMA: the shape of one document in the "messages" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// timestamps: true adds createdAt and updatedAt automatically
@Schema({ collection: 'messages', timestamps: true })
export class Message {
  // The group (it lives in group-service). Indexed, because we always search by it.
  @Prop({ type: String, required: true, index: true })
  groupId: string;

  // Who wrote it: taken from the verified token, never from the client
  @Prop({ type: String, required: true })
  userId: string;

  @Prop({ type: String, required: true })
  userName: string;

  @Prop({ type: String, required: true, maxlength: 500 })
  text: string;

  // Filled by "timestamps: true"
  createdAt: Date;
  updatedAt: Date;
}

export type MessageDocument = HydratedDocument<Message>;
export const MessageSchema = SchemaFactory.createForClass(Message);
