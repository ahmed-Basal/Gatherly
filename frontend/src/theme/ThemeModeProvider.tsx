'use client';

import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import { AppRouterCacheProvider } from '@mui/material-nextjs/v15-appRouter';
import { GatherlyTokens, ThemeMode, getTokens } from './tokens';

interface ThemeModeContextValue {
  mode: ThemeMode;
  tokens: GatherlyTokens;
  toggleMode: () => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue>({
  mode: 'dark',
  tokens: getTokens('dark'),
  toggleMode: () => undefined,
});

export function useThemeMode() {
  return useContext(ThemeModeContext);
}

export function ThemeModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<ThemeMode>('dark');

  useEffect(() => {
    const saved = window.localStorage.getItem('gatherly-theme');
    if (saved === 'light' || saved === 'dark') {
      setMode(saved);
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    window.localStorage.setItem('gatherly-theme', mode);
  }, [mode]);

  const tokens = useMemo(() => getTokens(mode), [mode]);

  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode,
          primary: {
            main: tokens.primary,
            dark: tokens.primaryHover,
            contrastText: '#FFFFFF',
          },
          secondary: {
            main: tokens.teal,
          },
          error: {
            main: tokens.rose,
          },
          warning: {
            main: tokens.amber,
          },
          background: {
            default: tokens.bg,
            paper: tokens.surface,
          },
          text: {
            primary: tokens.textPrimary,
            secondary: tokens.textSecondary,
          },
          divider: tokens.border,
        },
        shape: { borderRadius: 4 },
        typography: {
          fontFamily: 'var(--font-plus-jakarta), -apple-system, BlinkMacSystemFont, sans-serif',
          h1: { fontWeight: 800, letterSpacing: '-0.035em', lineHeight: 1.06 },
          h2: { fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.15 },
          h3: { fontWeight: 700, letterSpacing: '-0.025em', lineHeight: 1.2 },
          h4: { fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.25 },
          h5: { fontWeight: 700, letterSpacing: '-0.015em' },
          h6: { fontWeight: 700, letterSpacing: '-0.01em' },
          button: { textTransform: 'none', fontWeight: 600, letterSpacing: '-0.005em' },
        },
        components: {
          MuiButton: {
            styleOverrides: {
              root: {
                borderRadius: 10,
                padding: '9px 18px',
                boxShadow: 'none',
                transition: 'all 180ms cubic-bezier(0.22, 1, 0.36, 1)',
                '&:hover': { boxShadow: 'none' },
              },
              containedPrimary: {
                background:
                  mode === 'dark'
                    ? 'linear-gradient(135deg, #0EA5E9 0%, #0284C7 100%)'
                    : '#0284C7',
                color: '#FFFFFF',
                '&:hover': {
                  background:
                    mode === 'dark'
                      ? 'linear-gradient(135deg, #38BDF8 0%, #0EA5E9 100%)'
                      : '#0369A1',
                  boxShadow: tokens.shadowGlow,
                },
              },
              outlined: {
                borderColor: tokens.borderStrong,
                '&:hover': {
                  borderColor: tokens.primary,
                  backgroundColor: tokens.primarySoft,
                },
              },
            },
          },
          MuiPaper: {
            defaultProps: { elevation: 0 },
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                border: `1px solid ${tokens.border}`,
              },
            },
          },
          MuiCard: {
            defaultProps: { elevation: 0 },
            styleOverrides: {
              root: {
                backgroundImage: 'none',
                backgroundColor: tokens.surface,
                border: `1px solid ${tokens.border}`,
                borderRadius: 16,
                boxShadow: tokens.shadowCard,
                transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms ease, border-color 220ms ease',
              },
            },
          },
          MuiChip: {
            styleOverrides: {
              root: {
                borderRadius: 8,
                fontWeight: 600,
                fontSize: '0.78rem',
              },
            },
          },
          MuiTextField: {
            defaultProps: { size: 'small' },
            styleOverrides: {
              root: {
                '& .MuiOutlinedInput-root': {
                  borderRadius: 10,
                  backgroundColor: mode === 'dark' ? '#172036' : tokens.surface,
                  '& fieldset': { borderColor: tokens.border },
                  '&:hover fieldset': { borderColor: tokens.borderStrong },
                  '&.Mui-focused fieldset': { borderColor: tokens.primary, borderWidth: 1.5 },
                },
              },
            },
          },
          MuiTableCell: {
            styleOverrides: {
              head: {
                fontWeight: 700,
                fontSize: '0.76rem',
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
                color: tokens.textSecondary,
                backgroundColor: tokens.surfaceSubtle,
              },
            },
          },
        },
      }),
    [mode, tokens],
  );

  const toggleMode = () => setMode((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <AppRouterCacheProvider>
      <ThemeModeContext.Provider value={{ mode, tokens, toggleMode }}>
        <ThemeProvider theme={theme}>
          <CssBaseline />
          {children}
        </ThemeProvider>
      </ThemeModeContext.Provider>
    </AppRouterCacheProvider>
  );
}
