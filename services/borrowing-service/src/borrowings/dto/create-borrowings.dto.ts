// DTO (Data Transfer Object): the body we accept in POST /borrowings.
// ValidationPipe uses this rule and answers 400 if it is broken.
import { IsMongoId } from 'class-validator';

export class CreateBorrowingDto {
  // The id of the book to borrow
  @IsMongoId()
  bookId: string;
}
