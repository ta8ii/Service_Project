import {
  Injectable,
  NotFoundException,
  ConflictException,
  OnModuleInit,
} from '@nestjs/common';

import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Route } from './schemas/route.schema';
import { CreateRouteDto } from './dto/create-route.dto';

@Injectable()
export class RoutesService implements OnModuleInit {
  constructor(
    @InjectModel(Route.name)
    private readonly routeModel: Model<Route>,
  ) {}

  // Seed two routes when the database is empty.
  async onModuleInit() {
    const count = await this.routeModel
      .countDocuments()
      .exec();

    if (count === 0) {
      await this.routeModel.insertMany([
        {
          name: 'Line 1 - Nasr City',
          stops: [
            {
              name: 'Nasr City',
              lat: 30.0561,
              lng: 31.3300,
            },
            {
              name: 'Abbas El Akkad',
              lat: 30.0600,
              lng: 31.3350,
            },
            {
              name: 'Al Azhar',
              lat: 30.0450,
              lng: 31.2620,
            },
            {
              name: 'University Campus',
              lat: 30.0270,
              lng: 31.2100,
            },
          ],
        },
        {
          name: 'Line 2 - Shubra',
          stops: [
            {
              name: 'Shubra',
              lat: 30.0800,
              lng: 31.2450,
            },
            {
              name: 'Ramses',
              lat: 30.0610,
              lng: 31.2460,
            },
            {
              name: 'Tahrir Square',
              lat: 30.0444,
              lng: 31.2357,
            },
            {
              name: 'University Campus',
              lat: 30.0270,
              lng: 31.2100,
            },
          ],
        },
      ]);

      console.log('Two bus routes seeded successfully');
    }
  }

  // Get all available routes.
  async findAll() {
    return this.routeModel.find().exec();
  }

  // Get a specific route by its ID.
  async findOne(id: string) {
    const route = await this.routeModel.findById(id).exec();

    if (!route) {
      throw new NotFoundException('Route not found');
    }

    return route;
  }

  // Create a new route.
  async create(dto: CreateRouteDto) {
    try {
      return await this.routeModel.create(dto);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 11000
      ) {
        throw new ConflictException(
          'Route name already exists',
        );
      }

      throw error;
    }
  }
}