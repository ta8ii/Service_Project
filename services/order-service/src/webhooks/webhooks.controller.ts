// CONTROLLER: the URL that the payment company calls when a payment finishes.
//
// REAL-TIME METHOD: Webhooks
// We do not ask the payment company "is it done yet?". It CALLS US when it is done.
import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { WebhookSecretGuard } from '../common/guards/webhook-secret.guard';
import { PaymentWebhookDto } from './dto/create-webhooks.dto';
import { WebhooksService } from './webhooks.service';

@Controller('webhooks')
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  // GET /webhooks -> the log of received webhooks (admin dashboard)
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  findAll() {
    return this.webhooksService.findAll();
  }

  // POST /webhooks/payment -> no login, but the secret header is required
  @Post('payment')
  @HttpCode(200) // the payment company expects 200, not 201
  @UseGuards(WebhookSecretGuard)
  receivePayment(@Body() dto: PaymentWebhookDto) {
    return this.webhooksService.handlePayment(dto);
  }
}
