// DTO for PATCH /events/:id/tickets
import { IsIn } from 'class-validator';

export class UpdateTicketsDto {
  // -1 = one ticket was taken, 1 = one ticket was given back
  @IsIn([1, -1])
  change: 1 | -1;
}
