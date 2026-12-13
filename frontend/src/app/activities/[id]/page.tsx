'use client';

import React, { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Grid,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import { format, formatDistanceToNow } from 'date-fns';
import { io, Socket } from 'socket.io-client';
import { apiClient, ApiEnvelope, extractApiError, getEventTags, resolveEventCoverUrl } from '@/core/api/apiClient';
import { ActivityItem, CommentItem } from '@/core/api/types';
import { useSession } from '@/core/auth/useSession';
import { useToast } from '@/core/providers/Providers';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { UserAvatar } from '@/ui/UserAvatar';
import { formatPrice } from '@/ui/EventCard';

const EventMap = dynamic(() => import('@/ui/EventMap'), { ssr: false });

export default function ActivityDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, hasRole } = useSession();
  const toast = useToast();
  const { tokens } = useThemeMode();

  const [commentBody, setCommentBody] = useState('');
  const [liveComments, setLiveComments] = useState<CommentItem[]>([]);
  const socketRef = useRef<Socket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: activity, isLoading } = useQuery({
    queryKey: ['activity', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<ActivityItem>>(`/activities/${id}`);
      return res.data.data;
    },
  });

  // Load initial Q&A comments
  const { data: initialComments } = useQuery({
    queryKey: ['comments', activity?.id],
    enabled: Boolean(activity?.id),
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<CommentItem[]>>(
        `/activities/${activity!.id}/comments`,
      );
      return res.data.data;
    },
  });

  useEffect(() => {
    if (initialComments) setLiveComments(initialComments);
  }, [initialComments]);

  // Connect to Socket.IO /comments using a 30s single-use opaque ticket (zero JWT in URL)
  useEffect(() => {
    if (!activity?.id) return;
    let active = true;

    const connectSocket = async () => {
      let ticket: string | undefined;
      if (user) {
        try {
          const res = await apiClient.post<ApiEnvelope<{ ticket: string }>>('/comments/ticket');
          ticket = res.data.data?.ticket;
        } catch {
          // Guest or offline fallback
        }
      }
      if (!active) return;

      const wsBase = (process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000').replace(/\/$/, '');
      const socket = io(`${wsBase}/comments`, {
        transports: ['websocket', 'polling'],
        auth: ticket ? { ticket } : undefined,
        query: { activityId: activity.id },
      });

      socket.on('LoadComments', (history: CommentItem[]) => {
        if (Array.isArray(history)) setLiveComments(history);
      });

      socket.on('ReceiveComment', (incoming: CommentItem) => {
        setLiveComments((prev) =>
          prev.some((c) => c.id === incoming.id) ? prev : [incoming, ...prev],
        );
      });

      socketRef.current = socket;
    };

    void connectSocket();
    return () => {
      active = false;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [activity?.id, user]);

  const attendMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<ApiEnvelope<{ status: string; waitlistPosition?: number }>>(
        `/activities/${activity!.id}/attend`,
      );
      return res.data.data;
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ['activity', id] });
      const messages: Record<string, string> = {
        joined: 'Seat confirmed! You are registered for this event.',
        left: 'You left this event. Any next waitlisted member has been promoted.',
        waitlisted: `Added to FIFO waitlist at position #${data.waitlistPosition}.`,
        left_waitlist: 'Removed from the waitlist.',
        cancelled: 'Event marked as cancelled.',
        reactivated: 'Event reactivated!',
      };
      toast.show(messages[data.status] || 'Attendance updated');
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const idemKey = `web-${activity!.id}-${Date.now()}`;
      const res = await apiClient.post<
        ApiEnvelope<{ orderId: string; checkoutUrl: string; isSandbox: boolean }>
      >(`/payments/checkout/${activity!.id}`, {}, { headers: { 'Idempotency-Key': idemKey } });
      return res.data.data;
    },
    onSuccess: (session) => {
      if (session.checkoutUrl.startsWith('http://') || session.checkoutUrl.startsWith('https://')) {
        window.location.href = session.checkoutUrl;
      } else {
        router.push(session.checkoutUrl);
      }
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const postCommentMutation = useMutation({
    mutationFn: async (body: string) => {
      const res = await apiClient.post<ApiEnvelope<CommentItem>>(
        `/activities/${activity!.id}/comments`,
        { body },
      );
      return res.data.data;
    },
    onSuccess: (created) => {
      setCommentBody('');
      setLiveComments((prev) =>
        prev.some((c) => c.id === created.id) ? prev : [created, ...prev],
      );
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const handleCoverUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !activity) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await apiClient.post(`/activities/${activity.id}/cover`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await queryClient.invalidateQueries({ queryKey: ['activity', id] });
      toast.show('Event cover image updated');
    } catch (err) {
      toast.show(extractApiError(err), 'error');
    }
  };

  if (isLoading || !activity) {
    return (
      <Container maxWidth="lg" sx={{ py: 5 }}>
        <Skeleton variant="rounded" height={240} sx={{ borderRadius: 4, mb: 3 }} />
        <Skeleton variant="rounded" height={340} sx={{ borderRadius: 4 }} />
      </Container>
    );
  }

  const canManage = activity.isHost || hasRole('Admin');
  const occupancyPct = Math.min(100, Math.round((activity.attendeeCount / activity.maxCapacity) * 100));
  const coverUrl = resolveEventCoverUrl(activity.coverImageUrl, activity.category);
  const tags = getEventTags(activity.category);

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      {activity.isCancelled && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
          This event is currently cancelled. Attendees have been notified.
        </Alert>
      )}

      {/* Event Header Banner */}
      <Paper sx={{ overflow: 'hidden', borderRadius: 4, mb: 4 }}>
        <Box
          sx={{
            position: 'relative',
            minHeight: 270,
            p: { xs: 3, md: 5 },
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            background: `url(${coverUrl}) center/cover no-repeat`,
          }}
        >
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              background:
                'linear-gradient(180deg, rgba(6,24,18,0.28) 0%, rgba(6,24,18,0.58) 55%, rgba(6,24,18,0.88) 100%)',
            }}
          />

          <Box sx={{ position: 'relative', zIndex: 1 }}>
            <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 2 }}>
              <Chip label={activity.category} size="small" sx={{ bgcolor: '#FFFFFF', color: '#064E3B', fontWeight: 700 }} />
              <Chip
                className="tabular-nums"
                label={formatPrice(activity.priceCents, activity.currency)}
                size="small"
                sx={{ bgcolor: '#ECFDF5', color: '#047857', fontWeight: 700 }}
              />
              {tags.map((t) => (
                <Chip
                  key={t}
                  label={t}
                  size="small"
                  sx={{ bgcolor: 'rgba(255,255,255,0.16)', color: '#ECFDF5', backdropFilter: 'blur(4px)' }}
                />
              ))}
              {activity.isGoing && (
                <Chip label="Confirmed Seat" size="small" sx={{ bgcolor: '#10B981', color: '#042218' }} />
              )}
              {activity.isWaitlisted && (
                <Chip
                  label={`Waitlist #${activity.waitlistPosition}`}
                  size="small"
                  sx={{ bgcolor: '#FEF3C7', color: '#92400E' }}
                />
              )}
            </Stack>

            <Typography variant="h2" sx={{ color: '#FFFFFF', fontSize: { xs: '1.75rem', md: '2.45rem' } }}>
              {activity.title}
            </Typography>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2.5} sx={{ mt: 2, color: '#D1FAE5' }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <CalendarTodayOutlinedIcon fontSize="small" />
                <Typography variant="body2" fontWeight={600} className="tabular-nums">
                  {format(new Date(activity.date), 'EEEE, MMMM d, yyyy · h:mm a')}
                </Typography>
              </Stack>
              <Stack direction="row" spacing={1} alignItems="center">
                <LocationOnOutlinedIcon fontSize="small" />
                <Typography variant="body2" fontWeight={600}>
                  {activity.venue}, {activity.city}
                </Typography>
              </Stack>
            </Stack>
          </Box>
        </Box>

        {/* Action Strip */}
        <Box
          sx={{
            px: { xs: 3, md: 5 },
            py: 2.5,
            display: 'flex',
            flexWrap: 'wrap',
            gap: 2,
            alignItems: 'center',
            justifyContent: 'space-between',
            bgcolor: tokens.surface,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <UserAvatar displayName={activity.hostDisplayName} imageUrl={activity.hostImageUrl} size={40} />
            <Box>
              <Typography variant="caption" color="text.secondary" display="block">
                Hosted by
              </Typography>
              <Link
                href={`/profiles/${activity.hostUsername}`}
                style={{ color: tokens.textPrimary, fontWeight: 700, textDecoration: 'none' }}
              >
                {activity.hostDisplayName}
              </Link>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1.25} flexWrap="wrap">
            {canManage && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={handleCoverUpload}
                />
                <Button
                  variant="outlined"
                  startIcon={<CloudUploadOutlinedIcon />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload Cover
                </Button>
                <Button
                  component={Link}
                  href={`/manage/${activity.id}`}
                  variant="outlined"
                  startIcon={<EditOutlinedIcon />}
                >
                  Edit Event
                </Button>
              </>
            )}

            {!user ? (
              <Button component={Link} href={`/login?next=/activities/${activity.id}`} variant="contained">
                Sign In to Register
              </Button>
            ) : activity.isHost ? (
              <Button
                variant={activity.isCancelled ? 'contained' : 'outlined'}
                color={activity.isCancelled ? 'primary' : 'error'}
                disabled={attendMutation.isPending}
                onClick={() => attendMutation.mutate()}
              >
                {activity.isCancelled ? 'Reactivate Event' : 'Cancel Event'}
              </Button>
            ) : activity.isGoing ? (
              activity.priceCents > 0 ? (
                <Button
                  component={Link}
                  href="/tickets"
                  variant="contained"
                  startIcon={<ConfirmationNumberOutlinedIcon />}
                >
                  View Ticket Pass
                </Button>
              ) : (
                <Button
                  variant="outlined"
                  color="error"
                  disabled={attendMutation.isPending}
                  onClick={() => attendMutation.mutate()}
                >
                  Cancel RSVP
                </Button>
              )
            ) : activity.isWaitlisted ? (
              <Button
                variant="outlined"
                color="warning"
                disabled={attendMutation.isPending}
                onClick={() => attendMutation.mutate()}
              >
                Leave Waitlist (#{activity.waitlistPosition})
              </Button>
            ) : activity.isSoldOut ? (
              <Button
                variant="contained"
                color="warning"
                disabled={attendMutation.isPending || activity.isCancelled}
                onClick={() => attendMutation.mutate()}
              >
                Join FIFO Waitlist
              </Button>
            ) : activity.priceCents > 0 ? (
              <Button
                variant="contained"
                startIcon={<ConfirmationNumberOutlinedIcon />}
                disabled={checkoutMutation.isPending || activity.isCancelled}
                onClick={() => checkoutMutation.mutate()}
              >
                {checkoutMutation.isPending
                  ? 'Reserving Seat...'
                  : `Buy Ticket (${formatPrice(activity.priceCents, activity.currency)})`}
              </Button>
            ) : (
              <Button
                variant="contained"
                disabled={attendMutation.isPending || activity.isCancelled}
                onClick={() => attendMutation.mutate()}
              >
                Reserve Free Seat
              </Button>
            )}
          </Stack>
        </Box>
      </Paper>

      <Grid container spacing={3.5}>
        {/* Main Column */}
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper sx={{ p: 3.5, borderRadius: 4, mb: 3.5 }}>
            <Typography variant="h5" sx={{ mb: 1.5 }}>
              About this Event
            </Typography>
            <Typography
              variant="body1"
              color="text.secondary"
              sx={{ whiteSpace: 'pre-line', lineHeight: 1.75 }}
            >
              {activity.description}
            </Typography>
          </Paper>

          {/* Live Socket.IO Q&A Thread */}
          <Paper sx={{ p: 3.5, borderRadius: 4 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
              <Typography variant="h5">Live Q&amp;A Discussion</Typography>
              <Chip
                label="Real-Time Socket.IO"
                size="small"
                sx={{ bgcolor: tokens.primarySoft, color: tokens.primaryDeep }}
              />
            </Stack>

            {user ? (
              <Box
                component="form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!commentBody.trim()) return;
                  postCommentMutation.mutate(commentBody.trim());
                }}
                sx={{ mb: 3 }}
              >
                <Stack direction="row" spacing={1.5} alignItems="flex-start">
                  <TextField
                    fullWidth
                    multiline
                    minRows={2}
                    placeholder="Ask the speaker a question or share a tip with attendees..."
                    value={commentBody}
                    onChange={(e) => setCommentBody(e.target.value)}
                  />
                  <Button
                    type="submit"
                    variant="contained"
                    endIcon={<SendRoundedIcon />}
                    disabled={postCommentMutation.isPending || !commentBody.trim()}
                    sx={{ height: 42, px: 2.5 }}
                  >
                    Post
                  </Button>
                </Stack>
              </Box>
            ) : (
              <Alert severity="info" sx={{ mb: 3, borderRadius: 2.5 }}>
                <Link href={`/login?next=/activities/${activity.id}`} style={{ color: 'inherit', fontWeight: 700 }}>
                  Sign in
                </Link>{' '}
                to join the live Q&amp;A thread.
              </Alert>
            )}

            <Divider sx={{ mb: 2.5 }} />

            {liveComments.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No questions yet. Be the first to kick off the conversation!
              </Typography>
            ) : (
              <Stack spacing={2.5}>
                {liveComments.map((c) => (
                  <Stack key={c.id} direction="row" spacing={1.5} alignItems="flex-start">
                    <UserAvatar displayName={c.displayName} imageUrl={c.imageUrl} size={36} />
                    <Box sx={{ flex: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Link
                          href={`/profiles/${c.username}`}
                          style={{ color: tokens.textPrimary, fontWeight: 700, textDecoration: 'none', fontSize: '0.9rem' }}
                        >
                          {c.displayName}
                        </Link>
                        {c.roles.includes('Moderator') && (
                          <Chip label="Mod" size="small" sx={{ height: 20, fontSize: '0.7rem', bgcolor: tokens.primarySoft, color: tokens.primaryDeep }} />
                        )}
                        <Typography variant="caption" color="text.disabled">
                          {formatDistanceToNow(new Date(c.createdAt), { addSuffix: true })}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4, lineHeight: 1.6 }}>
                        {c.body}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            )}
          </Paper>
        </Grid>

        {/* Sidebar */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Paper sx={{ p: 3, borderRadius: 4, mb: 3 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              Seat Availability
            </Typography>
            <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
              <Typography variant="body2" fontWeight={700} className="tabular-nums">
                {activity.attendeeCount} / {activity.maxCapacity} seats filled
              </Typography>
              <Typography variant="body2" color="text.secondary" className="tabular-nums">
                {activity.remainingSeats} open
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={occupancyPct}
              sx={{
                height: 8,
                borderRadius: 4,
                bgcolor: tokens.surfaceSubtle,
                '& .MuiLinearProgress-bar': { bgcolor: tokens.primary, borderRadius: 4 },
              }}
            />
            {activity.activePendingOrders > 0 && (
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                {activity.activePendingOrders} seat(s) temporarily held in active checkouts.
              </Typography>
            )}
            {activity.waitlistCount > 0 && (
              <Typography variant="caption" sx={{ mt: 0.5, display: 'block', color: tokens.amber, fontWeight: 600 }}>
                {activity.waitlistCount} member(s) on FIFO waitlist.
              </Typography>
            )}
          </Paper>

          <Paper sx={{ p: 2, borderRadius: 4, mb: 3 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ px: 1, pb: 1.25 }}>
              Venue Location
            </Typography>
            <EventMap
              points={[
                {
                  id: activity.id,
                  title: activity.title,
                  city: activity.city,
                  venue: activity.venue,
                  latitude: activity.latitude,
                  longitude: activity.longitude,
                },
              ]}
              height={220}
              zoom={13}
            />
          </Paper>

          <Paper sx={{ p: 3, borderRadius: 4 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Attendees ({activity.attendeeCount})
            </Typography>
            <Stack spacing={1.5}>
              {activity.attendees.map((att) => (
                <Stack
                  key={att.userId}
                  component={Link}
                  href={`/profiles/${att.username}`}
                  direction="row"
                  spacing={1.25}
                  alignItems="center"
                  sx={{ textDecoration: 'none', color: 'inherit' }}
                >
                  <UserAvatar displayName={att.displayName} imageUrl={att.imageUrl} size={34} />
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={600} noWrap>
                      {att.displayName}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      @{att.username}
                    </Typography>
                  </Box>
                  {att.isHost && (
                    <Chip
                      label="Host"
                      size="small"
                      sx={{ bgcolor: tokens.primarySoft, color: tokens.primaryDeep, height: 22 }}
                    />
                  )}
                </Stack>
              ))}
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}
