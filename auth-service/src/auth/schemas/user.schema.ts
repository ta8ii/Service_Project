import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserRole = 'student' | 'admin';

@Schema({ collection: 'users', timestamps: true, versionKey: false })
export class User {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ type: String, enum: ['student', 'admin'], default: 'student' })
  role: UserRole;

  // Student profile (all optional, so old accounts keep working)
  @Prop({ trim: true })
  studentId?: string;

  @Prop({ trim: true })
  faculty?: string;

  @Prop({ trim: true })
  major?: string;

  @Prop({ min: 1, max: 7 })
  year?: number;

  @Prop({ trim: true })
  phone?: string;

  @Prop({ trim: true })
  bio?: string;

  createdAt?: Date;
}

export type UserDocument = HydratedDocument<User>;
export const UserSchema = SchemaFactory.createForClass(User);
