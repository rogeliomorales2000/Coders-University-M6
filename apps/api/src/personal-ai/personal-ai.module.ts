import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PersonalAiController } from './interface/http/personal-ai.controller.js';
import { PersonalAiService } from './personal-ai.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [PersonalAiController],
  providers: [PersonalAiService],
})
export class PersonalAiModule {}
