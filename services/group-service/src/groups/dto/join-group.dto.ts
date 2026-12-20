// DTO: the body we accept in POST /groups/join.
// The user id is NOT here: we take it from the login token, so nobody can fake it.
import { IsMongoId, IsNotEmpty, IsString } from 'class-validator';

export class JoinGroupDto {
  @IsMongoId()
  courseId: string;

  @IsString()
  @IsNotEmpty()
  courseTitle: string;
}
