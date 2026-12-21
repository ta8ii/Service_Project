import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { Model } from 'mongoose';
import { JwtPayload } from '../common/guards/jwt-auth.guard';
import { Enrollment } from './schemas/enrollments.schema';

@Injectable()
export class EnrollmentsService {
  private readonly logger = new Logger(EnrollmentsService.name);

  constructor(
    @InjectModel(Enrollment.name) private readonly enrollmentModel: Model<Enrollment>,
  ) {}

  async create(courseId: string, user: JwtPayload, authorization: string) {
    // 1) The course must exist
    const course = await this.getCourse(courseId);

    // 2) Not already enrolled
    if (await this.enrollmentModel.exists({ userId: user.sub, courseId })) {
      throw new ConflictException('Already enrolled in this course');
    }

    // 3) Take a seat (400 "Course is full" comes back from course-service)
    await this.changeSeats(courseId, 1, authorization);

    // 4) Save the enrollment; if saving fails, give the seat back
    let enrollment;
    try {
      enrollment = await this.enrollmentModel.create({
        userId: user.sub,
        userName: user.name,
        courseId,
        courseTitle: course.title,
      });
    } catch (error: any) {
      await this.changeSeats(courseId, -1, authorization);
      // 11000 = duplicate key: the same student sent two requests at once
      if (error.code === 11000) {
        throw new ConflictException('Already enrolled in this course');
      }
      throw error;
    }

    // 5) INTEGRATION with Student 5: join the course chat group
    await this.joinGroup(courseId, course.title, authorization);

    return enrollment;
  }

  findAll() {
    return this.enrollmentModel.find().sort({ createdAt: -1 }).limit(200);
  }

  findMine(userId: string) {
    return this.enrollmentModel.find({ userId }).sort({ createdAt: -1 });
  }

  async remove(id: string, userId: string, authorization: string) {
    const enrollment = await this.enrollmentModel.findById(id);
    if (!enrollment) throw new NotFoundException('Enrollment not found');
    if (enrollment.userId !== userId) {
      throw new ForbiddenException('This enrollment is not yours');
    }
    await this.changeSeats(enrollment.courseId, -1, authorization);
    await enrollment.deleteOne();
  }

  async check(courseId: string, userId: string) {
    const found = await this.enrollmentModel.exists({ courseId, userId });
    return { enrolled: found !== null };
  }

  // ---- calls to other services ----

  private async getCourse(courseId: string): Promise<{ title: string }> {
    try {
      const { data } = await axios.get(
        `${process.env.COURSE_SERVICE_URL}/courses/${courseId}`,
      );
      return data;
    } catch (error) {
      throw this.toHttpException(error);
    }
  }

  private async changeSeats(courseId: string, change: 1 | -1, authorization: string) {
    try {
      await axios.patch(
        `${process.env.COURSE_SERVICE_URL}/courses/${courseId}/seats`,
        { change },
        { headers: { Authorization: authorization } },
      );
    } catch (error) {
      throw this.toHttpException(error);
    }
  }

  // Never throws: a group-service problem must not block the enrollment
  private async joinGroup(courseId: string, courseTitle: string, authorization: string) {
    try {
      await axios.post(
        `${process.env.GROUP_SERVICE_URL}/groups/join`,
        { courseId, courseTitle },
        { headers: { Authorization: authorization }, timeout: 5000 },
      );
    } catch (error: any) {
      this.logger.warn(`Could not join the group of course ${courseId}: ${error.message}`);
    }
  }

  // Pass on the status + message of course-service, or 502 if it is unreachable
  private toHttpException(error: unknown): HttpException {
    if (axios.isAxiosError(error) && error.response) {
      return new HttpException(error.response.data, error.response.status);
    }
    return new BadGatewayException('course-service is not available');
  }
}
