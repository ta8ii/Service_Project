// CONTROLLER: connects each URL to a method. It has no business logic,
// it only receives the request and calls the service.
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard, RequestWithUser } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateOrderDto } from './dto/create-orders.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UseGuards(JwtAuthGuard) // every route in this controller needs a login
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // POST /orders -> make an order (payment status starts as "pending")
  // We also read the Authorization header, to forward it to menu-service and event-service
  @Post()
  create(
    @Body() dto: CreateOrderDto,
    @Req() request: RequestWithUser,
    @Headers('authorization') authorization: string,
  ) {
    return this.ordersService.create(dto, request.user.sub, authorization);
  }

  // GET /orders -> every student's orders (admin dashboard)
  @Get()
  @UseGuards(RolesGuard)
  @Roles('admin')
  findAll() {
    return this.ordersService.findAll();
  }

  // GET /orders/me -> my orders, newest first.
  // It must stay ABOVE ':id', otherwise "me" would be read as an id.
  @Get('me')
  findMine(@Req() request: RequestWithUser) {
    return this.ordersService.findMine(request.user.sub);
  }

  // GET /orders/:id -> one of MY orders. The checkout page calls it every 2 seconds.
  @Get(':id')
  findOne(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: RequestWithUser,
  ) {
    return this.ordersService.findOneOfMine(id, request.user.sub);
  }

  // POST /orders/:id/pay -> send the order to the payment company
  @Post(':id/pay')
  @HttpCode(200)
  pay(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: RequestWithUser,
  ) {
    return this.ordersService.pay(id, request.user.sub);
  }
}
