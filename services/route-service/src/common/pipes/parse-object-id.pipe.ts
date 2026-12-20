import {
  Injectable,
  PipeTransform,
  BadRequestException,
} from '@nestjs/common';
import { isMongoId } from 'class-validator';

@Injectable()
export class ParseObjectIdPipe implements PipeTransform {
  transform(value: string): string {
    if (!isMongoId(value)) {
      throw new BadRequestException('Invalid ObjectId');
    }

    return value;
  }
}