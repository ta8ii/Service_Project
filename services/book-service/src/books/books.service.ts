// SERVICE: the business logic and the database work.
import {
  BadGatewayException,
  BadRequestException,
  Injectable,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { Model } from 'mongoose';
import { CreateBookDto } from './dto/create-books.dto';
import { Book } from './schemas/books.schema';

// What we keep from a course that course-service sends us
type CourseInfo = { id: string; title: string; code: string };

@Injectable()
export class BooksService implements OnModuleInit {
  constructor(
    @InjectModel(Book.name)
    private readonly bookModel: Model<Book>,
  ) {}

  // Nest calls this once when the app starts. It adds 3 demo books ONLY if there are none,
  // so restarting the service never adds them twice.
  // The demo books have no courseId (we must not invent ids of courses that may not exist).
  async onModuleInit() {
    const count = await this.bookModel.countDocuments();
    if (count > 0) return;

    await this.bookModel.create([
      {
        title: 'Introduction to Algorithms',
        author: 'Thomas H. Cormen',
        totalCopies: 3,
        availableCopies: 3,
      },
      {
        title: 'Clean Code',
        author: 'Robert C. Martin',
        totalCopies: 2,
        availableCopies: 2,
      },
      {
        // Only ONE copy: used to demo borrowing and the long-polling "wait for return"
        title: 'Design Patterns',
        author: 'Erich Gamma',
        totalCopies: 1,
        availableCopies: 1,
      },
    ]);
    console.log('Added 3 demo books');
  }

  findAll() {
    return this.bookModel.find().sort({ title: 1 }).lean();
  }

  async findOne(id: string) {
    const book = await this.bookModel.findById(id).lean();
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }

  async create(dto: CreateBookDto, authorization?: string) {
    if (dto.courseId) {
      // Without this check a book could point to a course that does not exist
      const course = await this.fetchCourse(dto.courseId, authorization);
      if (!course) throw new BadRequestException('Course not found');
    }

    // A new book starts with all its copies available
    return this.bookModel.create({ ...dto, availableCopies: dto.totalCopies });
  }

  // INTEGRATION: ask Student 1's course-service about the course, then list its books
  async findByCourse(courseId: string, authorization?: string) {
    const course = await this.fetchCourse(courseId, authorization);
    if (!course) throw new NotFoundException('Course not found');

    const books = await this.bookModel
      .find({ courseId })
      .sort({ title: 1 })
      .lean();
    return { course, books };
  }

  // change = -1 (a copy was borrowed) or 1 (a copy was returned)
  async updateCopies(id: string, change: 1 | -1) {
    // The rule that must be true at the moment of the update
    const rule =
      change === -1
        ? { availableCopies: { $gt: 0 } } // there is at least one copy
        : { $expr: { $lt: ['$availableCopies', '$totalCopies'] } }; // not already full

    // ATOMIC: MongoDB checks the rule and changes the number in ONE step.
    // If two students want the last copy together, only one of them gets it.
    // availableCopies can never go below 0 or above totalCopies.
    const updated = await this.bookModel
      .findOneAndUpdate(
        { _id: id, ...rule },
        { $inc: { availableCopies: change } },
        { returnDocument: 'after' }, // give back the book AFTER the change
      )
      .lean();

    if (updated) return updated;

    // Nothing was changed: either the book does not exist, or the rule was not true
    const exists = await this.bookModel.exists({ _id: id });
    if (!exists) throw new NotFoundException('Book not found');
    throw new BadRequestException('No copies available');
  }

  // Calls GET {COURSE_SERVICE_URL}/courses/:courseId and forwards the caller's token.
  //  - the course exists      -> its id, title and code
  //  - course-service says 404 -> null (the course does not exist)
  //  - ANYTHING else (service down, timeout, 5xx, 401...) -> 502.
  //    A failure is never treated as "the course is valid".
  private async fetchCourse(
    courseId: string,
    authorization?: string,
  ): Promise<CourseInfo | null> {
    const baseUrl = (process.env.COURSE_SERVICE_URL ?? '').replace(/\/+$/, '');
    try {
      const response = await axios.get(`${baseUrl}/courses/${courseId}`, {
        headers: authorization ? { Authorization: authorization } : {},
        timeout: 10000, // wait 10 seconds at most
      });
      const course = response.data ?? {};
      return {
        id: String(course._id ?? course.id ?? courseId),
        title: course.title,
        code: course.code,
      };
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        return null;
      }
      const reason = axios.isAxiosError(error)
        ? (error.response?.status ?? error.code)
        : 'unknown error';
      console.log(`course-service call failed (${reason})`);
      // 502 = our service is fine, but the other service did not answer correctly
      throw new BadGatewayException('course-service is not available right now');
    }
  }
}
