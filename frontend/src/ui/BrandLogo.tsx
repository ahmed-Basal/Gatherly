'use client';

import React from 'react';
import { Box, Typography } from '@mui/material';
import { useThemeMode } from '@/theme/ThemeModeProvider';

export function BrandLogo({ size = 32, showWordmark = true }: { size?: number; showWordmark?: boolean }) {
  const { tokens } = useThemeMode();

  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <rect width="36" height="36" rx="10" fill={tokens.primary} />
        <path
          d="M24.2 14.3C23.1 12.1 20.8 10.7 18.1 10.7C13.9 10.7 10.7 13.8 10.7 18C10.7 22.2 13.9 25.3 18.2 25.3C22.2 25.3 25.2 22.5 25.3 18.4V17.1H18.1V20.1H21.7C21.3 21.5 19.9 22.4 18.2 22.4C15.6 22.4 13.8 20.6 13.8 18C13.8 15.4 15.6 13.6 18.1 13.6C19.6 13.6 20.8 14.3 21.5 15.4L24.2 14.3Z"
          fill="#FFFFFF"
        />
        <circle cx="24.5" cy="11.5" r="2.1" fill="#A7F3D0" />
      </svg>
      {showWordmark && (
        <Typography
          component="span"
          sx={{
            fontWeight: 800,
            fontSize: '1.15rem',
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
