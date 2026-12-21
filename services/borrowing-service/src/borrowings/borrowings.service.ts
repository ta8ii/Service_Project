// SERVICE: the business logic, the database work, and the long-polling waiters.
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import axios from 'axios';
import { Model } from 'mongoose';
import { Borrowing } from './schemas/borrowings.schema';

const WAIT_MS = 25000; // a waiting request is answered after 25 seconds at most

type WaitResult = { available: boolean; availableCopies?: number };

@Injectable()
export class BorrowingsService {
  // LONG POLLING: for each bookId, the requests that are waiting for it to come back.
  // Each waiter is a small function: calling it answers that request with "available".
  private readonly waiters = new Map<string, Array<() => void>>();

  constructor(
    @InjectModel(Borrowing.name)
    private readonly borrowingModel: Model<Borrowing>,
  ) {}

  // ---------------------------------------------------------------- borrow
  async create(bookId: string, userId: string, authorization: string) {
    // 1. Take one copy. book-service does this atomically and refuses if there is none.
    try {
      await this.changeCopies(bookId, -1, authorization);
    } catch {
      // The contract: if taking the copy fails for any reason, the answer is 409 "Not available".
      // (No copy left, no such book, or book-service is down: the book cannot be borrowed now.)
      throw new ConflictException('Not available');
    }

    // 2. Save the borrowing. If anything fails now, give the copy back,
    //    so a copy is never lost.
    try {
      const book = await this.getBook(bookId, authorization);
      return await this.borrowingModel.create({
        userId,
        bookId,
        bookTitle: book.title,
      });
    } catch (error) {
      await this.changeCopies(bookId, 1, authorization).catch(() => undefined);
      throw error instanceof HttpException ? error : this.bookServiceDown(error);
    }
  }

  // ---------------------------------------------------------------- my borrowings
  findAll() {
    return this.borrowingModel.find().sort({ borrowedAt: -1 }).limit(200).lean();
  }

  findMine(userId: string) {
    return this.borrowingModel.find({ userId }).sort({ borrowedAt: -1 }).lean();
  }

  // ---------------------------------------------------------------- return
  async returnBook(id: string, userId: string, authorization: string) {
    const borrowing = await this.borrowingModel.findById(id).lean();
    if (!borrowing) throw new NotFoundException('Borrowing not found');
    if (borrowing.userId !== userId) {
      throw new ForbiddenException('You can only return your own books');
    }

    // ATOMIC: only one request can change "borrowed" into "returned".
    // So two clicks at the same time cannot give two copies back.
    const returned = await this.borrowingModel
      .findOneAndUpdate(
        { _id: id, status: 'borrowed' },
        { status: 'returned', returnedAt: new Date() },
        { returnDocument: 'after' },
      )
      .lean();
    if (!returned) throw new BadRequestException('Already returned');

    // Give the copy back to book-service. If that fails, undo the status change.
    try {
      await this.changeCopies(borrowing.bookId, 1, authorization);
    } catch (error) {
      await this.borrowingModel.updateOne(
        { _id: id },
        { status: 'borrowed', $unset: { returnedAt: 1 } },
      );
      throw this.bookServiceDown(error);
    }

    // Wake up everybody who is waiting for this book
    this.wake(borrowing.bookId);
    return returned;
  }

  // ---------------------------------------------------------------- long polling
  // GET /borrowings/wait/:bookId
  //  - a copy is free now          -> answer at once { available: true, availableCopies }
  //  - no copy is free             -> keep the request open until a return happens
  //                                   ({ available: true }) or 25 seconds pass
  //                                   ({ available: false }: the client simply asks again)
  //  - the client disconnects      -> we stop waiting and clean up
  async wait(
    bookId: string,
    authorization: string,
    clientLeft?: AbortSignal,
  ): Promise<WaitResult> {
    return new Promise<WaitResult>((resolve, reject) => {
      let finished = false;

      // Ends the wait ONE time, and always removes everything we stored for it
      const finish = (action: () => void) => {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        clientLeft?.removeEventListener('abort', onLeave);
        this.removeWaiter(bookId, onReturn);
        action();
      };
      const onReturn = () => finish(() => resolve({ available: true }));
      const onLeave = () => finish(() => resolve({ available: false }));
      const timer = setTimeout(
        () => finish(() => resolve({ available: false })),
        WAIT_MS,
      );

      // Register FIRST, then look at the book. If a return happens in between,
      // we are already on the list and will not miss it.
      this.addWaiter(bookId, onReturn);
      clientLeft?.addEventListener('abort', onLeave, { once: true });
      if (clientLeft?.aborted) return onLeave();

      this.getBook(bookId, authorization).then(
        (book) => {
          if (book.availableCopies > 0) {
            finish(() =>
              resolve({ available: true, availableCopies: book.availableCopies }),
            );
          }
          // otherwise: stay on the list
        },
        (error) => finish(() => reject(error)),
      );
    });
  }

  private addWaiter(bookId: string, waiter: () => void) {
    const list = this.waiters.get(bookId) ?? [];
    list.push(waiter);
    this.waiters.set(bookId, list);
  }

  private removeWaiter(bookId: string, waiter: () => void) {
    const list = (this.waiters.get(bookId) ?? []).filter((w) => w !== waiter);
    if (list.length) this.waiters.set(bookId, list);
    else this.waiters.delete(bookId); // no empty lists are kept
  }

  // Answers every request that waits for this book
  private wake(bookId: string) {
    for (const waiter of [...(this.waiters.get(bookId) ?? [])]) waiter();
  }

  // ---------------------------------------------------------------- book-service calls
  private bookUrl() {
    return (process.env.BOOK_SERVICE_URL ?? '').replace(/\/+$/, '');
  }

  // PATCH /books/:id/copies { change }   (-1 = borrow, 1 = return). Forwards the caller's token.
  private changeCopies(bookId: string, change: 1 | -1, authorization: string) {
    return axios.patch(
      `${this.bookUrl()}/books/${bookId}/copies`,
      { change },
      { headers: { Authorization: authorization }, timeout: 10000 },
    );
  }

  // GET /books/:id
  private async getBook(bookId: string, authorization: string) {
    try {
      const response = await axios.get(`${this.bookUrl()}/books/${bookId}`, {
        headers: { Authorization: authorization },
        timeout: 10000,
      });
      return response.data as { title: string; availableCopies: number };
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 404) {
        throw new NotFoundException('Book not found');
      }
      throw this.bookServiceDown(error);
    }
  }

  // 502 = our service is fine, but book-service did not answer correctly
  private bookServiceDown(error: unknown) {
    const reason = axios.isAxiosError(error)
      ? (error.response?.status ?? error.code)
      : 'unknown error';
    console.log(`book-service call failed (${reason})`);
    return new BadGatewayException('book-service is not available right now');
  }
}
