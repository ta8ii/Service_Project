// The root module: it connects the database, sets up JWT and loads the chat.
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { ChatModule } from './chat/chat.module';
import { MessagesModule } from './messages/messages.module';

@Module({
  imports: [
    // This service has its OWN database (campus_messages)
    MongooseModule.forRoot(process.env.MONGODB_URI as string),

    // global: true means the guard and the chat gateway can use JwtService anywhere
    JwtModule.register({ global: true, secret: process.env.JWT_SECRET }),

    MessagesModule,
    ChatModule,
  ],
})
export class AppModule {}
