// SCHEMA: the shape of one document in the "menuitems" collection.
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export const MENU_CATEGORIES = ['meal', 'drink', 'snack'] as const;
export type MenuCategory = (typeof MENU_CATEGORIES)[number];

// timestamps: true adds createdAt and updatedAt automatically
@Schema({ collection: 'menuitems', timestamps: true })
export class MenuItem {
  @Prop({ type: String, required: true })
  name: string;

  // The price in EGP
  @Prop({ type: Number, required: true, min: 0 })
  price: number;

  @Prop({ type: String, required: true, enum: MENU_CATEGORIES })
  category: MenuCategory;

  // false = sold out today, hidden from GET /menu
  @Prop({ type: Boolean, default: true })
  available: boolean;

  // Filled by "timestamps: true"
  createdAt: Date;
  updatedAt: Date;
}

export type MenuItemDocument = HydratedDocument<MenuItem>;
export const MenuItemSchema = SchemaFactory.createForClass(MenuItem);
