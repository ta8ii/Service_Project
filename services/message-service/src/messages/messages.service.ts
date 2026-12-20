// SERVICE: the database work and the call to group-service.
// It is used by both the HTTP controller and the WebSocket gateway.
import { BadGatewayException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { Model } from 'mongoose';
import { Message } from './schemas/messages.schema';

@Injectable()
export class MessagesService {
  constructor(
    @InjectModel(Message.name) private readonly messageModel: Model<Message>,
  ) {}

  // Asks group-service if the user is a member of the group (service to service)
  async isMember(
    groupId: string,
    userId: string,
    authorization: string,
  ): Promise<boolean> {
    try {
      const response = await axios.get(
        `${process.env.GROUP_SERVICE_URL}/groups/${groupId}/is-member/${userId}`,
        // 60 seconds, because a free Render service may need time to wake up
        { headers: { Authorization: authorization }, timeout: 60000 },
      );
      return response.data.member === true;
    } catch {
      throw new BadGatewayException('group-service is not available right now');
    }
  }

  // The last 50 messages of a group, the oldest first
  async findLast50(groupId: string) {
    const newest = await this.messageModel
      .find({ groupId })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    return newest.reverse();
  }

  create(groupId: string, userId: string, userName: string, text: string) {
    return this.messageModel.create({ groupId, userId, userName, text });
  }
}
