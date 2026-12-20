// GATEWAY: the real-time chat (Socket.IO). One "room" per group.
// Events the client sends:  joinGroup, sendMessage, leaveGroup
// Events the server sends:  joined, error, newMessage
import { ValidationPipe, UsePipes } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { isMongoId } from 'class-validator';
import { Server, Socket } from 'socket.io';
import { JwtPayload } from '../common/guards/jwt-auth.guard';
import { SendMessageDto } from '../messages/dto/send-message.dto';
import { MessagesService } from '../messages/messages.service';

@WebSocketGateway({ path: '/chat-socket', cors: { origin: '*' } })
export class ChatGateway implements OnGatewayConnection {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly messagesService: MessagesService,
  ) {}

  // Runs when a browser connects. The token is sent as: io(url, { auth: { token } })
  handleConnection(socket: Socket) {
    try {
      const token = socket.handshake.auth?.token;
      // Same rules as the HTTP guard: HS256 and the shared JWT_SECRET
      socket.data.user = this.jwtService.verify<JwtPayload>(token, {
        algorithms: ['HS256'],
      });
    } catch {
      socket.disconnect(); // missing, invalid or expired token
    }
  }

  // Client: emit('joinGroup', { groupId }) -> server: 'joined' or 'error'
  @SubscribeMessage('joinGroup')
  async joinGroup(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: { groupId: string },
  ) {
    // Reject anything that is not a MongoDB id before it is used in a URL
    if (typeof body?.groupId !== 'string' || !isMongoId(body.groupId)) {
      socket.emit('error', { message: 'Invalid group id' });
      return;
    }

    try {
      const member = await this.messagesService.isMember(
        body?.groupId,
        socket.data.user.sub,
        `Bearer ${socket.handshake.auth.token}`, // forwarded to group-service
      );
      if (!member) {
        socket.emit('error', { message: 'You are not a member of this group' });
        return;
      }
      socket.join(body.groupId);
      socket.emit('joined', { groupId: body.groupId });
    } catch {
      socket.emit('error', { message: 'Could not join the group' });
    }
  }

  // Client: emit('sendMessage', { groupId, text }) -> everyone in the room: 'newMessage'
  // The pipe checks the data against SendMessageDto (valid groupId, text 1-500 characters).
  @UsePipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      exceptionFactory: (errors) =>
        new WsException(
          errors.flatMap((e) => Object.values(e.constraints ?? {})).join(', '),
        ),
    }),
  )
  @SubscribeMessage('sendMessage')
  async sendMessage(
    @ConnectedSocket() socket: Socket,
    @MessageBody() dto: SendMessageDto,
  ) {
    // The socket must have joined the room first (joinGroup checked membership)
    if (!socket.rooms.has(dto.groupId)) {
      throw new WsException('Join the group first');
    }

    // The author comes from the verified token, not from the client
    const user: JwtPayload = socket.data.user;
    const message = await this.messagesService.create(
      dto.groupId,
      user.sub,
      user.name,
      dto.text,
    );

    this.server.to(dto.groupId).emit('newMessage', {
      id: message._id,
      groupId: message.groupId,
      userId: message.userId,
      userName: message.userName,
      text: message.text,
      createdAt: message.createdAt,
    });
  }

  // Client: emit('leaveGroup', { groupId })
  @SubscribeMessage('leaveGroup')
  leaveGroup(
    @ConnectedSocket() socket: Socket,
    @MessageBody() body: { groupId: string },
  ) {
    socket.leave(body?.groupId);
  }
}
