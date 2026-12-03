import mammoth from 'mammoth';
import { RagParsingError } from '../domain/rag.errors.js';

export async function extractTextFromBuffer(
  buffer: Buffer,
  filename: string,
  mimeType?: string | null,
): Promise<string> {
  const ext = filename.toLowerCase().split('.').pop() ?? '';
  try {
    if (ext === 'txt' || ext === 'md' || mimeType?.startsWith('text/')) {
      return buffer.toString('utf-8');
    }
    if (ext === 'pdf' || mimeType === 'application/pdf') {
      // pdf-parse v2 API may vary; try common patterns
      const mod: any = await import('pdf-parse');
      const parser = mod?.PDFParse ?? mod?.default ?? mod;

      // pdf-parse v2: classe PDFParse, instanciada com { data: buffer }.
      if (
        typeof parser === 'function' &&
        parser.prototype &&
        typeof parser.prototype.getText === 'function'
      ) {
        const instance = new parser({ data: buffer });
        try {
          const data = await instance.getText();
          return String(data?.text ?? '');
        } finally {
          await instance.destroy?.();
        }
      }

      // pdf-parse v1: função que recebe o buffer diretamente.
      if (typeof parser === 'function') {
        const data = await parser(buffer);
        return String(data?.text ?? '');
      }
      // Fallback: try instantiation pattern
      if (
        parser &&
        typeof parser === 'object' &&
        typeof parser.getText === 'function'
      ) {
        const data = await parser.getText(buffer);
        return String(data?.text ?? data ?? '');
      }
      throw new RagParsingError('Parser de PDF indisponível.');
    }
    if (
      ext === 'docx' ||
      mimeType ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      const result = await mammoth.extractRawText({ buffer });
      return String(result?.value ?? '');
    }
    if (ext === 'doc') {
      throw new RagParsingError(
        'Arquivos .doc não são suportados no MVP. Use .docx, .pdf, .md ou .txt.',
      );
    }
    throw new RagParsingError(
      `Formato não suportado: .${ext || 'desconhecido'}`,
    );
  } catch (e) {
    if (e instanceof RagParsingError) throw e;
    throw new RagParsingError('Falha ao extrair texto do arquivo.');
  }
}
