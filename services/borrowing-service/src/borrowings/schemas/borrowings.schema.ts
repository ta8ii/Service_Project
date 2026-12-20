// SCHEMA: the shape of one document in the "borrowings" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

@Schema({ collection: 'borrowings' })
export class Borrowing {
  // The "sub" of the JWT: who borrowed the book
  @Prop({ type: String, required: true })
  userId: string;

  // The id of the book in book-service
  @Prop({ type: String, required: true })
  bookId: string;

  // A copy of the title, so "my borrowings" needs no call to book-service
  @Prop({ type: String })
  bookTitle: string;

  @Prop({ type: String, enum: ['borrowed', 'returned'], default: 'borrowed' })
  status: 'borrowed' | 'returned';

  @Prop({ type: Date, default: Date.now })
  borrowedAt: Date;

  @Prop({ type: Date })
  returnedAt?: Date;
}

export type BorrowingDocument = HydratedDocument<Borrowing>;
export const BorrowingSchema = SchemaFactory.createForClass(Borrowing);
