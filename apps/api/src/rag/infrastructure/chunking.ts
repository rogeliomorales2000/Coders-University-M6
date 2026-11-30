export interface ChunkOptions {
  chunkSize?: number;
  overlap?: number;
}

export function chunkText(text: string, options: ChunkOptions = {}): string[] {
  const chunkSize = options.chunkSize ?? 800;
  const overlap = options.overlap ?? 100;
  if (chunkSize <= 0) return [text];
  const chunks: string[] = [];
  let start = 0;
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  while (start < normalized.length) {
    const end = Math.min(start + chunkSize, normalized.length);
    const slice = normalized.slice(start, end).trim();
    if (slice.length > 0) chunks.push(slice);
    if (end >= normalized.length) break;
    start = end - overlap;
    if (start < 0) start = 0;
  }
  return chunks;
}
