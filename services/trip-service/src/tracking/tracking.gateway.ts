import {
  WebSocketGateway,
  WebSocketServer,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
  WsException,
} from '@nestjs/websockets';

import { Server, Socket } from 'socket.io';
import { isMongoId } from 'class-validator';

import {
  TripsService,
  TrackingState,
} from '../trips/trips.service';

@WebSocketGateway({
  path: '/tracking-socket',
  cors: {
    origin: '*',
  },
})
export class TrackingGateway {
  @WebSocketServer()
  server: Server;

  constructor(
    private readonly tripsService: TripsService,
  ) {}

  // Allow a client to watch a specific trip.
  @SubscribeMessage('watchTrip')
  async watchTrip(
    @MessageBody() data: { tripId: string },
    @ConnectedSocket() client: Socket,
  ) {
    if (
      !data?.tripId ||
      !isMongoId(data.tripId)
    ) {
      throw new WsException('Invalid trip ID');
    }

    try {
      await this.tripsService.findOne(data.tripId);
    } catch {
      throw new WsException(
        'Trip not found or unavailable',
      );
    }

    await client.join(`trip:${data.tripId}`);

    const trackingState =
      await this.tripsService.getTrackingState(
        data.tripId,
      );

    client.emit(
      'busLocation',
      trackingState,
    );
  }

  // Broadcast location updates to all trip watchers.
  broadcastLocation(data: TrackingState) {
    this.server
      .to(`trip:${data.tripId}`)
      .emit('busLocation', data);
  }
}