'use client';

import React from 'react';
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
import PublicRoundedIcon from '@mui/icons-material/PublicRounded';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import BoltRoundedIcon from '@mui/icons-material/BoltRounded';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import { apiClient, ApiEnvelope } from '@/core/api/apiClient';
import { HomePageData } from '@/core/api/types';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { EventCard } from '@/ui/EventCard';

export default function HomePage() {
  const { tokens } = useThemeMode();

  const { data, isLoading } = useQuery({
    queryKey: ['home'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<HomePageData>>('/home');
      return res.data.data;
    },
  });

  return (
    <Box>
      {/* Editorial Hero */}
      <Box
        sx={{
          bgcolor: tokens.surface,
          borderBottom: `1px solid ${tokens.border}`,
          py: { xs: 7, md: 10 },
        }}
      >
        <Container maxWidth="lg">
          <Grid container spacing={5} alignItems="center">
            <Grid size={{ xs: 12, md: 7 }}>
              <Typography
                variant="h1"
                sx={{
                  fontSize: { xs: '2.35rem', sm: '3.15rem', md: '3.65rem' },
                  color: tokens.textPrimary,
                  maxWidth: '16ch',
                }}
              >
                Where engineering communities gather and ship together.
              </Typography>
              <Typography
                variant="body1"
                sx={{
                  mt: 2.5,
                  fontSize: '1.1rem',
                  lineHeight: 1.65,
                  color: tokens.textSecondary,
                  maxWidth: '58ch',
                }}
              >
                Discover curated developer meetups, reserve concurrency-safe tickets with automatic FIFO waitlists, join real-time session Q&amp;A, and run community events across cities worldwide.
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
                  Explore Upcoming Events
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
                {[
                  { label: 'Active Events', value: data?.stats.totalEvents ?? 8 },
                  { label: 'Global Cities', value: data?.stats.totalCities ?? 8 },
                  { label: 'Community Members', value: data?.stats.totalMembers ?? 4 },
                  { label: 'Tickets Issued', value: data?.stats.totalTicketsSold ?? 1 },
                ].map((stat) => (
                  <Box key={stat.label}>
                    <Typography
                      variant="h4"
                      className="tabular-nums"
                      sx={{ color: tokens.primaryDeep, fontWeight: 800 }}
                    >
                      {stat.value}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      {stat.label}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            </Grid>

            <Grid size={{ xs: 12, md: 5 }}>
              <Paper
                sx={{
                  p: 3.5,
                  borderRadius: 4,
                  bgcolor: tokens.surfaceSubtle,
                  border: `1px solid ${tokens.border}`,
                }}
              >
                <Typography variant="h6" sx={{ color: tokens.textPrimary, mb: 2.5 }}>
                  Built for real-world event reliability
                </Typography>
                <Stack spacing={2.25}>
                  {[
                    {
                      icon: <VerifiedUserOutlinedIcon sx={{ color: tokens.primary }} />,
                      title: 'Zero Oversold Seats',
                      desc: 'PostgreSQL advisory locks serialize RSVPs, paid checkouts, and FIFO waitlist promotions.',
                    },
                    {
                      icon: <ConfirmationNumberOutlinedIcon sx={{ color: tokens.primary }} />,
                      title: 'Instant QR Check-In Passes',
                      desc: 'Stripe & sandbox checkouts generate unique GATHERLY-* venue passes with live scanner validation.',
                    },
                    {
                      icon: <BoltRoundedIcon sx={{ color: tokens.primary }} />,
                      title: 'Real-Time Q&A & Alerts',
                      desc: 'Socket.IO Redis rooms and live SSE alerts powered by 30-second single-use opaque tickets.',
                    },
                    {
                      icon: <PublicRoundedIcon sx={{ color: tokens.primary }} />,
                      title: 'Global Developer Hubs',
                      desc: 'Browse meetups across London, Berlin, San Francisco, Tokyo, Amsterdam, Austin, Cairo, and Toronto.',
                    },
                  ].map((item) => (
                    <Stack key={item.title} direction="row" spacing={1.75} alignItems="flex-start">
                      <Box
                        sx={{
                          width: 38,
                          height: 38,
                          borderRadius: 2.5,
                          bgcolor: tokens.surface,
                          border: `1px solid ${tokens.border}`,
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {item.icon}
                      </Box>
                      <Box>
                        <Typography variant="subtitle2" fontWeight={700} color="text.primary">
                          {item.title}
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                          {item.desc}
                        </Typography>
                      </Box>
                    </Stack>
                  ))}
                </Stack>
              </Paper>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Featured Events */}
      <Container maxWidth="lg" sx={{ py: { xs: 6, md: 8 } }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
          spacing={2}
          sx={{ mb: 4 }}
        >
          <Box>
            <Typography variant="h3" sx={{ fontSize: { xs: '1.75rem', md: '2.1rem' } }}>
              Featured Upcoming Meetups
            </Typography>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.75 }}>
              Hand-picked workshops, summits, and architecture nights open for registration.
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
                  <Skeleton variant="rounded" height={330} sx={{ borderRadius: 4 }} />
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
