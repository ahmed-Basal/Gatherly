export type ThemeMode = 'light' | 'dark';

export interface EditorialTokens {
  bg: string;
  surface: string;
  surfaceSubtle: string;
  surfaceHover: string;
  primary: string;
  primaryHover: string;
  primaryDeep: string;
  primarySoft: string;
  primarySoftBorder: string;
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
}

export const lightTokens: EditorialTokens = {
  bg: '#FAFBF9',
  surface: '#FFFFFF',
  surfaceSubtle: '#F1F6F3',
  surfaceHover: '#E7F3EC',
  primary: '#059669',
  primaryHover: '#047857',
  primaryDeep: '#064E3B',
  primarySoft: '#ECFDF5',
  primarySoftBorder: '#A7F3D0',
  amber: '#B45309',
  amberBg: '#FEF3C7',
  rose: '#BE123C',
  roseBg: '#FFE4E6',
  border: '#DCE7E0',
  borderStrong: '#B7CEBF',
  textPrimary: '#0F241C',
  textSecondary: '#3A5449',
  textMuted: '#5A7368',
  shadowCard: '0 2px 10px -2px rgba(6, 78, 59, 0.06), 0 1px 2px rgba(6, 78, 59, 0.04)',
  shadowCardHover: '0 14px 32px -8px rgba(6, 78, 59, 0.12), 0 2px 6px rgba(6, 78, 59, 0.05)',
  shadowDropdown: '0 18px 40px -10px rgba(6, 78, 59, 0.18), 0 0 0 1px #DCE7E0',
};

export const darkTokens: EditorialTokens = {
  bg: '#0A1410',
  surface: '#11201A',
  surfaceSubtle: '#172B23',
  surfaceHover: '#1E362C',
  primary: '#10B981',
  primaryHover: '#34D399',
  primaryDeep: '#A7F3D0',
  primarySoft: 'rgba(16, 185, 129, 0.14)',
  primarySoftBorder: 'rgba(52, 211, 153, 0.3)',
  amber: '#FBBF24',
  amberBg: 'rgba(245, 158, 11, 0.15)',
  rose: '#FB7185',
  roseBg: 'rgba(244, 63, 94, 0.16)',
  border: 'rgba(167, 243, 208, 0.14)',
  borderStrong: 'rgba(167, 243, 208, 0.28)',
  textPrimary: '#F2F7F4',
  textSecondary: '#A8C3B6',
  textMuted: '#789688',
  shadowCard: '0 6px 20px -4px rgba(0, 0, 0, 0.4)',
  shadowCardHover: '0 18px 36px -8px rgba(0, 0, 0, 0.55)',
  shadowDropdown: '0 22px 48px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(167, 243, 208, 0.18)',
};

export function getTokens(mode: ThemeMode): EditorialTokens {
  return mode === 'dark' ? darkTokens : lightTokens;
}
