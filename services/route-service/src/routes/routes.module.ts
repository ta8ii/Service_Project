import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';

import { RoutesController } from './routes.controller';
import { RoutesService } from './routes.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Route, RouteSchema } from './schemas/route.schema';

@Module({
  imports: [
    JwtModule.register({}),

    MongooseModule.forFeature([
      {
        name: Route.name,
        schema: RouteSchema,
      },
    ]),
  ],

  controllers: [RoutesController],

  providers: [
    RoutesService,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class RoutesModule {}