// DTO (Data Transfer Object): the body we accept in POST /orders.
// The client sends only ids and quantities. NO prices: the server reads them from menu-service.
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsInt,
  IsMongoId,
  IsOptional,
  Min,
  ValidateNested,
} from 'class-validator';

export class OrderLineDto {
  @IsMongoId()
  menuItemId: string;

  @IsInt()
  @Min(1)
  qty: number;
}

export class CreateOrderDto {
  // ValidateNested + Type: check every line with the rules of OrderLineDto
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  items: OrderLineDto[];

  // Optional: an event from Student 4's event-service
  @IsOptional()
  @IsMongoId()
  eventId?: string;
}
