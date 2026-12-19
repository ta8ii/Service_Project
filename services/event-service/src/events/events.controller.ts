// CONTROLLER: connects each URL to a method. It has no business logic,
// it only receives the request and calls the service.
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateEventDto } from './dto/create-events.dto';
import { UpdateTicketsDto } from './dto/update-tickets.dto';
import { EventsService } from './events.service';

@Controller('events')
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  // GET /events -> upcoming events (public)
  @Get()
  findUpcoming() {
    return this.eventsService.findUpcoming();
  }

  // GET /events/:id -> one event (public)
  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.eventsService.findOne(id);
  }

  // GET /events/:id/stats -> REAL-TIME endpoint, called every 5 seconds (public)
  @Get(':id/stats')
  getStats(@Param('id', ParseObjectIdPipe) id: string) {
    return this.eventsService.getStats(id);
  }

  // GET /events/:id/trips -> INTEGRATION with Student 6's trip-service (public)
  @Get(':id/trips')
  getTrips(@Param('id', ParseObjectIdPipe) id: string) {
    return this.eventsService.getTrips(id);
  }

  // POST /events -> create an event (admin only)
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreateEventDto) {
    return this.eventsService.create(dto);
  }

  // PATCH /events/:id/tickets -> called by ticket-service
  @Patch(':id/tickets')
  @UseGuards(JwtAuthGuard)
  updateTickets(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateTicketsDto,
  ) {
    return this.eventsService.updateTickets(id, dto.change);
  }

  // PATCH /events/:id/attendance -> called by ticket-service on check-in
  @Patch(':id/attendance')
  @UseGuards(JwtAuthGuard)
  addAttendance(@Param('id', ParseObjectIdPipe) id: string) {
    return this.eventsService.addAttendance(id);
  }
}
