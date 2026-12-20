// CONTROLLER: connects each URL to a method. It has no business logic,
// it only receives the request and calls the service.
import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { BooksService } from './books.service';
import { CreateBookDto } from './dto/create-books.dto';
import { UpdateCopiesDto } from './dto/update-copies.dto';

@Controller('books')
export class BooksController {
  constructor(private readonly booksService: BooksService) {}

  // GET /books -> all books (public)
  @Get()
  findAll() {
    return this.booksService.findAll();
  }

  // GET /books/course/:courseId -> INTEGRATION with Student 1's course-service (public)
  // It is declared BEFORE ":id" on purpose, so "course" is never taken as a book id.
  @Get('course/:courseId')
  findByCourse(
    @Param('courseId', ParseObjectIdPipe) courseId: string,
    @Headers('authorization') authorization?: string,
  ) {
    return this.booksService.findByCourse(courseId, authorization);
  }

  // GET /books/:id -> one book (public)
  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.booksService.findOne(id);
  }

  // POST /books -> create a book (admin only)
  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(
    @Body() dto: CreateBookDto,
    @Headers('authorization') authorization?: string,
  ) {
    return this.booksService.create(dto, authorization);
  }

  // PATCH /books/:id/copies -> called by borrowing-service (any logged-in user)
  @Patch(':id/copies')
  @UseGuards(JwtAuthGuard)
  updateCopies(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateCopiesDto,
  ) {
    return this.booksService.updateCopies(id, dto.change);
  }
}
