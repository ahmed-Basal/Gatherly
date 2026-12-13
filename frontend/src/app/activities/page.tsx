'use client';

import React, { Suspense, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Button,
  Chip,
  Container,
  Divider,
  FormControl,
  Grid,
  InputAdornment,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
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
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded';
import BookmarkBorderRoundedIcon from '@mui/icons-material/BookmarkBorderRounded';
import { apiClient, ApiEnvelope } from '@/core/api/apiClient';
import { ActivityItem, PaginatedResult } from '@/core/api/types';
import { useSession } from '@/core/auth/useSession';
import { useBookmarks } from '@/core/store/bookmarksStore';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { EventCard } from '@/ui/EventCard';

const EventMap = dynamic(() => import('@/ui/EventMap'), { ssr: false });

const CATEGORIES = ['all', 'Backend', 'Frontend', 'DevOps', 'AI & ML', 'Data', 'Security', 'Career'];
const CITIES = ['all', 'London', 'Berlin', 'San Francisco', 'Amsterdam', 'Tokyo', 'Austin', 'Cairo', 'Toronto'];

function ActivitiesCatalogInner() {
  const params = useSearchParams();
  const { user } = useSession();
  const { savedIds } = useBookmarks();
  const { tokens } = useThemeMode();

  const [search, setSearch] = useState(params.get('search') || '');
  const [category, setCategory] = useState(params.get('category') || 'all');
  const [city, setCity] = useState(params.get('city') || 'all');
  const [pricing, setPricing] = useState<'all' | 'free' | 'paid'>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [filter, setFilter] = useState<'all' | 'isGoing' | 'isHost'>('all');
  const [startDate, setStartDate] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [page, setPage] = useState(1);

  const queryKey = ['activities', { search, category, city, pricing, filter, startDate, page }];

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
          ...(startDate ? { startDate: new Date(startDate).toISOString() } : {}),
          page,
          pageSize: 8,
        },
      });
      return res.data.data;
    },
  });

  const items = useMemo(() => {
    const raw = data?.items ?? [];
    return savedOnly ? raw.filter((a) => savedIds.includes(a.id)) : raw;
  }, [data?.items, savedOnly, savedIds]);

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
    setSavedOnly(false);
    setFilter('all');
    setStartDate('');
    setPage(1);
  };

  return (
    <Container maxWidth="lg" sx={{ py: 4.5 }}>
      {/* Top Search & View Toggle Bar */}
      <Paper sx={{ p: 2, mb: 2.5, borderRadius: 3 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems="center">
          <TextField
            fullWidth
            placeholder="Search meetups by title, city, venue, or track..."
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

          <ToggleButtonGroup
            value={viewMode}
            exclusive
            size="small"
            onChange={(_, val) => val && setViewMode(val)}
            sx={{ bgcolor: tokens.surfaceSubtle, flexShrink: 0 }}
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
      </Paper>

      {/* Pricing & Saved Quick Filter Pills */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1.5}
        sx={{ mb: 3 }}
      >
        <Stack direction="row" spacing={1} flexWrap="wrap">
          {[
            { label: 'All Prices', active: !savedOnly && pricing === 'all', onClick: () => { setSavedOnly(false); setPricing('all'); setPage(1); } },
            { label: 'Free Events', active: !savedOnly && pricing === 'free', onClick: () => { setSavedOnly(false); setPricing('free'); setPage(1); } },
            { label: 'Paid Tickets', active: !savedOnly && pricing === 'paid', onClick: () => { setSavedOnly(false); setPricing('paid'); setPage(1); } },
          ].map((pill) => (
            <Chip
              key={pill.label}
              label={pill.label}
              clickable
              onClick={pill.onClick}
              sx={{
                fontWeight: 700,
                bgcolor: pill.active ? tokens.primary : tokens.surface,
                color: pill.active ? '#FFFFFF' : tokens.textSecondary,
                border: `1px solid ${pill.active ? tokens.primary : tokens.border}`,
              }}
            />
          ))}
          <Chip
            icon={<BookmarkBorderRoundedIcon fontSize="small" />}
            label={`Saved (${savedIds.length})`}
            clickable
            onClick={() => setSavedOnly((prev) => !prev)}
            sx={{
              fontWeight: 700,
              bgcolor: savedOnly ? tokens.primarySoft : tokens.surface,
              color: savedOnly ? tokens.primaryDeep : tokens.textSecondary,
              border: `1px solid ${savedOnly ? tokens.primary : tokens.border}`,
            }}
          />
        </Stack>

        <Typography variant="body2" color="text.secondary" fontWeight={600} className="tabular-nums">
          {items.length} meetups found
        </Typography>
      </Stack>

      <Grid container spacing={3.5} alignItems="flex-start">
        {/* Main Cards / Map Column */}
        <Grid size={{ xs: 12, lg: 8.5 }}>
          {viewMode === 'map' ? (
            <Paper sx={{ p: 1.5, borderRadius: 3.5 }}>
              <EventMap points={mapPoints} height={540} />
            </Paper>
          ) : isLoading ? (
            <Grid container spacing={3}>
              {Array.from({ length: 4 }).map((_, i) => (
                <Grid key={i} size={{ xs: 12, sm: 6 }}>
                  <Skeleton variant="rounded" height={370} sx={{ borderRadius: 4 }} />
                </Grid>
              ))}
            </Grid>
          ) : items.length === 0 ? (
            <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 3.5 }}>
              <Typography variant="h6" sx={{ mb: 1 }}>
                No events match those filters
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                Broaden your city, track, or pricing selection to explore more upcoming sessions.
              </Typography>
              <Button variant="contained" onClick={resetFilters}>
                Clear All Filters
              </Button>
            </Paper>
          ) : (
            <>
              <Grid container spacing={3}>
                {items.map((activity) => (
                  <Grid key={activity.id} size={{ xs: 12, sm: 6 }}>
                    <EventCard activity={activity} />
                  </Grid>
                ))}
              </Grid>

              {(data?.totalPages ?? 1) > 1 && !savedOnly && (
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
        </Grid>

        {/* Right Sidebar Filters */}
        <Grid size={{ xs: 12, lg: 3.5 }}>
          <Paper sx={{ p: 2.5, borderRadius: 3.5, position: { lg: 'sticky' }, top: 88 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
              <FilterListRoundedIcon sx={{ color: tokens.primary, fontSize: 20 }} />
              <Typography variant="h6" sx={{ fontSize: '1.05rem' }}>
                Filters
              </Typography>
            </Stack>

            <List disablePadding sx={{ mb: 2 }}>
              {[
                { key: 'all', label: 'All events', disabled: false },
                { key: 'isGoing', label: "I'm going", disabled: !user },
                { key: 'isHost', label: "I'm hosting", disabled: !user },
              ].map((opt) => {
                const selected = filter === opt.key;
                return (
                  <ListItemButton
                    key={opt.key}
                    disabled={opt.disabled}
                    selected={selected}
                    onClick={() => {
                      setFilter(opt.key as 'all' | 'isGoing' | 'isHost');
                      setPage(1);
                    }}
                    sx={{
                      borderRadius: 2,
                      py: 0.85,
                      mb: 0.5,
                      '&.Mui-selected': {
                        bgcolor: tokens.primarySoft,
                        color: tokens.primaryDeep,
                        '&:hover': { bgcolor: tokens.primarySoft },
                      },
                    }}
                  >
                    <ListItemText
                      primary={opt.label}
                      primaryTypographyProps={{ fontWeight: selected ? 700 : 500, fontSize: '0.9rem' }}
                    />
                  </ListItemButton>
                );
              })}
            </List>

            <Divider sx={{ my: 2 }} />

            <Stack spacing={2}>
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

              <TextField
                label="From Date"
                type="date"
                fullWidth
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                InputLabelProps={{ shrink: true }}
              />

              <Button variant="outlined" fullWidth onClick={resetFilters}>
                Reset Filters
              </Button>
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}

export default function ActivitiesPage() {
  return (
    <Suspense fallback={<Container maxWidth="lg" sx={{ py: 5 }}><Skeleton height={420} /></Container>}>
      <ActivitiesCatalogInner />
    </Suspense>
  );
}
