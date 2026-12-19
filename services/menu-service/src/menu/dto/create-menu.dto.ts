// DTO (Data Transfer Object): the body we accept in POST /menu.
// ValidationPipe uses these rules and answers 400 if one is broken.
import { IsIn, IsNotEmpty, IsNumber, IsString, Min } from 'class-validator';
import { MENU_CATEGORIES } from '../schemas/menu.schema';
import type { MenuCategory } from '../schemas/menu.schema';

export class CreateMenuItemDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  // The price in EGP, for example 45
  @IsNumber()
  @Min(0)
  price: number;

  @IsIn(MENU_CATEGORIES)
  category: MenuCategory;
}
