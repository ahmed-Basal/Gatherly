import * as crypto from 'crypto';

export function createActivitySlug(title: string, suffix?: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 64)
    .replace(/^-|-$/g, '');

  const tail = suffix || crypto.randomBytes(3).toString('hex');
  return `${base || 'event'}-${tail}`;
}

export function generateCheckInCode(): string {
  const part1 = crypto.randomBytes(2).toString('hex').toUpperCase();
  const part2 = crypto.randomBytes(2).toString('hex').toUpperCase();
  return `GATHERLY-${part1}-${part2}`;
}
