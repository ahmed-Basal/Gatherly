export type ThemeMode = 'dark' | 'light';

export interface GatherlyTokens {
  bg: string;
  surface: string;
  surfaceSubtle: string;
  surfaceHover: string;
  primary: string;
  primaryHover: string;
  primaryDeep: string;
  primarySoft: string;
  primarySoftBorder: string;
  teal: string;
  tealSoft: string;
  amber: string;
  amberBg: string;
  rose: string;
  roseBg: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  shadowCard: string;
  shadowCardHover: string;
  shadowDropdown: string;
  shadowGlow: string;
}

/**
 * Signature EventHub Midnight Electric palette (Default)
 */
export const darkTokens: GatherlyTokens = {
  bg: '#0A0E1A',
  surface: '#131A2D',
  surfaceSubtle: '#1C2640',
  surfaceHover: '#243152',
  primary: '#0EA5E9',
  primaryHover: '#0284C7',
  primaryDeep: '#38BDF8',
  primarySoft: 'rgba(14, 165, 233, 0.14)',
  primarySoftBorder: 'rgba(14, 165, 233, 0.34)',
  teal: '#14B8A6',
  tealSoft: 'rgba(20, 184, 166, 0.14)',
  amber: '#F59E0B',
  amberBg: 'rgba(245, 158, 11, 0.16)',
  rose: '#F43F5E',
  roseBg: 'rgba(244, 63, 94, 0.16)',
  border: 'rgba(255, 255, 255, 0.10)',
  borderStrong: 'rgba(148, 163, 184, 0.24)',
  textPrimary: '#FFFFFF',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  shadowCard: '0 16px 40px -12px rgba(0, 0, 0, 0.55)',
  shadowCardHover: '0 24px 52px -12px rgba(0, 0, 0, 0.7), 0 0 0 1px rgba(14, 165, 233, 0.35)',
  shadowDropdown: '0 22px 48px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(255, 255, 255, 0.12)',
  shadowGlow: '0 10px 30px rgba(14, 165, 233, 0.30)',
};

/**
 * Clean Crisp Sky-Slate Light palette (Optional Toggle)
 */
export const lightTokens: GatherlyTokens = {
  bg: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceSubtle: '#F1F5F9',
  surfaceHover: '#E2E8F0',
  primary: '#0284C7',
  primaryHover: '#0369A1',
  primaryDeep: '#075985',
  primarySoft: '#E0F2FE',
  primarySoftBorder: '#BAE6FD',
  teal: '#0D9488',
  tealSoft: '#CCFBF1',
  amber: '#D97706',
  amberBg: '#FEF3C7',
  rose: '#E11D48',
  roseBg: '#FFE4E6',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  shadowCard: '0 4px 14px -2px rgba(15, 23, 42, 0.06)',
  shadowCardHover: '0 16px 34px -8px rgba(2, 132, 199, 0.16)',
  shadowDropdown: '0 18px 40px -10px rgba(15, 23, 42, 0.16), 0 0 0 1px #E2E8F0',
  shadowGlow: '0 8px 24px rgba(2, 132, 199, 0.25)',
};

export function getTokens(mode: ThemeMode): GatherlyTokens {
  return mode === 'light' ? lightTokens : darkTokens;
}
