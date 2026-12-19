// CONTROLLER: pretends to be an external payment company (like Paymob or Stripe).
// In a real project this code would live in the other company, not in our service.
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ChargeDto } from './dto/create-fake-payment.dto';
import { FakePaymentService } from './fake-payment.service';

@Controller('fake-payment')
export class FakePaymentController {
  constructor(private readonly fakePaymentService: FakePaymentService) {}

  // POST /fake-payment/charge -> 202 Accepted: "we got it, the result comes later"
  @Post('charge')
  @HttpCode(202)
  charge(@Body() dto: ChargeDto) {
    this.fakePaymentService.charge(dto); // NOT awaited: we answer at once
    return { message: 'Charge accepted, the result will be sent to the callbackUrl' };
  }
}
