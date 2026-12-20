// DTO for PATCH /books/:id/copies
import { IsIn } from 'class-validator';

export class UpdateCopiesDto {
  // -1 = one copy was borrowed, 1 = one copy was returned
  @IsIn([1, -1])
  change: 1 | -1;
}
