'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Button,
  Chip,
  Container,
  Grid,
  Paper,
  Skeleton,
  Stack,
  Typography,
} from '@mui/material';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import PeopleOutlineRoundedIcon from '@mui/icons-material/PeopleOutlineRounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import LocalFireDepartmentRoundedIcon from '@mui/icons-material/LocalFireDepartmentRounded';
import { format } from 'date-fns';
import { apiClient, ApiEnvelope, getEventTags, resolveEventCoverUrl } from '@/core/api/apiClient';
import { ActivityItem, HomePageData } from '@/core/api/types';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { EventCard, formatPrice } from '@/ui/EventCard';

function useCountdown(targetIso?: string) {
  const [remaining, setRemaining] = useState({ days: 0, hours: 0, mins: 0, secs: 0 });

  useEffect(() => {
    if (!targetIso) return;
    const targetMs = new Date(targetIso).getTime();
    const tick = () => {
      const diff = Math.max(0, targetMs - Date.now());
      setRemaining({
        days: Math.floor(diff / 86_400_000),
        hours: Math.floor((diff % 86_400_000) / 3_600_000),
        mins: Math.floor((diff % 3_600_000) / 60_000),
        secs: Math.floor((diff % 60_000) / 1000),
      });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  return remaining;
}

function FlagshipMeetupPass({ activity }: { activity: ActivityItem }) {
  const { tokens } = useThemeMode();
  const countdown = useCountdown(activity.date);
  const coverUrl = resolveEventCoverUrl(activity.coverImageUrl, activity.category);
  const tags = getEventTags(activity.category);
  const eventDate = new Date(activity.date);

  return (
    <Paper
      sx={{
        borderRadius: 4,
        overflow: 'hidden',
        bgcolor: tokens.surface,
        border: '1px solid rgba(20, 184, 166, 0.55)',
        boxShadow: '0 24px 60px -12px rgba(0, 0, 0, 0.65), 0 0 28px rgba(14, 165, 233, 0.22)',
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{
          px: 2.5,
          py: 1.5,
          borderBottom: `1px solid ${tokens.border}`,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <ConfirmationNumberOutlinedIcon sx={{ fontSize: 17, color: tokens.primaryDeep }} />
          <Typography
            variant="caption"
            sx={{ fontWeight: 800, letterSpacing: '0.1em', color: tokens.textSecondary }}
          >
            FLAGSHIP MEETUP PASS
          </Typography>
        </Stack>
        <Chip
          icon={<LocalFireDepartmentRoundedIcon sx={{ fontSize: '14px !important', color: '#FB7185 !important' }} />}
          label={`HOT #1 · ${formatPrice(activity.priceCents, activity.currency).toUpperCase()}`}
          size="small"
          sx={{
            height: 24,
            fontWeight: 800,
            fontSize: '0.7rem',
            bgcolor: tokens.roseBg,
            color: '#FDA4AF',
            border: '1px solid rgba(244, 63, 94, 0.4)',
          }}
        />
      </Stack>

      <Box sx={{ position: 'relative', height: 196, overflow: 'hidden' }}>
        <Box
          component="img"
          src={coverUrl}
          alt={activity.title}
          sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(180deg, rgba(10,14,26,0.2) 0%, rgba(19,26,45,0.92) 100%)',
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            top: 14,
            left: 14,
            px: 1.4,
            py: 0.75,
            borderRadius: 2,
            bgcolor: 'rgba(10, 14, 26, 0.85)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            color: '#FFFFFF',
            textAlign: 'center',
            minWidth: 52,
          }}
        >
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, lineHeight: 1, fontSize: '0.65rem', color: '#38BDF8' }}>
            {format(eventDate, 'MMM').toUpperCase()}
          </Typography>
          <Typography variant="h6" className="tabular-nums" sx={{ fontWeight: 800, lineHeight: 1.15 }}>
            {format(eventDate, 'dd')}
          </Typography>
        </Box>
      </Box>

      <Box sx={{ p: 2.75, pt: 1.5 }}>
        <Typography variant="h6" sx={{ fontSize: '1.2rem', lineHeight: 1.3, mb: 1.25 }}>
          {activity.title}
        </Typography>

        <Stack spacing={0.65} sx={{ color: tokens.textSecondary, mb: 1.75 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <CalendarTodayOutlinedIcon sx={{ fontSize: 15, color: tokens.primary }} />
            <Typography variant="body2" className="tabular-nums">
              {format(eventDate, 'EEEE, dd MMM yyyy · h:mm a')}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center">
            <LocationOnOutlinedIcon sx={{ fontSize: 15, color: tokens.teal }} />
            <Typography variant="body2" noWrap>
              {activity.venue}, {activity.city}
            </Typography>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ mb: 2 }}>
          {tags.map((tag) => (
            <Typography
              key={tag}
              variant="caption"
              sx={{
                px: 1.1,
                py: 0.3,
                borderRadius: 1.5,
                bgcolor: tokens.surfaceSubtle,
                color: tokens.textSecondary,
                border: `1px solid ${tokens.border}`,
                fontWeight: 600,
              }}
            >
              {tag}
            </Typography>
          ))}
        </Stack>

        <Grid
          container
          spacing={1}
          sx={{
            p: 1.5,
            mb: 2.25,
            borderRadius: 2.5,
            bgcolor: 'rgba(10, 14, 26, 0.55)',
            border: `1px solid ${tokens.border}`,
          }}
        >
          {[
            { label: 'Days', value: countdown.days },
            { label: 'Hours', value: countdown.hours },
            { label: 'Mins', value: countdown.mins },
            { label: 'Secs', value: countdown.secs },
          ].map((unit) => (
            <Grid key={unit.label} size={{ xs: 3 }} sx={{ textAlign: 'center' }}>
              <Typography
                variant="h5"
                className="tabular-nums mono-code"
                sx={{ fontWeight: 800, color: tokens.textPrimary, lineHeight: 1.15 }}
              >
                {String(unit.value).padStart(2, '0')}
              </Typography>
              <Typography variant="caption" color="text.secondary" fontWeight={600}>
                {unit.label}
              </Typography>
            </Grid>
          ))}
        </Grid>

        <Button
          component={Link}
          href={`/activities/${activity.id}`}
          variant="contained"
          fullWidth
          size="large"
          endIcon={<ArrowForwardRoundedIcon />}
          sx={{ py: 1.3, borderRadius: 2.5 }}
        >
          Reserve Your Spot
        </Button>
      </Box>
    </Paper>
  );
}

export default function HomePage() {
  const { tokens } = useThemeMode();

  const { data, isLoading } = useQuery({
    queryKey: ['home'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<HomePageData>>('/home');
      return res.data.data;
    },
  });

  const flagship = data?.featuredActivities?.[0];

  return (
    <Box>
      {/* EventHub Midnight Hero */}
      <Box
        className="hero-grid-bg"
        sx={{
          borderBottom: `1px solid ${tokens.border}`,
          py: { xs: 7, md: 10 },
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={5} alignItems="center">
            <Grid size={{ xs: 12, md: 6.5 }}>
              <Chip
                label="●  GATHERLY GLOBAL · DEVELOPER NETWORK"
                size="small"
                sx={{
                  mb: 3,
                  px: 1,
                  height: 30,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  bgcolor: tokens.primarySoft,
                  color: tokens.primaryDeep,
                  border: `1px solid ${tokens.primarySoftBorder}`,
                  borderRadius: 999,
                }}
              />

              <Typography
                variant="h1"
                sx={{
                  fontSize: { xs: '2.5rem', sm: '3.4rem', md: '4rem' },
                  color: tokens.textPrimary,
                  maxWidth: '14ch',
                }}
              >
                Where Top Engineers{' '}
                <Box component="span" sx={{ color: tokens.primary }}>
                  Gather &amp;
                </Box>{' '}
                <Box component="span" sx={{ color: tokens.teal }}>
                  Build.
                </Box>
              </Typography>

              <Typography
                variant="body1"
                sx={{
                  mt: 2.75,
                  fontSize: '1.08rem',
                  lineHeight: 1.7,
                  color: tokens.textSecondary,
                  maxWidth: '50ch',
                }}
              >
                Discover high-signal tech meetups, workshops, and developer conferences across London, Berlin, San Francisco, Tokyo, and beyond — with live Socket.IO discussions and instant SSE notifications.
              </Typography>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.75} sx={{ mt: 4 }}>
                <Button
                  component={Link}
                  href="/activities"
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForwardRoundedIcon />}
                  sx={{ px: 3.5, py: 1.4, borderRadius: 999 }}
                >
                  Explore Meetups
                </Button>
                <Button
                  component={Link}
                  href="/createActivity"
                  variant="outlined"
                  size="large"
                  startIcon={<AddRoundedIcon />}
                  sx={{ px: 3, py: 1.4, borderRadius: 999 }}
                >
                  Host an Event
                </Button>
              </Stack>

              <Stack direction="row" flexWrap="wrap" sx={{ mt: 5.5, gap: 4 }}>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <PeopleOutlineRoundedIcon sx={{ color: tokens.primary }} />
                  <Box>
                    <Typography variant="h6" className="tabular-nums" fontWeight={800}>
                      2,500+
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Engineers
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <CalendarTodayOutlinedIcon sx={{ color: tokens.teal }} />
                  <Box>
                    <Typography variant="h6" className="tabular-nums" fontWeight={800}>
                      {data?.stats.totalEvents ?? 8}+
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Active Meetups
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <TerminalRoundedIcon sx={{ color: tokens.primaryDeep }} />
                  <Box>
                    <Typography variant="h6" fontWeight={800}>
                      Live
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Socket.IO &amp; SSE
                    </Typography>
                  </Box>
                </Stack>
              </Stack>
            </Grid>

            <Grid size={{ xs: 12, md: 5.5 }}>
              {flagship ? (
                <FlagshipMeetupPass activity={flagship} />
              ) : (
                <Skeleton variant="rounded" height={470} sx={{ borderRadius: 4 }} />
              )}
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Hottest Meetups Grid */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
          spacing={2}
          sx={{ mb: 4 }}
        >
          <Box>
            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mb: 0.75 }}>
              <LocalFireDepartmentRoundedIcon sx={{ fontSize: 16, color: tokens.rose }} />
              <Typography
                variant="caption"
                sx={{ color: tokens.rose, fontWeight: 800, letterSpacing: '0.1em' }}
              >
                TRENDING BY HOT ALGORITHM
              </Typography>
            </Stack>
            <Typography variant="h3" sx={{ fontSize: { xs: '1.85rem', md: '2.25rem' } }}>
              Hottest Meetups on Gatherly
            </Typography>
          </Box>

          <Button
            component={Link}
            href="/activities"
            variant="outlined"
            endIcon={<ArrowForwardRoundedIcon />}
            sx={{ borderRadius: 999 }}
          >
            View All Events
          </Button>
        </Stack>

        <Grid container spacing={3}>
          {isLoading
            ? Array.from({ length: 6 }).map((_, idx) => (
                <Grid key={idx} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Skeleton variant="rounded" height={370} sx={{ borderRadius: 4 }} />
                </Grid>
              ))
            : (data?.featuredActivities ?? []).map((activity) => (
                <Grid key={activity.id} size={{ xs: 12, sm: 6, md: 4 }}>
                  <EventCard activity={activity} />
                </Grid>
              ))}
        </Grid>
      </Container>
    </Box>
  );
}
