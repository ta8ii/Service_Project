import { IsIn } from 'class-validator';

export class UpdateSeatsDto {
  @IsIn([1, -1])
  change: number;
}
