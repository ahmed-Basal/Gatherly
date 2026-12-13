'use client';

import React from 'react';
import Link from 'next/link';
import { Box, Container, Stack, Typography } from '@mui/material';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { BrandLogo } from '@/ui/BrandLogo';

export function Footer() {
  const { tokens } = useThemeMode();

  return (
    <Box
      component="footer"
      sx={{
        mt: 'auto',
        borderTop: `1px solid ${tokens.border}`,
        bgcolor: tokens.surface,
        py: 5,
      }}
    >
      <Container maxWidth="lg">
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={3}
        >
          <Box>
            <BrandLogo size={28} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 420 }}>
              Global developer meetups, concurrency-safe ticketing, fair FIFO waitlists, and real-time community operations powered by NestJS 11 &amp; Next.js 15.
            </Typography>
          </Box>

          <Stack direction="row" spacing={3}>
            <Link href="/activities" style={{ color: tokens.textSecondary, textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600 }}>
              Discover Events
            </Link>
            <Link href="/tickets" style={{ color: tokens.textSecondary, textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600 }}>
              Tickets
            </Link>
            <Link href="/login" style={{ color: tokens.textSecondary, textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600 }}>
              Sign In
            </Link>
          </Stack>
        </Stack>
      </Container>
    </Box>
  );
}
