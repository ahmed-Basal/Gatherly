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
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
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
        border: `1px solid ${tokens.borderStrong}`,
        boxShadow: tokens.shadowCardHover,
      }}
    >
      {/* Top Pass Header */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        sx={{
          px: 2.5,
          py: 1.5,
          bgcolor: tokens.surfaceSubtle,
          borderBottom: `1px solid ${tokens.border}`,
        }}
      >
        <Stack direction="row" spacing={1} alignItems="center">
          <ConfirmationNumberOutlinedIcon sx={{ fontSize: 17, color: tokens.primary }} />
          <Typography
            variant="caption"
            sx={{ fontWeight: 800, letterSpacing: '0.08em', color: tokens.textSecondary }}
          >
            FLAGSHIP MEETUP PASS
          </Typography>
        </Stack>
        <Chip
          label={`NEXT UP · ${formatPrice(activity.priceCents, activity.currency).toUpperCase()}`}
          size="small"
          sx={{
            height: 24,
            fontWeight: 800,
            fontSize: '0.7rem',
            bgcolor: tokens.primarySoft,
            color: tokens.primaryDeep,
            border: `1px solid ${tokens.primarySoftBorder}`,
          }}
        />
      </Stack>

      {/* Real Event Crowd Photo */}
      <Box sx={{ position: 'relative', height: 210, overflow: 'hidden' }}>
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
            background: 'linear-gradient(180deg, rgba(6,24,18,0.18) 0%, rgba(6,24,18,0.68) 100%)',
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
            bgcolor: 'rgba(255, 255, 255, 0.94)',
            color: '#064E3B',
            textAlign: 'center',
            minWidth: 52,
          }}
        >
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 800, lineHeight: 1, fontSize: '0.66rem' }}>
            {format(eventDate, 'MMM').toUpperCase()}
          </Typography>
          <Typography variant="h6" className="tabular-nums" sx={{ fontWeight: 800, lineHeight: 1.15 }}>
            {format(eventDate, 'dd')}
          </Typography>
        </Box>
      </Box>

      {/* Pass Body + Live Countdown */}
      <Box sx={{ p: 2.75 }}>
        <Typography variant="h6" sx={{ fontSize: '1.15rem', lineHeight: 1.3, mb: 1.25 }}>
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
            <LocationOnOutlinedIcon sx={{ fontSize: 15, color: tokens.primary }} />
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

        {/* Live Countdown Bar */}
        <Grid
          container
          spacing={1}
          sx={{
            p: 1.5,
            mb: 2.25,
            borderRadius: 2.5,
            bgcolor: tokens.surfaceSubtle,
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
                variant="h6"
                className="tabular-nums mono-code"
                sx={{ fontWeight: 800, color: tokens.primaryDeep, lineHeight: 1.15 }}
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
      {/* Editorial Hero with Real Flagship Meetup Pass */}
      <Box
        sx={{
          bgcolor: tokens.surface,
          borderBottom: `1px solid ${tokens.border}`,
          py: { xs: 6, md: 9 },
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={5} alignItems="center">
            <Grid size={{ xs: 12, md: 7 }}>
              <Typography
                variant="h1"
                sx={{
                  fontSize: { xs: '2.35rem', sm: '3.15rem', md: '3.75rem' },
                  color: tokens.textPrimary,
                  maxWidth: '15ch',
                }}
              >
                Where engineers gather, learn &amp; build together.
              </Typography>
              <Typography
                variant="body1"
                sx={{
                  mt: 2.5,
                  fontSize: '1.1rem',
                  lineHeight: 1.65,
                  color: tokens.textSecondary,
                  maxWidth: '54ch',
                }}
              >
                Discover high-signal tech meetups, hands-on workshops, and global developer summits — with concurrency-safe QR ticketing, automatic FIFO waitlists, and real-time Q&amp;A.
              </Typography>

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 4 }}>
                <Button
                  component={Link}
                  href="/activities"
                  variant="contained"
                  size="large"
                  endIcon={<ArrowForwardRoundedIcon />}
                  sx={{ px: 3, py: 1.35 }}
                >
                  Explore Meetups
                </Button>
                <Button
                  component={Link}
                  href="/createActivity"
                  variant="outlined"
                  size="large"
                  startIcon={<AddRoundedIcon />}
                  sx={{ px: 2.75, py: 1.35 }}
                >
                  Host an Event
                </Button>
              </Stack>

              <Stack
                direction="row"
                flexWrap="wrap"
                spacing={0}
                sx={{ mt: 5, gap: 4, pt: 3.5, borderTop: `1px solid ${tokens.border}` }}
              >
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <PeopleOutlineRoundedIcon sx={{ color: tokens.primary }} />
                  <Box>
                    <Typography variant="h6" className="tabular-nums" fontWeight={800}>
                      {data?.stats.totalCities ?? 8}+ Cities
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Global Tech Hubs
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <CalendarTodayOutlinedIcon sx={{ color: tokens.primary }} />
                  <Box>
                    <Typography variant="h6" className="tabular-nums" fontWeight={800}>
                      {data?.stats.totalEvents ?? 8} Active
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Upcoming Meetups
                    </Typography>
                  </Box>
                </Stack>
                <Stack direction="row" spacing={1.25} alignItems="center">
                  <BoltRoundedIcon sx={{ color: tokens.primary }} />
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

            <Grid size={{ xs: 12, md: 5 }}>
              {flagship ? (
                <FlagshipMeetupPass activity={flagship} />
              ) : (
                <Skeleton variant="rounded" height={480} sx={{ borderRadius: 4 }} />
              )}
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Featured Events Grid */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
          spacing={2}
          sx={{ mb: 4 }}
        >
          <Box>
            <Typography variant="h3" sx={{ fontSize: { xs: '1.75rem', md: '2.15rem' } }}>
              Featured Upcoming Meetups
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5 }}>
              Curated developer workshops, summits, and architecture nights open for registration.
            </Typography>
          </Box>
          <Button component={Link} href="/activities" endIcon={<ArrowForwardRoundedIcon />}>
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

        {/* Browse by Track & City */}
        {data && (
          <Grid container spacing={3} sx={{ mt: 5 }}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, borderRadius: 3.5 }}>
                <Typography variant="h6" sx={{ mb: 2 }}>
                  Explore by Track
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {data.categories.map((cat) => (
                    <Chip
                      key={cat.name}
                      component={Link}
                      href={`/activities?category=${encodeURIComponent(cat.name)}`}
                      clickable
                      label={`${cat.name} (${cat.count})`}
                      sx={{
                        bgcolor: tokens.primarySoft,
                        color: tokens.primaryDeep,
                        border: `1px solid ${tokens.primarySoftBorder}`,
                        '&:hover': { bgcolor: tokens.surfaceHover },
                      }}
                    />
                  ))}
                </Stack>
              </Paper>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <Paper sx={{ p: 3, borderRadius: 3.5 }}>
                <Typography variant="h6" sx={{ mb: 2 }}>
                  Explore by City
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  {data.cities.map((city) => (
                    <Chip
                      key={city.name}
                      component={Link}
                      href={`/activities?city=${encodeURIComponent(city.name)}`}
                      clickable
                      variant="outlined"
                      label={`${city.name} · ${city.count}`}
                      sx={{
                        borderColor: tokens.borderStrong,
                        color: tokens.textPrimary,
                        '&:hover': { borderColor: tokens.primary, bgcolor: tokens.primarySoft },
                      }}
                    />
                  ))}
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        )}
      </Container>
    </Box>
  );
}
