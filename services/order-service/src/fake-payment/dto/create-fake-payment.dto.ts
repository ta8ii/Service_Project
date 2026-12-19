// DTO: the body of POST /fake-payment/charge
import { IsMongoId, IsNumber, IsUrl, Min } from 'class-validator';

export class ChargeDto {
  @IsMongoId()
  orderId: string;

  // The amount in EGP
  @IsNumber()
  @Min(0)
  amount: number;

  // Where to send the result. require_tld: false allows http://localhost:5004/...
  @IsUrl({ require_tld: false })
  callbackUrl: string;
}
