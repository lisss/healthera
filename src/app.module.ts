import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
// import { MessagingModule } from './messaging/messaging.module';
import { QueueModule } from './messaging/queue.module';

@Module({
  imports: [
    // Configure entirely via environment variables per 12-factor config
    // MessagingModule.forRoot(), // Temporarily disabled until dynamic provider issue is resolved
    QueueModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
