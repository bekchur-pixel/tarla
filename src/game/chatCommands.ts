export function isJoinCommand(message: string): boolean {
  const normalized = message
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '')
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/ı/g, 'i')
    .trim();

  return normalized === 'katil';
}

export function readChatMessage(data: { content?: unknown; comment?: unknown }): string {
  if (typeof data.content === 'string' && data.content.trim()) return data.content;
  return typeof data.comment === 'string' ? data.comment : '';
}
