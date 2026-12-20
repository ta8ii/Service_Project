import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { HttpModule } from '@nestjs/axios';
import { MongooseModule } from '@nestjs/mongoose';

import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { TrackingGateway } from '../tracking/tracking.gateway';
import { Trip, TripSchema } from './schemas/trip.schema';

@Module({
  imports: [
    JwtModule.register({}),
    HttpModule,

    MongooseModule.forFeature([
      {
        name: Trip.name,
        schema: TripSchema,
      },
    ]),
  ],

  controllers: [TripsController],

  providers: [
    TripsService,
    JwtAuthGuard,
    RolesGuard,
    TrackingGateway,
  ],
})
export class TripsModule {}