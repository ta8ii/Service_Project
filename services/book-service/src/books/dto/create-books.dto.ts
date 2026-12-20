// DTO (Data Transfer Object): the body we accept in POST /books.
// ValidationPipe uses these rules and answers 400 if one is broken.
import { Transform } from 'class-transformer';
import {
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';

// Removes spaces around a text, so "   " is treated as empty
const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateBookDto {
  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  title: string;

  @Transform(trim)
  @IsString()
  @IsNotEmpty()
  author: string;

  // The id of a course in course-service. It is checked there when the book is created.
  @IsOptional()
  @IsMongoId()
  courseId?: string;

  @IsInt()
  @Min(1)
  totalCopies: number;
}
