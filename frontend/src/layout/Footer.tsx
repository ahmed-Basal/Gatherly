'use client';

import React from 'react';
import Link from 'next/link';
import { Box, Chip, Container, Grid, Stack, Typography } from '@mui/material';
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
        py: 5.5,
      }}
    >
      <Container maxWidth="lg">
        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 4 }}>
            <BrandLogo size={30} />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, maxWidth: 320, lineHeight: 1.65 }}>
              Where global software engineers gather, learn, and build together — powered by NestJS 11, Next.js 15 App Router, Socket.IO, and SSE.
            </Typography>
          </Grid>

          <Grid size={{ xs: 6, md: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ color: tokens.primaryDeep, mb: 1.5 }}>
              Platform
            </Typography>
            <Stack spacing={1}>
              {[
                { label: 'Explore Meetups', href: '/activities' },
                { label: 'Host an Event', href: '/createActivity' },
                { label: 'My Tickets', href: '/tickets' },
                { label: 'Sign In', href: '/login' },
              ].map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  style={{ color: tokens.textSecondary, textDecoration: 'none', fontSize: '0.88rem' }}
                >
                  {item.label}
                </Link>
              ))}
            </Stack>
          </Grid>

          <Grid size={{ xs: 6, md: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ color: tokens.teal, mb: 1.5 }}>
              Tracks
            </Typography>
            <Stack spacing={1}>
              {['Backend', 'Frontend', 'DevOps', 'AI & ML', 'Security'].map((track) => (
                <Link
                  key={track}
                  href={`/activities?category=${encodeURIComponent(track)}`}
                  style={{ color: tokens.textSecondary, textDecoration: 'none', fontSize: '0.88rem' }}
                >
                  {track}
                </Link>
              ))}
            </Stack>
          </Grid>

          <Grid size={{ xs: 12, md: 3 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ color: tokens.primaryDeep, mb: 1.5 }}>
              Real-Time Stack
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={1}>
              <Chip
                label="Socket.IO Chat"
                size="small"
                sx={{
                  bgcolor: tokens.primarySoft,
                  color: tokens.primaryDeep,
                  border: `1px solid ${tokens.primarySoftBorder}`,
                }}
              />
              <Chip
                label="SSE Notifications"
                size="small"
                sx={{
                  bgcolor: tokens.tealSoft,
                  color: tokens.teal,
                  border: '1px solid rgba(20, 184, 166, 0.34)',
                }}
              />
              <Chip
                label="Next.js SSR"
                size="small"
                sx={{
                  bgcolor: tokens.surfaceSubtle,
                  color: tokens.textSecondary,
                  border: `1px solid ${tokens.borderStrong}`,
                }}
              />
            </Stack>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}
