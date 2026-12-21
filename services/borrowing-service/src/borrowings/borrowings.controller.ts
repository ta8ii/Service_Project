// CONTROLLER: connects each URL to a method. It has no business logic,
// it only receives the request and calls the service.
// Every endpoint needs a logged-in user (JwtAuthGuard on the whole controller).
import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import {
  JwtAuthGuard,
  type RequestWithUser,
} from '../common/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { BorrowingsService } from './borrowings.service';
import { CreateBorrowingDto } from './dto/create-borrowings.dto';

@Controller('borrowings')
@UseGuards(JwtAuthGuard)
export class BorrowingsController {
  constructor(private readonly borrowingsService: BorrowingsService) {}

  // POST /borrowings -> borrow a book
  @Post()
  create(
    @Body() dto: CreateBorrowingDto,
    @Req() req: RequestWithUser,
    @Headers('authorization') authorization: string,
  ) {
    return this.borrowingsService.create(dto.bookId, req.user.sub, authorization);
  }

  // GET /borrowings -> every student's borrowings (admin dashboard)
  @Get()
  @UseGuards(RolesGuard)
  @Roles('admin')
  findAll() {
    return this.borrowingsService.findAll();
  }

  // GET /borrowings/me -> my borrowings, newest first
  @Get('me')
  findMine(@Req() req: RequestWithUser) {
    return this.borrowingsService.findMine(req.user.sub);
  }

  // GET /borrowings/wait/:bookId -> REAL-TIME (long polling).
  // The answer can take up to 25 seconds. If the browser leaves, we stop waiting.
  @Get('wait/:bookId')
  wait(
    @Param('bookId', ParseObjectIdPipe) bookId: string,
    @Headers('authorization') authorization: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const clientLeft = new AbortController();
    res.on('close', () => clientLeft.abort()); // "close" = the connection ended
    return this.borrowingsService.wait(bookId, authorization, clientLeft.signal);
  }

  // PATCH /borrowings/:id/return -> give the book back (owner only)
  @Patch(':id/return')
  returnBook(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: RequestWithUser,
    @Headers('authorization') authorization: string,
  ) {
    return this.borrowingsService.returnBook(id, req.user.sub, authorization);
  }
}
