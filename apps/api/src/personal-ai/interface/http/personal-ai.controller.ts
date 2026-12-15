import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  RequestMethod,
  Sse,
  SseSignal,
  UploadedFile,
  UseInterceptors,
  type MessageEvent,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Observable } from 'rxjs';
import type { Request } from 'express';
import { PersonalAiService } from '../../personal-ai.service.js';

function userId(req: Request): string {
  const id = (req as any).user?.sub;
  if (!id || typeof id !== 'string')
    throw new BadRequestException('Usuário inválido.');
  return id;
}

function toObservable(
  stream: AsyncIterable<{ type: string; data: Record<string, unknown> }>,
): Observable<MessageEvent> {
  return new Observable<MessageEvent>((subscriber) => {
    const iterator = stream[Symbol.asyncIterator]();
    let cancelled = false;
    void (async () => {
      try {
        while (!cancelled) {
          const next = await iterator.next();
          if (next.done) break;
          if (!cancelled)
            subscriber.next({ type: next.value.type, data: next.value.data });
        }
        if (!cancelled) subscriber.complete();
      } catch (error) {
        if (!cancelled) subscriber.error(error);
      }
    })();
    return () => {
      cancelled = true;
      void iterator.return?.();
    };
  });
}

@Controller('personal-ai')
export class PersonalAiController {
  constructor(private readonly service: PersonalAiService) {}

  @Get('conversations')
  async list(@Req() req: Request) {
    const data = await this.service.listConversations(userId(req));
    return {
      data: data.map((c) => ({
        id: c.id,
        title: c.title,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
        lastMessage: c.messages[0]?.content ?? null,
      })),
    };
  }

  @Post('conversations')
  async create(@Req() req: Request, @Body() body: { title?: string }) {
    const conv = await this.service.createConversation(
      userId(req),
      body?.title,
    );
    return {
      id: conv.id,
      title: conv.title,
      createdAt: conv.createdAt,
      updatedAt: conv.updatedAt,
    };
  }

  @Get('conversations/:id/messages')
  async messages(@Req() req: Request, @Param('id') id: string) {
    const conv = await this.service.getConversation(userId(req), id);
    return {
      id: conv.id,
      title: conv.title,
      messages: conv.messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        status: m.status,
        createdAt: m.createdAt,
      })),
    };
  }

  @Sse('conversations/:id/messages', { method: RequestMethod.POST })
  stream(
    @Req() req: Request,
    @Param('id') id: string,
    @Body() body: { content?: string },
    @SseSignal() signal: AbortSignal,
  ): Observable<MessageEvent> {
    return toObservable(
      this.service.streamTextMessage(
        userId(req),
        id,
        body?.content ?? '',
        signal,
      ),
    );
  }

  @Post('audio/transcriptions')
  @UseInterceptors(FileInterceptor('file'))
  async transcribe(@Req() req: Request, @UploadedFile() file: any) {
    if (!file) throw new BadRequestException('Arquivo de áudio obrigatório.');
    return this.service.transcribeAudio(userId(req), file);
  }

  @Post('conversations/:id/messages/audio')
  @UseInterceptors(FileInterceptor('file'))
  async audioMessage(
    @Req() req: Request,
    @Param('id') id: string,
    @UploadedFile() file: any,
  ) {
    if (!file) throw new BadRequestException('Arquivo de áudio obrigatório.');
    return this.service.handleAudioMessage(userId(req), id, file);
  }

  @Post('sql/execute')
  async executeSql(
    @Req() req: Request,
    @Body()
    body: { conversationId?: string; sql?: string; confirmed?: boolean },
  ) {
    return this.service.executeSql(
      userId(req),
      body?.conversationId ?? null,
      body?.sql ?? '',
      Boolean(body?.confirmed),
    );
  }

  @Post('sql/confirmations/:id/approve')
  async approveSql(@Req() req: Request, @Param('id') id: string) {
    return this.service.confirmSql(userId(req), id, true);
  }

  @Post('sql/confirmations/:id/cancel')
  async cancelSql(@Req() req: Request, @Param('id') id: string) {
    return this.service.confirmSql(userId(req), id, false);
  }

  @Post('web-fetch')
  async webFetch(@Body() body: { url?: string }) {
    return this.service.webFetch(body?.url ?? '');
  }
}
