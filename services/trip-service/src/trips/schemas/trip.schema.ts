import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';

@Schema({ _id: false })
export class Stop {
  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  lat: number;

  @Prop({ required: true })
  lng: number;
}

export const StopSchema = SchemaFactory.createForClass(Stop);

@Schema({ _id: false })
export class Location {
  @Prop({ required: true })
  lat: number;

  @Prop({ required: true })
  lng: number;
}

export const LocationSchema =
  SchemaFactory.createForClass(Location);

@Schema({ timestamps: true, collection: 'trips' })
export class Trip {
  @Prop({ required: true })
  routeId: string;

  @Prop({ required: true })
  routeName: string;

  @Prop({ type: [StopSchema], required: true })
  stops: Stop[];

  @Prop()
  eventId?: string;

  @Prop()
  eventTitle?: string;

  @Prop({ required: true, type: Date })
  departureTime: Date;

  @Prop({ required: true, min: 1 })
  seats: number;

  @Prop({ type: [String], default: [] })
  bookedBy: string[];

  @Prop({
    type: String,
    enum: ['scheduled', 'moving', 'finished'],
    default: 'scheduled',
  })
  status: string;

  @Prop({ default: 0 })
  currentStopIndex: number;

  @Prop({ type: LocationSchema, required: true })
  currentLocation: Location;
}

export const TripSchema = SchemaFactory.createForClass(Trip);