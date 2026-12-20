// DTO: the data we accept in the WebSocket event "sendMessage".
// The user id and name are NOT here: we take them from the verified token.
import { IsMongoId, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class SendMessageDto {
  @IsMongoId()
  groupId: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  text: string;
}
