'use client';

import React, { Suspense, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Button,
  Container,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  MenuItem,
  Pagination,
  Paper,
  Select,
  Skeleton,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import FilterAltOffOutlinedIcon from '@mui/icons-material/FilterAltOffOutlined';
import { apiClient, ApiEnvelope } from '@/core/api/apiClient';
import { ActivityItem, PaginatedResult } from '@/core/api/types';
import { useSession } from '@/core/auth/useSession';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { EventCard } from '@/ui/EventCard';

const EventMap = dynamic(() => import('@/ui/EventMap'), { ssr: false });

const CATEGORIES = ['all', 'Backend', 'Frontend', 'DevOps', 'AI & ML', 'Data', 'Security', 'Career'];
const CITIES = ['all', 'London', 'Berlin', 'San Francisco', 'Amsterdam', 'Tokyo', 'Austin', 'Cairo', 'Toronto'];

function ActivitiesCatalogInner() {
  const params = useSearchParams();
  const { user } = useSession();
  const { tokens } = useThemeMode();

  const [search, setSearch] = useState(params.get('search') || '');
  const [category, setCategory] = useState(params.get('category') || 'all');
  const [city, setCity] = useState(params.get('city') || 'all');
  const [pricing, setPricing] = useState<'all' | 'free' | 'paid'>('all');
  const [filter, setFilter] = useState<'all' | 'isGoing' | 'isHost'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [page, setPage] = useState(1);

  const queryKey = ['activities', { search, category, city, pricing, filter, page }];

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<PaginatedResult<ActivityItem>>>('/activities', {
        params: {
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(category !== 'all' ? { category } : {}),
          ...(city !== 'all' ? { city } : {}),
          ...(pricing !== 'all' ? { pricing } : {}),
          ...(filter !== 'all' ? { filter } : {}),
          page,
          pageSize: 9,
        },
      });
      return res.data.data;
    },
  });

  const items = useMemo(() => data?.items ?? [], [data?.items]);
  const mapPoints = useMemo(
    () =>
      items.map((a) => ({
        id: a.id,
        title: a.title,
        city: a.city,
        venue: a.venue,
        latitude: a.latitude,
        longitude: a.longitude,
      })),
    [items],
  );

  const resetFilters = () => {
    setSearch('');
    setCategory('all');
    setCity('all');
    setPricing('all');
    setFilter('all');
    setPage(1);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        sx={{ mb: 3.5 }}
      >
        <Box>
          <Typography variant="h3" sx={{ fontSize: { xs: '1.8rem', md: '2.2rem' } }}>
            Discover Developer Events
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Filter by track, city, or ticket pricing — or switch to the global map view.
          </Typography>
        </Box>

        <ToggleButtonGroup
          value={viewMode}
          exclusive
          size="small"
          onChange={(_, val) => val && setViewMode(val)}
          sx={{ bgcolor: tokens.surface }}
        >
          <ToggleButton value="grid" sx={{ px: 2, gap: 0.75 }}>
            <GridViewRoundedIcon fontSize="small" />
            Grid
          </ToggleButton>
          <ToggleButton value="map" sx={{ px: 2, gap: 0.75 }}>
            <MapOutlinedIcon fontSize="small" />
            Map
          </ToggleButton>
        </ToggleButtonGroup>
      </Stack>

      <Paper sx={{ p: 2.5, mb: 4, borderRadius: 3.5 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              placeholder="Search title, venue, or city..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchRoundedIcon fontSize="small" sx={{ color: tokens.textMuted }} />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Track</InputLabel>
              <Select
                label="Track"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
              >
                {CATEGORIES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c === 'all' ? 'All Tracks' : c}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>City</InputLabel>
              <Select
                label="City"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPage(1);
                }}
              >
                {CITIES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c === 'all' ? 'All Cities' : c}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 6, sm: 4, md: 2 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Pricing</InputLabel>
              <Select
                label="Pricing"
                value={pricing}
                onChange={(e) => {
                  setPricing(e.target.value as 'all' | 'free' | 'paid');
                  setPage(1);
                }}
              >
                <MenuItem value="all">Any Price</MenuItem>
                <MenuItem value="free">Free Only</MenuItem>
                <MenuItem value="paid">Paid Tickets</MenuItem>
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 6, md: 2 }}>
            {user ? (
              <FormControl fullWidth size="small">
                <InputLabel>My View</InputLabel>
                <Select
                  label="My View"
                  value={filter}
                  onChange={(e) => {
                    setFilter(e.target.value as 'all' | 'isGoing' | 'isHost');
                    setPage(1);
                  }}
                >
                  <MenuItem value="all">All Events</MenuItem>
                  <MenuItem value="isGoing">I&apos;m Attending</MenuItem>
                  <MenuItem value="isHost">I&apos;m Hosting</MenuItem>
                </Select>
              </FormControl>
            ) : (
              <Button
                fullWidth
                variant="outlined"
                startIcon={<FilterAltOffOutlinedIcon />}
                onClick={resetFilters}
              >
                Reset
              </Button>
            )}
          </Grid>
        </Grid>
      </Paper>

      {viewMode === 'map' ? (
        <Paper sx={{ p: 1.5, borderRadius: 4 }}>
          <EventMap points={mapPoints} height={520} />
        </Paper>
      ) : isLoading ? (
        <Grid container spacing={3}>
          {Array.from({ length: 6 }).map((_, i) => (
            <Grid key={i} size={{ xs: 12, sm: 6, md: 4 }}>
              <Skeleton variant="rounded" height={330} sx={{ borderRadius: 4 }} />
            </Grid>
          ))}
        </Grid>
      ) : items.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            No events match those filters
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            Try broadening your city, track, or pricing selection to see more upcoming sessions.
          </Typography>
          <Button variant="contained" onClick={resetFilters}>
            Clear All Filters
          </Button>
        </Paper>
      ) : (
        <>
          <Grid container spacing={3}>
            {items.map((activity) => (
              <Grid key={activity.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <EventCard activity={activity} />
              </Grid>
            ))}
          </Grid>

          {(data?.totalPages ?? 1) > 1 && (
            <Stack alignItems="center" sx={{ mt: 5 }}>
              <Pagination
                count={data?.totalPages ?? 1}
                page={page}
                onChange={(_, p) => setPage(p)}
                color="primary"
              />
            </Stack>
          )}
        </>
      )}
    </Container>
  );
}

export default function ActivitiesPage() {
  return (
    <Suspense fallback={<Container maxWidth="lg" sx={{ py: 5 }}><Skeleton height={400} /></Container>}>
      <ActivitiesCatalogInner />
    </Suspense>
  );
}
