// MODULE: groups everything about events (controller + service + schema).
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';
import { CampusEvent, CampusEventSchema } from './schemas/events.schema';

@Module({
  imports: [
    // Makes the "events" collection available inside EventsService
    MongooseModule.forFeature([
      { name: CampusEvent.name, schema: CampusEventSchema },
    ]),
  ],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
