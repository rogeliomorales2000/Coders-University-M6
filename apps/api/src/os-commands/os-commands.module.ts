import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { OsCommandsController } from './os-commands.controller.js';
import { OsCommandsService } from './os-commands.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [OsCommandsController],
  providers: [OsCommandsService],
  exports: [OsCommandsService],
})
export class OsCommandsModule {}
