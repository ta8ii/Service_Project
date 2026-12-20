import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
  NotFoundException,
  ConflictException,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';

import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, HydratedDocument } from 'mongoose';
import { firstValueFrom } from 'rxjs';
import { isAxiosError } from 'axios';

import { CreateTripDto } from './dto/create-trip.dto';
import { Trip } from './schemas/trip.schema';

export type TrackingState = {
  tripId: string;
  lat: number;
  lng: number;
  currentStopIndex: number;
  nextStop: string | null;
  status: string;
};

@Injectable()
export class TripsService implements OnModuleDestroy {
  private readonly logger = new Logger(TripsService.name);

  private readonly timers = new Map<
    string,
    ReturnType<typeof setTimeout>
  >();

  private shuttingDown = false;

  constructor(
    @InjectModel(Trip.name)
    private readonly tripModel: Model<Trip>,

    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  // Retrieve all trips.
  async findAll(eventId?: string) {
    const filter = eventId ? { eventId } : {};

    return this.tripModel
      .find(filter)
      .sort({ departureTime: 1 })
      .exec();
  }

  // Retrieve one trip.
  async findOne(id: string) {
    const trip = await this.tripModel.findById(id).exec();

    if (!trip) {
      throw new NotFoundException('Trip not found');
    }

    return trip;
  }

  // Retrieve trips booked by a specific student.
  async findMyTrips(userId: string) {
    return this.tripModel
      .find({ bookedBy: userId })
      .sort({ departureTime: 1 })
      .exec();
  }

  // Create a new trip.
  async create(dto: CreateTripDto, authorization: string) {
    const routeUrl =
      this.configService.getOrThrow<string>(
        'ROUTE_SERVICE_URL',
      );

    let route;

    try {
      const response = await firstValueFrom(
        this.httpService.get(
          `${routeUrl}/routes/${dto.routeId}`,
          {
            headers: { Authorization: authorization },
            timeout: 5000,
          },
        ),
      );

      route = response.data;
    } catch (error) {
      if (
        isAxiosError(error) &&
        error.response?.status === 404
      ) {
        throw new BadRequestException('Route not found');
      }

      throw new ServiceUnavailableException(
        'Route Service unavailable',
      );
    }

    if (
      !Array.isArray(route.stops) ||
      route.stops.length < 2
    ) {
      throw new BadRequestException('Invalid route stops');
    }

    let eventTitle: string | undefined;

    // Verify the event if the trip is linked to one.
    if (dto.eventId) {
      const eventUrl =
        this.configService.getOrThrow<string>(
          'EVENT_SERVICE_URL',
        );

      try {
        const response = await firstValueFrom(
          this.httpService.get(
            `${eventUrl}/events/${dto.eventId}`,
            {
              headers: { Authorization: authorization },
              timeout: 5000,
            },
          ),
        );

        eventTitle = response.data.title;
      } catch (error) {
        if (
          isAxiosError(error) &&
          error.response?.status === 404
        ) {
          throw new BadRequestException('Event not found');
        }

        throw new ServiceUnavailableException(
          'Event Service unavailable',
        );
      }
    }

    // Save the trip in MongoDB.
    return this.tripModel.create({
      routeId: dto.routeId,
      routeName: route.name,
      stops: route.stops,
      eventId: dto.eventId,
      eventTitle,
      departureTime: new Date(dto.departureTime),
      seats: dto.seats,
      bookedBy: [],
      status: 'scheduled',
      currentStopIndex: 0,

      currentLocation: {
        lat: route.stops[0].lat,
        lng: route.stops[0].lng,
      },
    });
  }

  // Book a seat using an atomic MongoDB operation.
  async book(id: string, userId: string) {
    const updatedTrip = await this.tripModel
      .findOneAndUpdate(
        {
          _id: id,
          status: 'scheduled',
          bookedBy: { $ne: userId },

          $expr: {
            $lt: [
              { $size: '$bookedBy' },
              '$seats',
            ],
          },
        },

        {
          $addToSet: {
            bookedBy: userId,
          },
        },

        {
          new: true,
          runValidators: true,
        },
      )
      .exec();

    if (updatedTrip) {
      return updatedTrip;
    }

    const trip = await this.findOne(id);

    // Prevent duplicate bookings.
    if (trip.bookedBy.includes(userId)) {
      return trip;
    }

    if (trip.status !== 'scheduled') {
      throw new ConflictException(
        'Trip has already started or finished',
      );
    }

    // Check bus capacity.
    if (trip.bookedBy.length >= trip.seats) {
      throw new ConflictException('Bus is full');
    }

    throw new ConflictException(
      'Booking could not be completed. Please try again.',
    );
  }

  // Convert a MongoDB document into tracking information.
  private toTrackingState(
    trip: HydratedDocument<Trip>,
  ): TrackingState {
    return {
      tripId: trip._id.toString(),
      lat: trip.currentLocation.lat,
      lng: trip.currentLocation.lng,
      currentStopIndex: trip.currentStopIndex,

      nextStop:
        trip.stops[trip.currentStopIndex + 1]?.name ??
        null,

      status: trip.status,
    };
  }

  // Retrieve the current tracking information.
  async getTrackingState(
    id: string,
  ): Promise<TrackingState> {
    const trip = await this.findOne(id);

    return this.toTrackingState(trip);
  }

  // Start the bus movement simulation.
  async start(
    id: string,
    broadcast: (data: TrackingState) => void,
  ) {
    // Atomically change the status to moving.
    const trip = await this.tripModel
      .findOneAndUpdate(
        {
          _id: id,
          status: 'scheduled',
        },
        {
          $set: {
            status: 'moving',
          },
        },
        {
          new: true,
        },
      )
      .exec();

    if (!trip) {
      const existingTrip = await this.findOne(id);

      if (existingTrip.status === 'moving') {
        return existingTrip;
      }

      throw new ConflictException(
        'Trip already finished',
      );
    }

    broadcast(this.toTrackingState(trip));

    let currentStopIndex = trip.currentStopIndex;
    let progress = 0;

    // Simulate movement between stops.
    const tick = async () => {
      if (this.shuttingDown) return;

      const previousIndex = currentStopIndex;
      const previousProgress = progress;

      try {
        const currentStop =
          trip.stops[currentStopIndex];

        const nextStop =
          trip.stops[currentStopIndex + 1];

        let status = 'moving';

        let currentLocation = {
          lat: currentStop.lat,
          lng: currentStop.lng,
        };

        if (!nextStop) {
          status = 'finished';
        } else {
          progress++;

          const fraction = progress / 3;

          currentLocation = {
            lat:
              currentStop.lat +
              (nextStop.lat - currentStop.lat) *
                fraction,

            lng:
              currentStop.lng +
              (nextStop.lng - currentStop.lng) *
                fraction,
          };

          if (progress === 3) {
            currentStopIndex++;
            progress = 0;
          }

          if (
            currentStopIndex === trip.stops.length - 1
          ) {
            status = 'finished';
          }
        }

        // Save the new location in MongoDB.
        const updatedTrip = await this.tripModel
          .findOneAndUpdate(
            {
              _id: id,
              status: 'moving',
            },
            {
              $set: {
                currentLocation,
                currentStopIndex,
                status,
              },
            },
            {
              new: true,
              runValidators: true,
            },
          )
          .exec();

        if (!updatedTrip) {
          this.timers.delete(id);
          return;
        }

        // Broadcast the updated location.
        broadcast(this.toTrackingState(updatedTrip));

        if (
          status === 'finished' ||
          this.shuttingDown
        ) {
          this.timers.delete(id);
          return;
        }

        // Schedule the next movement update.
        this.timers.set(
          id,
          setTimeout(tick, 1000),
        );
      } catch (error) {
        this.logger.error(
          `Tracking update failed for trip ${id}`,
          error instanceof Error
            ? error.stack
            : String(error),
        );

        // Restore the previous position before retrying.
        currentStopIndex = previousIndex;
        progress = previousProgress;

        if (!this.shuttingDown) {
          this.timers.set(
            id,
            setTimeout(tick, 1000),
          );
        }
      }
    };

    this.timers.set(
      id,
      setTimeout(tick, 1000),
    );

    return trip;
  }

  // Clean up timers when the module is destroyed.
  onModuleDestroy() {
    this.shuttingDown = true;

    for (const timer of this.timers.values()) {
      clearTimeout(timer);
    }

    this.timers.clear();
  }
}