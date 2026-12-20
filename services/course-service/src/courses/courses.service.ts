import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  MessageEvent,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Observable, Subject, filter, from, map, merge } from 'rxjs';
import { CreateCourseDto } from './dto/create-courses.dto';
import { Course, CourseDocument } from './schemas/courses.schema';

export interface SeatsEvent {
  courseId: string;
  enrolledCount: number;
  capacity: number;
  seatsLeft: number;
}

@Injectable()
export class CoursesService implements OnModuleInit {
  private readonly logger = new Logger(CoursesService.name);
  // Every successful seat change is pushed here; every open SSE stream listens to it
  private readonly seats$ = new Subject<SeatsEvent>();

  constructor(@InjectModel(Course.name) private readonly courseModel: Model<Course>) {}

  // Seed: 3 courses if the collection is empty
  async onModuleInit() {
    if (await this.courseModel.exists({})) return;
    await this.courseModel.create([
      {
        code: 'CS425',
        title: 'Service-Oriented Computing',
        instructor: 'Dr. Ahmed Hassan',
        description: 'Designing and building systems from small, independent services.',
        capacity: 5,
      },
      {
        code: 'CS301',
        title: 'Data Structures',
        instructor: 'Dr. Mona Ali',
        description: 'Lists, trees, graphs, hashing and algorithm analysis.',
        capacity: 30,
      },
      {
        code: 'MTH103',
        title: 'Discrete Mathematics',
        instructor: 'Dr. Karim Samir',
        description: 'Logic, sets, combinatorics and graph theory.',
        capacity: 40,
      },
    ]);
    this.logger.log('Seeded 3 courses');
  }

  findAll() {
    return this.courseModel.find().sort({ code: 1 });
  }

  async findOne(id: string) {
    const course = await this.courseModel.findById(id);
    if (!course) throw new NotFoundException('Course not found');
    return course;
  }

  async create(dto: CreateCourseDto) {
    try {
      return await this.courseModel.create(dto);
    } catch (error: any) {
      // 11000 = MongoDB duplicate key (the unique code index)
      if (error.code === 11000) throw new ConflictException('Course code already exists');
      throw error;
    }
  }

  async updateSeats(id: string, change: number) {
    // The limit is part of the query, so check + $inc are one atomic operation:
    // two students can never take the same last seat.
    const limit =
      change === 1
        ? { $expr: { $lt: ['$enrolledCount', '$capacity'] } }
        : { enrolledCount: { $gt: 0 } };
    const course = await this.courseModel.findOneAndUpdate(
      { _id: id, ...limit },
      { $inc: { enrolledCount: change } },
      { new: true },
    );
    if (!course) {
      await this.findOne(id); // 404 if the course does not exist
      throw new BadRequestException('Course is full');
    }
    this.seats$.next(this.toSeatsEvent(course));
    return course;
  }

  // Current numbers first, then every live change of this course
  streamSeats(id: string): Observable<MessageEvent> {
    return merge(
      from(this.findOne(id)).pipe(map((course) => this.toSeatsEvent(course))),
      this.seats$.pipe(filter((event) => event.courseId === id)),
    ).pipe(map((event) => ({ data: event })));
  }

  private toSeatsEvent(course: CourseDocument): SeatsEvent {
    const { enrolledCount, capacity } = course;
    return {
      courseId: course.id as string,
      enrolledCount,
      capacity,
      seatsLeft: capacity - enrolledCount,
    };
  }
}
