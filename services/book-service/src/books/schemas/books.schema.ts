// SCHEMA: the shape of one document in the "books" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// timestamps: true adds createdAt and updatedAt automatically
@Schema({ collection: 'books', timestamps: true })
export class Book {
  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: String, required: true })
  author: string;

  // The id of a course in Student 1's course-service (a book may belong to no course)
  @Prop({ type: String })
  courseId?: string;

  @Prop({ type: Number, required: true, min: 1 })
  totalCopies: number;

  // Goes down by 1 when a copy is borrowed, up by 1 when it is returned
  @Prop({ type: Number, required: true, min: 0 })
  availableCopies: number;

  // Filled by "timestamps: true"
  createdAt: Date;
  updatedAt: Date;
}

export type BookDocument = HydratedDocument<Book>;
export const BookSchema = SchemaFactory.createForClass(Book);
