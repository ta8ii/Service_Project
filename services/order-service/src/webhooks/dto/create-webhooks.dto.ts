// DTO: the body the payment company sends to POST /webhooks/payment
import { IsIn, IsMongoId, IsString } from 'class-validator';

export class PaymentWebhookDto {
  @IsMongoId()
  orderId: string;

  @IsIn(['paid', 'failed'])
  status: 'paid' | 'failed';

  // For example "PAY-7K2M9Q"
  @IsString()
  paymentRef: string;
}
