// CONTROLLER: the HTTP route for the chat history. New messages use WebSockets instead.
import {
  Controller,
  ForbiddenException,
  Get,
  Headers,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, RequestWithUser } from '../common/guards/jwt-auth.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { MessagesService } from './messages.service';

@Controller('messages')
export class MessagesController {
  constructor(private readonly messagesService: MessagesService) {}

  // GET /messages/:groupId -> the last 50 messages (members only)
  @Get(':groupId')
  @UseGuards(JwtAuthGuard)
  async findLast50(
    @Param('groupId', ParseObjectIdPipe) groupId: string,
    @Req() request: RequestWithUser,
    @Headers('authorization') authorization: string,
  ) {
    const member = await this.messagesService.isMember(
      groupId,
      request.user.sub,
      authorization,
    );
    if (!member) {
      throw new ForbiddenException('You are not a member of this group');
    }
    return this.messagesService.findLast50(groupId);
  }
}
