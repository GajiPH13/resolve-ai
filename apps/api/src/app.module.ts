import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { SessionGuard } from './session.js';
@Module({ controllers: [AppController], providers: [SessionGuard] })
export class AppModule {}
