import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Headers,
  UseGuards,
  Param,
  Req,
} from '@nestjs/common';

import { TripsService } from './trips.service';
import { CreateTripDto } from './dto/create-trip.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { TrackingGateway } from '../tracking/tracking.gateway';

@Controller('trips')
export class TripsController {
  constructor(
    private readonly tripsService: TripsService,
    private readonly trackingGateway: TrackingGateway,
  ) {}

  // Retrieve all trips
  @Get()
  findAll(@Query('eventId') eventId?: string) {
    return this.tripsService.findAll(eventId);
  }

  // Retrieve my booked trips
  @Get('me')
  @UseGuards(JwtAuthGuard)
  findMyTrips(
    @Req() request: { user: { sub: string } },
  ) {
    return this.tripsService.findMyTrips(
      request.user.sub,
    );
  }

  // Retrieve a specific trip
  @Get(':id')
  findOne(
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    return this.tripsService.findOne(id);
  }

  // Create a trip (admin only)
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(
    @Body() dto: CreateTripDto,
    @Headers('authorization') authorization: string,
  ) {
    return this.tripsService.create(
      dto,
      authorization,
    );
  }

  // Book a bus seat
  @Post(':id/book')
  @UseGuards(JwtAuthGuard)
  book(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: { user: { sub: string } },
  ) {
    return this.tripsService.book(
      id,
      request.user.sub,
    );
  }

  // Start a trip (admin only)
  @Post(':id/start')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  start(
    @Param('id', ParseObjectIdPipe) id: string,
  ) {
    return this.tripsService.start(
      id,
      (data) =>
        this.trackingGateway.broadcastLocation(data),
    );
  }
}