import { Controller, Get, Inject } from '@nestjs/common';
import { CHAT_MODEL_PORT, type ChatModelPort } from '../../domain/chat.js';
import { ChatModelUnavailableError } from '../../domain/chat.errors.js';

@Controller('models')
export class ModelsController {
  constructor(
    @Inject(CHAT_MODEL_PORT)
    private readonly chatModel: ChatModelPort,
  ) {}

  @Get()
  async list() {
    try {
      const models = await this.chatModel.listModels();
      return { data: models };
    } catch (error) {
      if (error instanceof ChatModelUnavailableError) {
        return { data: [] };
      }
      throw error;
    }
  }
}
