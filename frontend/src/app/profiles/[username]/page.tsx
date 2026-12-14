'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Chip,
  Container,
  Grid,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import { format } from 'date-fns';
import { apiClient, ApiEnvelope, extractApiError, resolveMediaUrl } from '@/core/api/apiClient';
import { ProfileDetails } from '@/core/api/types';
import { useSession } from '@/core/auth/useSession';
import { useToast } from '@/core/providers/Providers';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { UserAvatar } from '@/ui/UserAvatar';

export default function ProfilePage() {
  const { username } = useParams<{ username: string }>();
  const { user } = useSession();
  const { tokens } = useThemeMode();
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [section, setSection] = useState<'about' | 'photos' | 'events' | 'followers' | 'following'>('about');
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', username],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<ProfileDetails>>(`/profiles/${username}`);
      return res.data.data;
    },
  });

  const { data: userEvents } = useQuery({
    queryKey: ['profile-activities', username],
    enabled: Boolean(profile) && section === 'events',
    queryFn: async () => {
      const res = await apiClient.get<
        ApiEnvelope<
          { id: string; title: string; date: string; city: string; category: string; isHost: boolean }[]
        >
      >(`/profiles/${username}/activities`, { params: { filter: 'future' } });
      return res.data.data;
    },
  });

  const { data: followList } = useQuery({
    queryKey: ['profile-follow-list', username, section],
    enabled: Boolean(profile) && (section === 'followers' || section === 'following'),
    queryFn: async () => {
      const res = await apiClient.get<
        ApiEnvelope<{ id: string; username: string; displayName: string; imageUrl?: string | null }[]>
      >(`/profiles/${username}/follow-list`, { params: { predicate: section } });
      return res.data.data;
    },
  });

  const followMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post(`/profiles/${username}/follow`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['profile', username] });
      toast.show(profile?.isFollowing ? 'Unfollowed user' : 'Now following user');
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const editMutation = useMutation({
    mutationFn: async () => {
      await apiClient.put('/profiles', { displayName, bio });
    },
    onSuccess: async () => {
      setEditing(false);
      await queryClient.invalidateQueries({ queryKey: ['profile', username] });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });
      toast.show('Profile updated');
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append('file', file);
    try {
      await apiClient.post('/profiles/add-photo', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await queryClient.invalidateQueries({ queryKey: ['profile', username] });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'session'] });
      toast.show('Profile photo uploaded');
    } catch (err) {
      toast.show(extractApiError(err), 'error');
    }
  };

  if (isLoading || !profile) {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Skeleton variant="rounded" height={200} sx={{ borderRadius: 4 }} />
      </Container>
    );
  }

  const isMe = user?.username === profile.username;

  return (
    <Container maxWidth="lg" sx={{ py: 4.5 }}>
      {/* Glowing Profile Header Card (EventHub Style) */}
      <Paper sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, mb: 3.5 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={3}
          alignItems={{ xs: 'flex-start', md: 'center' }}
          justifyContent="space-between"
        >
          <Stack direction="row" spacing={3} alignItems="center">
            <Box
              sx={{
                p: 0.45,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #0EA5E9 0%, #14B8A6 100%)',
                boxShadow: '0 0 28px rgba(14, 165, 233, 0.45)',
              }}
            >
              <UserAvatar displayName={profile.displayName} imageUrl={profile.imageUrl} size={92} />
            </Box>
            <Box>
              <Typography variant="h3" sx={{ fontSize: { xs: '1.75rem', md: '2.15rem' } }}>
                {profile.displayName}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                @{profile.username}
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={5} alignItems="center">
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="h4" className="tabular-nums" sx={{ fontWeight: 800, color: tokens.primary }}>
                {profile.followersCount}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Followers
              </Typography>
            </Box>
            <Box sx={{ textAlign: 'center' }}>
              <Typography variant="h4" className="tabular-nums" sx={{ fontWeight: 800, color: tokens.teal }}>
                {profile.followingCount}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Following
              </Typography>
            </Box>
            {!isMe && user && (
              <Button
                variant={profile.isFollowing ? 'outlined' : 'contained'}
                disabled={followMutation.isPending}
                onClick={() => followMutation.mutate()}
              >
                {profile.isFollowing ? 'Following' : 'Follow'}
              </Button>
            )}
          </Stack>
        </Stack>
      </Paper>

      {/* Vertical Sidebar Tabs + Content Pane */}
      <Paper sx={{ borderRadius: 4, overflow: 'hidden', minHeight: 340 }}>
        <Grid container>
          <Grid
            size={{ xs: 12, md: 3 }}
            sx={{ borderRight: { md: `1px solid ${tokens.border}` }, borderBottom: { xs: `1px solid ${tokens.border}`, md: 'none' }, p: 2 }}
          >
            <List disablePadding>
              {[
                { key: 'about', label: 'About' },
                { key: 'photos', label: 'Photos' },
                { key: 'events', label: 'Events' },
                { key: 'followers', label: `Followers (${profile.followersCount})` },
                { key: 'following', label: `Following (${profile.followingCount})` },
              ].map((item) => {
                const active = section === item.key;
                return (
                  <ListItemButton
                    key={item.key}
                    selected={active}
                    onClick={() => setSection(item.key as typeof section)}
                    sx={{
                      borderRadius: 2,
                      mb: 0.5,
                      '&.Mui-selected': {
                        bgcolor: tokens.primarySoft,
                        color: tokens.primaryDeep,
                        borderRight: { md: `2px solid ${tokens.primary}` },
                      },
                    }}
                  >
                    <ListItemText
                      primary={item.label}
                      primaryTypographyProps={{ fontWeight: active ? 700 : 500, fontSize: '0.92rem' }}
                    />
                  </ListItemButton>
                );
              })}
            </List>
          </Grid>

          <Grid size={{ xs: 12, md: 9 }} sx={{ p: { xs: 3, md: 4 } }}>
            {section === 'about' && (
              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
                  <Typography variant="h5">About {profile.displayName}</Typography>
                  {isMe && (
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => {
                        setDisplayName(profile.displayName);
                        setBio(profile.bio || '');
                        setEditing((v) => !v);
                      }}
                    >
                      {editing ? 'Cancel' : 'Edit Profile'}
                    </Button>
                  )}
                </Stack>

                {editing ? (
                  <Box
                    component="form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      editMutation.mutate();
                    }}
                  >
                    <Stack spacing={2}>
                      <TextField
                        label="Display Name"
                        required
                        fullWidth
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                      />
                      <TextField
                        label="Bio"
                        multiline
                        minRows={3}
                        fullWidth
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                      />
                      <Box>
                        <Button type="submit" variant="contained" disabled={editMutation.isPending}>
                          Save Changes
                        </Button>
                      </Box>
                    </Stack>
                  </Box>
                ) : (
                  <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.75 }}>
                    {profile.bio || 'No bio added yet.'}
                  </Typography>
                )}
              </Box>
            )}

            {section === 'photos' && (
              <Box>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
                  <Typography variant="h5">Photos</Typography>
                  {isMe && (
                    <>
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        hidden
                        onChange={handlePhotoUpload}
                      />
                      <Button
                        size="small"
                        variant="contained"
                        startIcon={<CloudUploadOutlinedIcon />}
                        onClick={() => fileRef.current?.click()}
                      >
                        Upload Photo
                      </Button>
                    </>
                  )}
                </Stack>
                <Grid container spacing={2}>
                  {profile.photos.length === 0 ? (
                    <Typography variant="body2" color="text.secondary" sx={{ p: 1 }}>
                      Using default profile avatar. Upload a custom JPG/PNG/WebP photo above.
                    </Typography>
                  ) : (
                    profile.photos.map((photo) => (
                      <Grid key={photo.id} size={{ xs: 6, sm: 4 }}>
                        <Box
                          component="img"
                          src={resolveMediaUrl(photo.url)}
                          alt="Profile photo"
                          sx={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 3 }}
                        />
                      </Grid>
                    ))
                  )}
                </Grid>
              </Box>
            )}

            {section === 'events' && (
              <Grid container spacing={2}>
                {(userEvents ?? []).map((ev) => (
                  <Grid key={ev.id} size={{ xs: 12, sm: 6 }}>
                    <Paper
                      component={Link}
                      href={`/activities/${ev.id}`}
                      sx={{
                        p: 2.25,
                        display: 'block',
                        textDecoration: 'none',
                        color: 'inherit',
                        borderRadius: 3,
                        '&:hover': { borderColor: tokens.primary },
                      }}
                    >
                      <Chip
                        label={ev.category}
                        size="small"
                        sx={{ mb: 1, bgcolor: tokens.primarySoft, color: tokens.primaryDeep }}
                      />
                      <Typography variant="subtitle1" fontWeight={700}>
                        {ev.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                        {format(new Date(ev.date), 'MMM d, yyyy')} · {ev.city}
                      </Typography>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            )}

            {(section === 'followers' || section === 'following') && (
              <Grid container spacing={2}>
                {(followList ?? []).map((person) => (
                  <Grid key={person.id} size={{ xs: 12, sm: 6 }}>
                    <Paper
                      component={Link}
                      href={`/profiles/${person.username}`}
                      sx={{
                        p: 2,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        textDecoration: 'none',
                        color: 'inherit',
                        borderRadius: 3,
                        '&:hover': { borderColor: tokens.primary },
                      }}
                    >
                      <UserAvatar
                        displayName={person.displayName}
                        imageUrl={resolveMediaUrl(person.imageUrl)}
                        size={42}
                      />
                      <Box>
                        <Typography variant="subtitle2" fontWeight={700}>
                          {person.displayName}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          @{person.username}
                        </Typography>
                      </Box>
                    </Paper>
                  </Grid>
                ))}
              </Grid>
            )}
          </Grid>
        </Grid>
      </Paper>
    </Container>
  );
}
