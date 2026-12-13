'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { apiClient, ApiEnvelope, extractApiError } from '@/core/api/apiClient';
import { ActivityItem } from '@/core/api/types';
import { useToast } from '@/core/providers/Providers';
import { useThemeMode } from '@/theme/ThemeModeProvider';

const CATEGORIES = ['Backend', 'Frontend', 'DevOps', 'AI & ML', 'Data', 'Security', 'Career'];

const GLOBAL_HUB_PRESETS = [
  { city: 'London', venue: 'Shoreditch Exchange, 35 Kingsland Rd', lat: 51.5273, lng: -0.0777 },
  { city: 'Berlin', venue: 'Factory Berlin, Rheinsberger Str. 76', lat: 52.5364, lng: 13.3944 },
  { city: 'San Francisco', venue: 'Mission Bay Conference Center', lat: 37.7678, lng: -122.3935 },
  { city: 'Amsterdam', venue: 'TQ Tech Hub, Singel 542', lat: 52.3667, lng: 4.8945 },
  { city: 'Tokyo', venue: 'Shibuya Cast Space, 1-23-21 Shibuya', lat: 35.6621, lng: 139.7024 },
  { city: 'Austin', venue: 'Capital Factory, 701 Brazos St', lat: 30.2689, lng: -97.7406 },
  { city: 'Cairo', venue: 'GrEEK Campus, Downtown Cairo', lat: 30.0444, lng: 31.2357 },
  { city: 'Toronto', venue: 'MaRS Discovery District, 101 College St', lat: 43.6596, lng: -79.3888 },
];

export function ActivityForm({ existing }: { existing?: ActivityItem }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { tokens } = useThemeMode();

  const defaultDate = existing
    ? new Date(existing.date).toISOString().slice(0, 16)
    : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16);

  const [title, setTitle] = useState(existing?.title || '');
  const [description, setDescription] = useState(existing?.description || '');
  const [category, setCategory] = useState(existing?.category || 'Backend');
  const [date, setDate] = useState(defaultDate);
  const [city, setCity] = useState(existing?.city || 'London');
  const [venue, setVenue] = useState(existing?.venue || 'Shoreditch Exchange, 35 Kingsland Rd');
  const [latitude, setLatitude] = useState(existing?.latitude ?? 51.5273);
  const [longitude, setLongitude] = useState(existing?.longitude ?? -0.0777);
  const [maxCapacity, setMaxCapacity] = useState(existing?.maxCapacity ?? 60);
  const [priceUsd, setPriceUsd] = useState(existing ? (existing.priceCents / 100).toString() : '0');

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        title,
        description,
        category,
        date: new Date(date).toISOString(),
        city,
        venue,
        latitude: Number(latitude),
        longitude: Number(longitude),
        maxCapacity: Number(maxCapacity),
        priceCents: Math.round(Number(priceUsd || 0) * 100),
        currency: 'USD',
      };
      if (existing) {
        const res = await apiClient.put<ApiEnvelope<ActivityItem>>(`/activities/${existing.id}`, payload);
        return res.data.data;
      }
      const res = await apiClient.post<ApiEnvelope<ActivityItem>>('/activities', payload);
      return res.data.data;
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: ['activities'] });
      await queryClient.invalidateQueries({ queryKey: ['home'] });
      toast.show(existing ? 'Event updated successfully' : 'Event published!');
      router.push(`/activities/${saved.id}`);
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  return (
    <Paper sx={{ p: { xs: 3, md: 4.5 }, borderRadius: 4 }}>
      <Typography variant="h4" sx={{ mb: 0.75 }}>
        {existing ? 'Edit Event Details' : 'Host a New Developer Event'}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Configure capacity, ticket pricing, and venue coordinates. Capacity changes are protected by PostgreSQL advisory locks.
      </Typography>

      <Box sx={{ mb: 3 }}>
        <Typography variant="caption" color="text.secondary" fontWeight={700} display="block" sx={{ mb: 1 }}>
          Quick Global Venue Presets
        </Typography>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          {GLOBAL_HUB_PRESETS.map((preset) => (
            <Chip
              key={preset.city}
              label={preset.city}
              size="small"
              clickable
              onClick={() => {
                setCity(preset.city);
                setVenue(preset.venue);
                setLatitude(preset.lat);
                setLongitude(preset.lng);
              }}
              sx={{
                bgcolor: city === preset.city ? tokens.primarySoft : tokens.surfaceSubtle,
                color: city === preset.city ? tokens.primaryDeep : tokens.textSecondary,
                border: `1px solid ${city === preset.city ? tokens.primary : tokens.border}`,
              }}
            />
          ))}
        </Stack>
      </Box>

      <Box
        component="form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <Grid container spacing={2.5}>
          <Grid size={{ xs: 12 }}>
            <TextField
              label="Event Title"
              required
              fullWidth
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </Grid>

          <Grid size={{ xs: 12 }}>
            <TextField
              label="Description"
              required
              fullWidth
              multiline
              minRows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <FormControl fullWidth size="small">
              <InputLabel>Track / Category</InputLabel>
              <Select label="Track / Category" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Date & Time"
              type="datetime-local"
              required
              fullWidth
              value={date}
              onChange={(e) => setDate(e.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="City"
              required
              fullWidth
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </Grid>

          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label="Venue Address"
              required
              fullWidth
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField
              label="Latitude"
              type="number"
              inputProps={{ step: 'any' }}
              required
              fullWidth
              value={latitude}
              onChange={(e) => setLatitude(Number(e.target.value))}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField
              label="Longitude"
              type="number"
              inputProps={{ step: 'any' }}
              required
              fullWidth
              value={longitude}
              onChange={(e) => setLongitude(Number(e.target.value))}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField
              label="Max Capacity"
              type="number"
              inputProps={{ min: 1, max: 50000 }}
              required
              fullWidth
              value={maxCapacity}
              onChange={(e) => setMaxCapacity(Number(e.target.value))}
            />
          </Grid>

          <Grid size={{ xs: 6, sm: 3 }}>
            <TextField
              label="Ticket Price (USD)"
              type="number"
              inputProps={{ min: 0, step: '0.50' }}
              required
              fullWidth
              value={priceUsd}
              onChange={(e) => setPriceUsd(e.target.value)}
              helperText="0 = Free RSVP"
            />
          </Grid>
        </Grid>

        <Stack direction="row" spacing={1.5} justifyContent="flex-end" sx={{ mt: 4 }}>
          <Button variant="outlined" onClick={() => router.back()}>
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving...' : existing ? 'Save Changes' : 'Publish Event'}
          </Button>
        </Stack>
      </Box>
    </Paper>
  );
}
