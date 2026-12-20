// SCHEMA: the shape of one document in the "groups" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// timestamps: true adds createdAt and updatedAt automatically
@Schema({ collection: 'groups', timestamps: true })
export class Group {
  // The course this group belongs to (the course lives in course-service).
  // unique: true -> exactly one group per course.
  @Prop({ type: String, required: true, unique: true })
  courseId: string;

  @Prop({ type: String, required: true })
  courseTitle: string;

  // The ids (token "sub") of the students in the group
  @Prop({ type: [String], default: [] })
  members: string[];

  // Filled by "timestamps: true"
  createdAt: Date;
  updatedAt: Date;
}

export type GroupDocument = HydratedDocument<Group>;
export const GroupSchema = SchemaFactory.createForClass(Group);
