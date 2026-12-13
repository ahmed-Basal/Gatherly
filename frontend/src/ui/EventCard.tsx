'use client';

import React from 'react';
import Link from 'next/link';
import { Box, Card, CardActionArea, CardContent, Chip, Stack, Typography } from '@mui/material';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import PeopleOutlineRoundedIcon from '@mui/icons-material/PeopleOutlineRounded';
import { format } from 'date-fns';
import { ActivityItem } from '@/core/api/types';
import { resolveMediaUrl } from '@/core/api/apiClient';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { UserAvatar } from './UserAvatar';

const CATEGORY_SURFACES: Record<string, { bg: string; accent: string }> = {
  Backend: { bg: 'linear-gradient(135deg, #064E3B 0%, #059669 100%)', accent: '#A7F3D0' },
  Frontend: { bg: 'linear-gradient(135deg, #0F766E 0%, #14B8A6 100%)', accent: '#CCFBF1' },
  DevOps: { bg: 'linear-gradient(135deg, #1E3A34 0%, #15803D 100%)', accent: '#BBF7D0' },
  'AI & ML': { bg: 'linear-gradient(135deg, #14532D 0%, #10B981 100%)', accent: '#D1FAE5' },
  Data: { bg: 'linear-gradient(135deg, #065F46 0%, #0D9488 100%)', accent: '#99F6E4' },
  Security: { bg: 'linear-gradient(135deg, #1C2E28 0%, #047857 100%)', accent: '#6EE7B7' },
  Career: { bg: 'linear-gradient(135deg, #274C3E 0%, #16A34A 100%)', accent: '#DCFCE7' },
};

export function formatPrice(priceCents: number, currency = 'USD'): string {
  if (priceCents <= 0) return 'Free';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: priceCents % 100 === 0 ? 0 : 2,
  }).format(priceCents / 100);
}

export function EventCard({ activity }: { activity: ActivityItem }) {
  const { tokens } = useThemeMode();
  const palette = CATEGORY_SURFACES[activity.category] || CATEGORY_SURFACES.Backend;
  const coverUrl = resolveMediaUrl(activity.coverImageUrl);

  return (
    <Card
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        '&:hover': {
          transform: 'translateY(-3px)',
          boxShadow: tokens.shadowCardHover,
          borderColor: tokens.primary,
        },
      }}
    >
      <CardActionArea
        component={Link}
        href={`/activities/${activity.id}`}
        sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}
      >
        <Box
          sx={{
            position: 'relative',
            height: 156,
            background: coverUrl ? `url(${coverUrl}) center/cover no-repeat` : palette.bg,
            p: 2,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {coverUrl && (
            <Box
              sx={{
                position: 'absolute',
                inset: 0,
                background: 'linear-gradient(180deg, rgba(6,30,22,0.35) 0%, rgba(6,30,22,0.65) 100%)',
              }}
            />
          )}

          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ position: 'relative', zIndex: 1 }}>
            <Chip
              label={activity.category}
              size="small"
              sx={{
                bgcolor: 'rgba(255,255,255,0.92)',
                color: '#064E3B',
                fontWeight: 700,
              }}
            />
            <Chip
              className="tabular-nums"
              label={formatPrice(activity.priceCents, activity.currency)}
              size="small"
              sx={{
                bgcolor: activity.priceCents === 0 ? '#ECFDF5' : '#064E3B',
                color: activity.priceCents === 0 ? '#047857' : '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.28)',
                fontWeight: 700,
              }}
            />
          </Stack>

          <Stack direction="row" spacing={1} sx={{ position: 'relative', zIndex: 1 }}>
            {activity.isCancelled && (
              <Chip label="Cancelled" size="small" sx={{ bgcolor: tokens.rose, color: '#FFF' }} />
            )}
            {!activity.isCancelled && activity.isGoing && (
              <Chip label="Attending" size="small" sx={{ bgcolor: '#10B981', color: '#042218' }} />
            )}
            {!activity.isCancelled && activity.isWaitlisted && (
              <Chip
                label={`Waitlist #${activity.waitlistPosition}`}
                size="small"
                sx={{ bgcolor: '#FEF3C7', color: '#92400E' }}
              />
            )}
            {!activity.isCancelled && activity.isSoldOut && !activity.isGoing && !activity.isWaitlisted && (
              <Chip label="Waitlist Open" size="small" sx={{ bgcolor: '#FEF3C7', color: '#92400E' }} />
            )}
          </Stack>
        </Box>

        <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5, p: 2.5 }}>
          <Typography
            variant="h6"
            sx={{
              fontSize: '1.05rem',
              lineHeight: 1.32,
              color: tokens.textPrimary,
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {activity.title}
          </Typography>

          <Stack spacing={0.75} sx={{ color: tokens.textSecondary }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <CalendarTodayOutlinedIcon sx={{ fontSize: 15, color: tokens.primary }} />
              <Typography variant="body2" fontWeight={500} className="tabular-nums">
                {format(new Date(activity.date), 'EEE, MMM d · h:mm a')}
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} alignItems="center">
              <LocationOnOutlinedIcon sx={{ fontSize: 15, color: tokens.primary }} />
              <Typography variant="body2" noWrap>
                {activity.city} — {activity.venue}
              </Typography>
            </Stack>
          </Stack>

          <Box
            sx={{
              mt: 'auto',
              pt: 1.75,
              borderTop: `1px solid ${tokens.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <Stack direction="row" spacing={1} alignItems="center">
              <UserAvatar displayName={activity.hostDisplayName} imageUrl={activity.hostImageUrl} size={26} />
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                {activity.hostDisplayName}
              </Typography>
            </Stack>

            <Stack direction="row" spacing={0.6} alignItems="center" sx={{ color: tokens.textMuted }}>
              <PeopleOutlineRoundedIcon sx={{ fontSize: 16 }} />
              <Typography variant="caption" fontWeight={700} className="tabular-nums">
                {activity.attendeeCount}/{activity.maxCapacity}
              </Typography>
            </Stack>
          </Box>
        </CardContent>
      </CardActionArea>
    </Card>
  );
}
