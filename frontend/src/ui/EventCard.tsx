'use client';

import React from 'react';
import Link from 'next/link';
import {
  AvatarGroup,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import BookmarkBorderRoundedIcon from '@mui/icons-material/BookmarkBorderRounded';
import BookmarkRoundedIcon from '@mui/icons-material/BookmarkRounded';
import { format } from 'date-fns';
import { ActivityItem } from '@/core/api/types';
import { getEventTags, resolveEventCoverUrl } from '@/core/api/apiClient';
import { useBookmarks } from '@/core/store/bookmarksStore';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { UserAvatar } from './UserAvatar';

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
  const { savedIds, toggleSave } = useBookmarks();
  const isSaved = savedIds.includes(activity.id);
  const coverUrl = resolveEventCoverUrl(activity.coverImageUrl, activity.category);
  const tags = getEventTags(activity.category);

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
        '&:hover .event-card-photo': {
          transform: 'scale(1.03)',
        },
      }}
    >
      {/* Real Documentary Event Photography */}
      <Box sx={{ position: 'relative', height: 196, overflow: 'hidden', bgcolor: '#0B1F17' }}>
        <Link href={`/activities/${activity.id}`} style={{ display: 'block', height: '100%' }}>
          <Box
            component="img"
            className="event-card-photo"
            src={coverUrl}
            alt={activity.title}
            sx={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              display: 'block',
              transition: 'transform 360ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          />
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(6,24,18,0.42) 0%, rgba(6,24,18,0.06) 45%, rgba(6,24,18,0.52) 100%)',
            }}
          />
        </Link>

        {/* Top-left Status & Price Badges */}
        <Stack
          direction="row"
          spacing={0.85}
          sx={{ position: 'absolute', top: 12, left: 12, zIndex: 2 }}
        >
          {activity.isHost && (
            <Chip
              label="Hosting"
              size="small"
              sx={{
                bgcolor: tokens.primary,
                color: '#FFFFFF',
                fontWeight: 700,
                height: 26,
              }}
            />
          )}
          {!activity.isHost && activity.isGoing && (
            <Chip
              label="Going"
              size="small"
              sx={{
                bgcolor: '#10B981',
                color: '#042218',
                fontWeight: 700,
                height: 26,
              }}
            />
          )}
          {activity.isCancelled && (
            <Chip
              label="Cancelled"
              size="small"
              sx={{ bgcolor: tokens.rose, color: '#FFFFFF', fontWeight: 700, height: 26 }}
            />
          )}
          {!activity.isCancelled && activity.isSoldOut && !activity.isGoing && (
            <Chip
              label={activity.isWaitlisted ? `Waitlist #${activity.waitlistPosition}` : 'Waitlist'}
              size="small"
              sx={{ bgcolor: '#FEF3C7', color: '#92400E', fontWeight: 700, height: 26 }}
            />
          )}
          <Chip
            className="tabular-nums"
            label={formatPrice(activity.priceCents, activity.currency)}
            size="small"
            sx={{
              bgcolor: activity.priceCents === 0 ? 'rgba(236, 253, 245, 0.94)' : '#F59E0B',
              color: activity.priceCents === 0 ? '#065F46' : '#1F1400',
              fontWeight: 800,
              height: 26,
            }}
          />
        </Stack>

        {/* Top-right Bookmark Toggle */}
        <IconButton
          aria-label={isSaved ? 'Remove bookmark' : 'Save event'}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleSave(activity.id);
          }}
          size="small"
          sx={{
            position: 'absolute',
            top: 10,
            right: 10,
            zIndex: 2,
            bgcolor: 'rgba(10, 24, 18, 0.58)',
            backdropFilter: 'blur(6px)',
            color: isSaved ? '#34D399' : '#FFFFFF',
            border: '1px solid rgba(255,255,255,0.2)',
            '&:hover': { bgcolor: 'rgba(10, 24, 18, 0.8)' },
          }}
        >
          {isSaved ? <BookmarkRoundedIcon fontSize="small" /> : <BookmarkBorderRoundedIcon fontSize="small" />}
        </IconButton>
      </Box>

      {/* Card Body */}
      <CardContent sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.35, p: 2.5 }}>
        <Box>
          <Chip
            label={activity.category.toUpperCase()}
            size="small"
            sx={{
              height: 22,
              fontSize: '0.68rem',
              letterSpacing: '0.06em',
              bgcolor: tokens.primarySoft,
              color: tokens.primaryDeep,
              border: `1px solid ${tokens.primarySoftBorder}`,
              mb: 1,
            }}
          />
          <Typography
            component={Link}
            href={`/activities/${activity.id}`}
            variant="h6"
            sx={{
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
              textDecoration: 'none',
              fontSize: '1.08rem',
              lineHeight: 1.32,
              color: tokens.textPrimary,
              '&:hover': { color: tokens.primary },
            }}
          >
            {activity.title}
          </Typography>
        </Box>

        <Stack spacing={0.65} sx={{ color: tokens.textSecondary }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CalendarTodayOutlinedIcon sx={{ fontSize: 15, color: tokens.primary }} />
            <Typography variant="body2" fontWeight={500} className="tabular-nums">
              {format(new Date(activity.date), 'dd MMM yyyy · h:mm a')}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <LocationOnOutlinedIcon sx={{ fontSize: 15, color: tokens.primary }} />
            <Typography variant="body2" noWrap>
              {activity.venue}, {activity.city}
            </Typography>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ pt: 0.25 }}>
          {tags.map((tag) => (
            <Typography
              key={tag}
              variant="caption"
              sx={{
                px: 1,
                py: 0.25,
                borderRadius: 1.5,
                bgcolor: tokens.surfaceSubtle,
                color: tokens.textMuted,
                fontWeight: 600,
              }}
            >
              {tag}
            </Typography>
          ))}
        </Stack>

        <Box
          sx={{
            mt: 'auto',
            pt: 1.75,
            borderTop: `1px solid ${tokens.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Stack direction="row" spacing={1} alignItems="center">
            <AvatarGroup
              max={3}
              sx={{
                '& .MuiAvatar-root': {
                  width: 28,
                  height: 28,
                  fontSize: '0.72rem',
                  border: `2px solid ${tokens.surface}`,
                },
              }}
            >
              {activity.attendees.slice(0, 3).map((att) => (
                <UserAvatar
                  key={att.userId}
                  displayName={att.displayName}
                  imageUrl={att.imageUrl}
                  size={28}
                />
              ))}
            </AvatarGroup>
            <Typography variant="caption" color="text.secondary" fontWeight={600} className="tabular-nums">
              {activity.attendeeCount} going
            </Typography>
          </Stack>

          <Button
            component={Link}
            href={`/activities/${activity.id}`}
            size="small"
            variant="outlined"
            sx={{ py: 0.45, px: 1.5, borderRadius: 2, fontSize: '0.8rem' }}
          >
            View Event
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
}
