import {
  IsMongoId,
  IsDateString,
  IsInt,
  Min,
  IsOptional,
} from 'class-validator';

export class CreateTripDto {
  @IsMongoId()
  routeId: string;

  @IsDateString()
  departureTime: string;

  @IsInt()
  @Min(1)
  seats: number;

  @IsOptional()
  @IsMongoId()
  eventId?: string;
}