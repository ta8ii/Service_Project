import {
  Body,
  Controller,
  Get,
  MessageEvent,
  Param,
  Patch,
  Post,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CoursesService } from './courses.service';
import { CreateCourseDto } from './dto/create-courses.dto';
import { UpdateSeatsDto } from './dto/update-seats.dto';

@Controller('courses')
export class CoursesController {
  constructor(private readonly coursesService: CoursesService) {}

  @Get()
  findAll() {
    return this.coursesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.coursesService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  create(@Body() dto: CreateCourseDto) {
    return this.coursesService.create(dto);
  }

  // Called by enrollment-service
  @Patch(':id/seats')
  @UseGuards(JwtAuthGuard)
  updateSeats(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateSeatsDto) {
    return this.coursesService.updateSeats(id, dto.change);
  }

  // REAL-TIME: Server-Sent Events
  @Sse(':id/seats/stream')
  streamSeats(@Param('id', ParseObjectIdPipe) id: string): Observable<MessageEvent> {
    return this.coursesService.streamSeats(id);
  }
}
