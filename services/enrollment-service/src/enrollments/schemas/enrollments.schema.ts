import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ collection: 'enrollments', timestamps: true, versionKey: false })
export class Enrollment {
  @Prop({ required: true })
  userId: string;

  @Prop()
  userName: string;

  @Prop({ required: true })
  courseId: string;

  @Prop()
  courseTitle: string;
}

export const EnrollmentSchema = SchemaFactory.createForClass(Enrollment);
// A student can enroll in the same course only once
EnrollmentSchema.index({ userId: 1, courseId: 1 }, { unique: true });
