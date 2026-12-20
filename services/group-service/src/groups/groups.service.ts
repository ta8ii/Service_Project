// SERVICE: the business logic and the database work.
import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { Model } from 'mongoose';
import { JoinGroupDto } from './dto/join-group.dto';
import { Group } from './schemas/groups.schema';

@Injectable()
export class GroupsService {
  constructor(
    @InjectModel(Group.name) private readonly groupModel: Model<Group>,
  ) {}

  async join(dto: JoinGroupDto, userId: string, authorization: string) {
    // Step 1: ask enrollment-service if this student is enrolled in the course
    const enrolled = await this.isEnrolled(dto.courseId, userId, authorization);
    if (!enrolled) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    // Step 2: find the group of the course (or create it) and add the student.
    // $addToSet adds the user only once, so joining twice is safe.
    const update = {
      $setOnInsert: { courseTitle: dto.courseTitle },
      $addToSet: { members: userId },
    };
    const options = {
      upsert: true,
      returnDocument: 'after' as const,
    };
    try {
      return await this.groupModel
        .findOneAndUpdate({ courseId: dto.courseId }, update, options)
        .lean();
    } catch (error: any) {
      // 11000 = "duplicate": two students created the group at the same moment.
      // The group exists now, so the same update just adds the user to it.
      if (error.code === 11000) {
        return this.groupModel
          .findOneAndUpdate({ courseId: dto.courseId }, update, options)
          .lean();
      }
      throw error;
    }
  }

  // All groups, without member ids
  async findAll() {
    const groups = await this.groupModel.find().lean();
    return groups.map((group) => ({
      id: group._id,
      courseTitle: group.courseTitle,
      membersCount: group.members.length,
    }));
  }

  // Groups where I am a member
  findMine(userId: string) {
    return this.groupModel.find({ members: userId }).lean();
  }

  async findOne(id: string) {
    const group = await this.groupModel.findById(id).lean();
    if (!group) throw new NotFoundException('Group not found');
    return {
      id: group._id,
      courseId: group.courseId,
      courseTitle: group.courseTitle,
      membersCount: group.members.length,
    };
  }

  async isMember(id: string, userId: string) {
    const group = await this.groupModel.exists({ _id: id, members: userId });
    return { member: !!group };
  }

  // Calls GET /enrollments/check on enrollment-service (service to service)
  private async isEnrolled(
    courseId: string,
    userId: string,
    authorization: string,
  ): Promise<boolean> {
    try {
      const response = await axios.get(
        `${process.env.ENROLLMENT_SERVICE_URL}/enrollments/check`,
        {
          params: { courseId, userId },
          headers: { Authorization: authorization },
          // 60 seconds, because a free Render service may need time to wake up
          timeout: 60000,
        },
      );
      return response.data.enrolled === true;
    } catch {
      throw new BadGatewayException('enrollment-service is not available right now');
    }
  }
}
