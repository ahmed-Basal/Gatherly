import axios from 'axios';

export interface ApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  errors?: string[];
}

export const apiClient = axios.create({
  baseURL: '/api/proxy',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

export function extractApiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as { message?: string; errors?: string[] } | undefined;
    if (data?.errors?.length) return data.errors.join(' · ');
    if (data?.message) return data.message;
    return err.message;
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('/api/')) return `/api/proxy/${url.slice(5)}`;
  return url;
}

const CATEGORY_PHOTOS: Record<string, string> = {
  Backend: '/images/events/backend.jpg',
  Frontend: '/images/events/frontend.jpg',
  DevOps: '/images/events/devops.jpg',
  'AI & ML': '/images/events/ai-ml.jpg',
  Data: '/images/events/data.jpg',
  Security: '/images/events/security.jpg',
  Career: '/images/events/career.jpg',
};

export function resolveEventCoverUrl(coverImageUrl?: string | null, category?: string): string {
  const explicit = resolveMediaUrl(coverImageUrl);
  if (explicit) return explicit;
  return (category && CATEGORY_PHOTOS[category]) || '/images/events/backend.jpg';
}

const CATEGORY_TAGS: Record<string, string[]> = {
  Backend: ['#nestjs', '#prisma', '#bullmq'],
  Frontend: ['#nextjs', '#react19', '#designsystems'],
  DevOps: ['#kubernetes', '#sre', '#otel'],
  'AI & ML': ['#aiagents', '#typescript', '#evals'],
  Data: ['#postgres', '#mvcc', '#locks'],
  Security: ['#zerotrust', '#argon2', '#bff'],
  Career: ['#speckit', '#craft', '#testing'],
};

export function getEventTags(category: string): string[] {
  return CATEGORY_TAGS[category] || ['#engineering', '#community', '#live'];
}
