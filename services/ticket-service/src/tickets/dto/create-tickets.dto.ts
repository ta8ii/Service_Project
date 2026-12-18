// DTO (Data Transfer Object): the body we accept in POST /tickets.
// The user id is NOT here: we take it from the login token, so nobody can fake it.
import { IsMongoId } from 'class-validator';

export class CreateTicketDto {
  @IsMongoId()
  eventId: string;
}
