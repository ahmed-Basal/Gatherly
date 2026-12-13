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
  Paper,
  Skeleton,
  Stack,
  Tab,
  Tabs,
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

  const [tab, setTab] = useState(0);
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
    queryKey: ['profile-activities', username, tab],
    enabled: Boolean(profile) && tab <= 2,
    queryFn: async () => {
      const filter = tab === 0 ? 'future' : tab === 1 ? 'hosting' : 'past';
      const res = await apiClient.get<
        ApiEnvelope<
          { id: string; title: string; date: string; city: string; category: string; isHost: boolean }[]
        >
      >(`/profiles/${username}/activities`, { params: { filter } });
      return res.data.data;
    },
  });

  const { data: followList } = useQuery({
    queryKey: ['profile-follow-list', username, tab],
    enabled: Boolean(profile) && tab >= 3,
    queryFn: async () => {
      const predicate = tab === 3 ? 'followers' : 'following';
      const res = await apiClient.get<
        ApiEnvelope<{ id: string; username: string; displayName: string; imageUrl?: string | null }[]>
      >(`/profiles/${username}/follow-list`, { params: { predicate } });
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
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Paper sx={{ p: { xs: 3, md: 4 }, borderRadius: 4, mb: 4 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={3}
          alignItems={{ xs: 'flex-start', md: 'center' }}
          justifyContent="space-between"
        >
          <Stack direction="row" spacing={2.5} alignItems="center">
            <UserAvatar displayName={profile.displayName} imageUrl={profile.imageUrl} size={84} />
            <Box>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="h4">{profile.displayName}</Typography>
                {profile.roles.map((r) => (
                  <Chip
                    key={r}
                    label={r}
                    size="small"
                    sx={{ bgcolor: tokens.primarySoft, color: tokens.primaryDeep }}
                  />
                ))}
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                @{profile.username}
              </Typography>
              {profile.bio && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 560 }}>
                  {profile.bio}
                </Typography>
              )}
              <Stack direction="row" spacing={3} sx={{ mt: 1.5 }} className="tabular-nums">
                <Typography variant="body2">
                  <strong>{profile.followersCount}</strong> Followers
                </Typography>
                <Typography variant="body2">
                  <strong>{profile.followingCount}</strong> Following
                </Typography>
                <Typography variant="body2">
                  <strong>{profile.hostedCount}</strong> Hosted
                </Typography>
              </Stack>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.25}>
            {isMe ? (
              <>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={handlePhotoUpload}
                />
                <Button
                  variant="outlined"
                  startIcon={<CloudUploadOutlinedIcon />}
                  onClick={() => fileRef.current?.click()}
                >
                  Upload Avatar
                </Button>
                <Button
                  variant="contained"
                  onClick={() => {
                    setDisplayName(profile.displayName);
                    setBio(profile.bio || '');
                    setEditing(!editing);
                  }}
                >
                  {editing ? 'Close Editor' : 'Edit Profile'}
                </Button>
              </>
            ) : (
              user && (
                <Button
                  variant={profile.isFollowing ? 'outlined' : 'contained'}
                  disabled={followMutation.isPending}
                  onClick={() => followMutation.mutate()}
                >
                  {profile.isFollowing ? 'Following' : 'Follow'}
                </Button>
              )
            )}
          </Stack>
        </Stack>

        {editing && (
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              editMutation.mutate();
            }}
            sx={{ mt: 3, pt: 3, borderTop: `1px solid ${tokens.border}` }}
          >
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 5 }}>
                <TextField
                  label="Display Name"
                  fullWidth
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 7 }}>
                <TextField
                  label="Bio"
                  fullWidth
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </Grid>
            </Grid>
            <Button type="submit" variant="contained" sx={{ mt: 2 }} disabled={editMutation.isPending}>
              Save Profile
            </Button>
          </Box>
        )}
      </Paper>

      <Paper sx={{ borderRadius: 4, overflow: 'hidden' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2, borderBottom: `1px solid ${tokens.border}` }}>
          <Tab label="Upcoming Events" />
          <Tab label="Hosting" />
          <Tab label="Past Events" />
          <Tab label={`Followers (${profile.followersCount})`} />
          <Tab label={`Following (${profile.followingCount})`} />
        </Tabs>

        <Box sx={{ p: 3 }}>
          {tab <= 2 ? (
            <Grid container spacing={2}>
              {(userEvents ?? []).length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
                  No events in this tab yet.
                </Typography>
              ) : (
                (userEvents ?? []).map((ev) => (
                  <Grid key={ev.id} size={{ xs: 12, sm: 6, md: 4 }}>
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
                      <Chip label={ev.category} size="small" sx={{ mb: 1, bgcolor: tokens.primarySoft, color: tokens.primaryDeep }} />
                      <Typography variant="subtitle1" fontWeight={700}>
                        {ev.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                        {format(new Date(ev.date), 'MMM d, yyyy')} · {ev.city}
                      </Typography>
                    </Paper>
                  </Grid>
                ))
              )}
            </Grid>
          ) : (
            <Grid container spacing={2}>
              {(followList ?? []).map((person) => (
                <Grid key={person.id} size={{ xs: 12, sm: 6, md: 4 }}>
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
        </Box>
      </Paper>
    </Container>
  );
}
