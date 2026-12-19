// The root module: it connects the database, sets up JWT and loads the 3 modules.
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { FakePaymentModule } from './fake-payment/fake-payment.module';
import { OrdersModule } from './orders/orders.module';
import { WebhooksModule } from './webhooks/webhooks.module';

@Module({
  imports: [
    // This service has its OWN database (campus_orders)
    MongooseModule.forRoot(process.env.MONGODB_URI as string),

    // global: true means the guard can use JwtService in any module
    JwtModule.register({ global: true, secret: process.env.JWT_SECRET }),

    OrdersModule, // the student's orders
    WebhooksModule, // receives the payment result
    FakePaymentModule, // pretends to be the payment company
  ],
})
export class AppModule {}
