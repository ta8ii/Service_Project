// CONTROLLER: connects each URL to a method. It has no business logic,
// it only receives the request and calls the service.
import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard, RequestWithUser } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateTicketDto } from './dto/create-tickets.dto';
import { TicketsService } from './tickets.service';

@Controller('tickets')
@UseGuards(JwtAuthGuard) // every route in this controller needs a login
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  // POST /tickets -> get a ticket for an event
  // We also read the Authorization header, to forward it to event-service
  @Post()
  create(
    @Body() dto: CreateTicketDto,
    @Req() request: RequestWithUser,
    @Headers('authorization') authorization: string,
  ) {
    return this.ticketsService.create(
      dto.eventId,
      request.user.sub,
      authorization,
    );
  }

  // GET /tickets -> every ticket (admin dashboard)
  @Get()
  @UseGuards(RolesGuard)
  @Roles('admin')
  findAll() {
    return this.ticketsService.findAll();
  }

  // GET /tickets/me -> my tickets
  @Get('me')
  findMine(@Req() request: RequestWithUser) {
    return this.ticketsService.findMine(request.user.sub);
  }

  // PATCH /tickets/:id/checkin -> the student arrived at the event (admin only)
  @Patch(':id/checkin')
  @UseGuards(RolesGuard)
  @Roles('admin')
  checkIn(
    @Param('id', ParseObjectIdPipe) id: string,
    @Headers('authorization') authorization: string,
  ) {
    return this.ticketsService.checkIn(id, authorization);
  }
}
