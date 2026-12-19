// MODULE: the fake payment company. It has no database.
import { Module } from '@nestjs/common';
import { FakePaymentController } from './fake-payment.controller';
import { FakePaymentService } from './fake-payment.service';

@Module({
  controllers: [FakePaymentController],
  providers: [FakePaymentService],
})
export class FakePaymentModule {}
