'use client';

import React from 'react';
import { Box, Typography } from '@mui/material';
import { useThemeMode } from '@/theme/ThemeModeProvider';

export function BrandLogo({ size = 34, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  const { tokens } = useThemeMode();

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
      <Box
        sx={{
          width: size,
          height: size,
          borderRadius: 2.5,
          background: 'linear-gradient(135deg, #0EA5E9 0%, #14B8A6 100%)',
          boxShadow: '0 0 22px rgba(14, 165, 233, 0.42)',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        <svg
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M17.2 8.8C16.2 6.8 14.2 5.5 11.8 5.5C8.1 5.5 5.3 8.3 5.3 12C5.3 15.7 8.1 18.5 11.9 18.5C15.4 18.5 18.1 16 18.2 12.4V11.2H11.8V13.8H15C14.6 15.1 13.4 15.9 11.9 15.9C9.6 15.9 8 14.3 8 12C8 9.7 9.6 8.1 11.8 8.1C13.1 8.1 14.2 8.7 14.8 9.7L17.2 8.8Z"
            fill="#FFFFFF"
          />
          <circle cx="17.8" cy="6.2" r="1.9" fill="#E0F2FE" />
        </svg>
      </Box>
      {showWordmark && (
        <Typography
          component="span"
          sx={{
            fontWeight: 800,
            fontSize: '1.18rem',
            letterSpacing: '-0.03em',
            color: tokens.textPrimary,
          }}
        >
          Gatherly
        </Typography>
      )}
    </Box>
  );
}
