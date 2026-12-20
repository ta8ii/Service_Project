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

@Schema({ timestamps: true, collection: 'routes' })
export class Route {
  @Prop({ required: true, unique: true })
  name: string;

  @Prop({
    type: [StopSchema],
    required: true,
    validate: {
      validator: (stops: Stop[]) => stops.length >= 2,
      message: 'A route must have at least two stops',
    },
  })
  stops: Stop[];
}

export const RouteSchema = SchemaFactory.createForClass(Route);