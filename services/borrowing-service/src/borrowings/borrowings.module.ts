// MODULE: groups everything about borrowings (controller + service + schema).
import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BorrowingsController } from './borrowings.controller';
import { BorrowingsService } from './borrowings.service';
import { Borrowing, BorrowingSchema } from './schemas/borrowings.schema';

@Module({
  imports: [
    // Makes the "borrowings" collection available inside BorrowingsService
    MongooseModule.forFeature([
      { name: Borrowing.name, schema: BorrowingSchema },
    ]),
  ],
  controllers: [BorrowingsController],
  providers: [BorrowingsService],
})
export class BorrowingsModule {}
