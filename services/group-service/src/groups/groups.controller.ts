// CONTROLLER: connects each URL to a method. No business logic here.
import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, RequestWithUser } from '../common/guards/jwt-auth.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { JoinGroupDto } from './dto/join-group.dto';
import { GroupsService } from './groups.service';

@Controller('groups')
export class GroupsController {
  constructor(private readonly groupsService: GroupsService) {}

  // POST /groups/join -> join the group of a course (must be enrolled)
  // We read the Authorization header to forward it to enrollment-service
  @Post('join')
  @UseGuards(JwtAuthGuard)
  join(
    @Body() dto: JoinGroupDto,
    @Req() request: RequestWithUser,
    @Headers('authorization') authorization: string,
  ) {
    return this.groupsService.join(dto, request.user.sub, authorization);
  }

  // GET /groups -> all groups (public)
  @Get()
  findAll() {
    return this.groupsService.findAll();
  }

  // GET /groups/me -> the groups I am a member of
  // (declared before ":id", so "me" is not read as an id)
  @Get('me')
  @UseGuards(JwtAuthGuard)
  findMine(@Req() request: RequestWithUser) {
    return this.groupsService.findMine(request.user.sub);
  }

  // GET /groups/:id/is-member/:userId -> used by message-service
  @Get(':id/is-member/:userId')
  @UseGuards(JwtAuthGuard)
  isMember(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('userId') userId: string,
  ) {
    return this.groupsService.isMember(id, userId);
  }

  // GET /groups/:id -> one group (public, without member ids)
  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.groupsService.findOne(id);
  }
}
