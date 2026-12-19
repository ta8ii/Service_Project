import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { CoursesModule } from './courses/courses.module';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGODB_URI!),
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET, // only used to verify tokens
    }),
    CoursesModule,
  ],
})
export class AppModule {}
