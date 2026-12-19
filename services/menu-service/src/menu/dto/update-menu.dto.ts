// DTO for PATCH /menu/:id
// PartialType copies every rule of CreateMenuItemDto but makes each field optional.
import { PartialType } from '@nestjs/mapped-types';
import { IsBoolean, IsOptional } from 'class-validator';
import { CreateMenuItemDto } from './create-menu.dto';

export class UpdateMenuItemDto extends PartialType(CreateMenuItemDto) {
  // The admin can hide an item that is sold out: { "available": false }
  @IsOptional()
  @IsBoolean()
  available?: boolean;
}
