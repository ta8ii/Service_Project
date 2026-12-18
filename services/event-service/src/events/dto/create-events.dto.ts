// DTO (Data Transfer Object): the body we accept in POST /events.
// ValidationPipe uses these rules and answers 400 if one is broken.
import {
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  @IsNotEmpty()
  location: string;

  // Example: "2027-02-15T18:00:00+02:00"
  @IsDateString()
  date: string;

  @IsInt()
  @Min(1)
  totalTickets: number;
}
