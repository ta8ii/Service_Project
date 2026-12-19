// SERVICE: the business logic and the database work.
import { Injectable, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateMenuItemDto } from './dto/create-menu.dto';
import { UpdateMenuItemDto } from './dto/update-menu.dto';
import { MenuItem } from './schemas/menu.schema';

@Injectable()
export class MenuService implements OnModuleInit {
  constructor(
    @InjectModel(MenuItem.name) private readonly menuModel: Model<MenuItem>,
  ) {}

  // Nest calls this once when the app starts. It adds 6 demo items if the menu is empty.
  async onModuleInit() {
    const count = await this.menuModel.countDocuments();
    if (count > 0) return;

    await this.menuModel.create([
      { name: 'Koshary', price: 45, category: 'meal' },
      { name: 'Chicken Shawarma', price: 70, category: 'meal' },
      { name: 'Falafel Sandwich', price: 20, category: 'meal' },
      { name: 'Tea', price: 10, category: 'drink' },
      { name: 'Coffee', price: 30, category: 'drink' },
      { name: 'Chips', price: 15, category: 'snack' },
    ]);
    console.log('Added 6 demo menu items');
  }

  // Only the items that can be ordered, grouped by category, then by name
  findAvailable() {
    return this.menuModel
      .find({ available: true })
      .sort({ category: 1, name: 1 })
      .lean();
  }

  async findOne(id: string) {
    const item = await this.menuModel.findById(id).lean();
    if (!item) throw new NotFoundException('Menu item not found');
    return item;
  }

  create(dto: CreateMenuItemDto) {
    return this.menuModel.create(dto);
  }

  async update(id: string, dto: UpdateMenuItemDto) {
    const item = await this.menuModel
      .findByIdAndUpdate(id, dto, {
        returnDocument: 'after', // give back the item AFTER the change
        runValidators: true, // also check min: 0 and the category list here
      })
      .lean();
    if (!item) throw new NotFoundException('Menu item not found');
    return item;
  }
}
