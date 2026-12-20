// PIPE: checks a value before it reaches the controller.
// Example: PATCH /tickets/abc/checkin -> "abc" is not a MongoDB id -> 400 Bad Request.
import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class ParseObjectIdPipe implements PipeTransform {
  transform(value: string): string {
    // A MongoDB ObjectId is exactly 24 characters, using only 0-9 and a-f
    const isValid = /^[0-9a-fA-F]{24}$/.test(value);

    if (!isValid) {
      throw new BadRequestException(`"${value}" is not a valid id`);
    }
    return value;
  }
}
