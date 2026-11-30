import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  Query,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { IngestTextUseCase } from '../../application/use-cases/ingest-text.use-case.js';
import { IngestFilesUseCase } from '../../application/use-cases/ingest-files.use-case.js';
import { ListDocumentsUseCase } from '../../application/use-cases/list-documents.use-case.js';
import {
  ingestTextSchema,
  listRagDocumentsQuerySchema,
  type IngestTextInput,
  type ListRagDocumentsQuery,
} from './schemas/rag.schema.js';
import {
  RagDependencyError,
  RagParsingError,
  RagValidationError,
} from '../../domain/rag.errors.js';

@Controller('rag')
export class RagController {
  constructor(
    private readonly ingestText: IngestTextUseCase,
    private readonly ingestFiles: IngestFilesUseCase,
    private readonly listDocuments: ListDocumentsUseCase,
  ) {}

  @Post('ingest/text')
  async ingestTextEndpoint(
    @Body({ schema: ingestTextSchema }) body: IngestTextInput,
  ) {
    try {
      return await this.ingestText.execute({
        text: body.text,
        title: body.title ?? null,
      });
    } catch (e) {
      if (e instanceof RagValidationError || e instanceof RagParsingError) {
        throw new BadRequestException(e.message);
      }
      if (e instanceof RagDependencyError) {
        throw new BadRequestException(e.message);
      }
      throw e;
    }
  }

  @Post('ingest/files')
  @UseInterceptors(FilesInterceptor('files', 10))
  async ingestFilesEndpoint(
    @UploadedFiles()
    files:
      | Array<{ originalname: string; mimetype?: string; buffer: Buffer }>
      | undefined,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('Nenhum arquivo enviado.');
    }
    try {
      return await this.ingestFiles.execute(files);
    } catch (e) {
      if (e instanceof RagValidationError) {
        throw new BadRequestException(e.message);
      }
      if (e instanceof RagDependencyError) {
        throw new BadRequestException(e.message);
      }
      throw e;
    }
  }

  @Get('documents')
  async listDocumentsEndpoint(
    @Query({ schema: listRagDocumentsQuerySchema })
    query: ListRagDocumentsQuery,
  ) {
    const data = await this.listDocuments.execute(query.limit);
    return { data };
  }
}
