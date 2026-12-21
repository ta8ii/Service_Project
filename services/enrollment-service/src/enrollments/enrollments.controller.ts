import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthRequest, JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { RolesGuard } from '../common/guards/roles.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateEnrollmentDto } from './dto/create-enrollments.dto';
import { EnrollmentsService } from './enrollments.service';

@Controller('enrollments')
@UseGuards(JwtAuthGuard)
export class EnrollmentsController {
  constructor(private readonly enrollmentsService: EnrollmentsService) {}

  @Post()
  create(
    @Body() dto: CreateEnrollmentDto,
    @Req() req: AuthRequest,
    @Headers('authorization') authorization: string,
  ) {
    return this.enrollmentsService.create(dto.courseId, req.user, authorization);
  }

  // GET /enrollments -> every enrollment (admin dashboard)
  @Get()
  @UseGuards(RolesGuard)
  @Roles('admin')
  findAll() {
    return this.enrollmentsService.findAll();
  }

  @Get('me')
  findMine(@Req() req: AuthRequest) {
    return this.enrollmentsService.findMine(req.user.sub);
  }

  // Called by group-service (Student 5)
  @Get('check')
  check(
    @Query('courseId', ParseObjectIdPipe) courseId: string,
    @Query('userId', ParseObjectIdPipe) userId: string,
  ) {
    return this.enrollmentsService.check(courseId, userId);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() req: AuthRequest,
    @Headers('authorization') authorization: string,
  ) {
    return this.enrollmentsService.remove(id, req.user.sub, authorization);
  }
}
