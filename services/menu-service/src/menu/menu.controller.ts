// CONTROLLER: connects each URL to a method. It has no business logic,
// it only receives the request and calls the service.
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateMenuItemDto } from './dto/create-menu.dto';
import { UpdateMenuItemDto } from './dto/update-menu.dto';
import { MenuService } from './menu.service';

@Controller('menu')
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  // GET /menu -> the items that can be ordered now (public)
  @Get()
  findAvailable() {
    return this.menuService.findAvailable();
  }

  // GET /menu/:id -> one item (public). order-service uses it to read the real price.
  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.menuService.findOne(id);
  }

  // POST /menu -> add an item (admin only)
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreateMenuItemDto) {
    return this.menuService.create(dto);
  }

  // PATCH /menu/:id -> change the price, the name, or hide the item (admin only)
  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateMenuItemDto,
  ) {
    return this.menuService.update(id, dto);
  }
}
