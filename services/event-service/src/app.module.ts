// The root module: it connects the database, sets up JWT and loads the events module.
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { EventsModule } from './events/events.module';

@Module({
  imports: [
    // This service has its OWN database (campus_events)
    MongooseModule.forRoot(process.env.MONGODB_URI as string),

    // global: true means the guard can use JwtService in any module
    JwtModule.register({ global: true, secret: process.env.JWT_SECRET }),

    EventsModule,
  ],
})
export class AppModule {}
