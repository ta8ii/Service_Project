// SERVICE: waits 3 seconds (like a real bank), then calls the webhook with the result.
import { Injectable } from '@nestjs/common';
import axios from 'axios';
import { randomBytes } from 'crypto';
import { ChargeDto } from './dto/create-fake-payment.dto';

const DELAY_MS = 3000;
const MAX_AMOUNT = 500; // more than 500 EGP -> "failed", so we can demo both results

@Injectable()
export class FakePaymentService {
  charge(dto: ChargeDto) {
    setTimeout(async () => {
      const body = {
        orderId: dto.orderId,
        status: dto.amount <= MAX_AMOUNT ? 'paid' : 'failed',
        paymentRef: 'PAY-' + randomBytes(3).toString('hex').toUpperCase(),
      };

      try {
        // THE WEBHOOK: the payment company calls OUR url with the result
        await axios.post(dto.callbackUrl, body, {
          headers: { 'x-webhook-secret': process.env.WEBHOOK_SECRET },
          timeout: 10000,
        });
        console.log(`Fake payment sent the webhook: ${body.status} for ${dto.orderId}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.log(`Fake payment could not call the webhook: ${message}`);
      }
    }, DELAY_MS);
  }
}
