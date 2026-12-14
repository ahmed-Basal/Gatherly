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
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import SendRoundedIcon from '@mui/icons-material/SendRounded';
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import CloudUploadOutlinedIcon from '@mui/icons-material/CloudUploadOutlined';
import { format, formatDistanceToNow } from 'date-fns';
import { io, Socket } from 'socket.io-client';
import {
  apiClient,
  ApiEnvelope,
  extractApiError,
  getEventTags,
  resolveEventCoverUrl,
} from '@/core/api/apiClient';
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
  const [wsConnected, setWsConnected] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { data: activity, isLoading } = useQuery({
    queryKey: ['activity', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<ActivityItem>>(`/activities/${id}`);
      return res.data.data;
    },
  });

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

      socket.on('connect', () => setWsConnected(true));
      socket.on('disconnect', () => setWsConnected(false));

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
      setWsConnected(false);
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
        left: 'Attendance cancelled. Next waitlisted member has been promoted.',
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
        <Skeleton variant="rounded" height={280} sx={{ borderRadius: 4, mb: 3 }} />
        <Skeleton variant="rounded" height={340} sx={{ borderRadius: 4 }} />
      </Container>
    );
  }

  const canManage = activity.isHost || hasRole('Admin');
  const occupancyPct = Math.min(100, Math.round((activity.attendeeCount / activity.maxCapacity) * 100));
  const coverUrl = resolveEventCoverUrl(activity.coverImageUrl, activity.category);
  const tags = getEventTags(activity.category);

  return (
    <Container maxWidth="lg" sx={{ py: 4.5 }}>
      {activity.isCancelled && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
          This event is currently cancelled. Attendees have been notified.
        </Alert>
      )}

      <Grid container spacing={3.5} alignItems="flex-start">
        {/* Left Column: Hero Banner + Info Card + Live Chat */}
        <Grid size={{ xs: 12, lg: 8 }}>
          <Paper sx={{ overflow: 'hidden', borderRadius: 4, mb: 3 }}>
            <Box
              sx={{
                position: 'relative',
                minHeight: 280,
                p: { xs: 3, md: 4 },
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
                    'linear-gradient(180deg, rgba(10,14,26,0.25) 0%, rgba(10,14,26,0.72) 55%, rgba(10,14,26,0.95) 100%)',
                }}
              />

              <Stack
                direction={{ xs: 'column', sm: 'row' }}
                justifyContent="space-between"
                alignItems={{ xs: 'flex-start', sm: 'flex-end' }}
                spacing={2}
                sx={{ position: 'relative', zIndex: 1 }}
              >
                <Box>
                  <Typography variant="h2" sx={{ color: '#FFFFFF', fontSize: { xs: '1.65rem', md: '2.15rem' } }}>
                    {activity.title}
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#CBD5E1', mt: 0.75 }} className="tabular-nums">
                    {format(new Date(activity.date), 'dd MMM yyyy · h:mm a')}
                  </Typography>
                  <Typography variant="body2" sx={{ color: '#94A3B8', mt: 0.35 }}>
                    Hosted by{' '}
                    <Link
                      href={`/profiles/${activity.hostUsername}`}
                      style={{ color: '#38BDF8', fontWeight: 700, textDecoration: 'none' }}
                    >
                      {activity.hostDisplayName}
                    </Link>
                  </Typography>

                  <Stack direction="row" spacing={0.75} flexWrap="wrap" sx={{ mt: 1.5 }}>
                    {tags.map((t) => (
                      <Chip
                        key={t}
                        label={t}
                        size="small"
                        sx={{
                          height: 24,
                          bgcolor: 'rgba(14, 165, 233, 0.18)',
                          color: '#7DD3FC',
                          border: '1px solid rgba(56, 189, 248, 0.3)',
                        }}
                      />
                    ))}
                  </Stack>
                </Box>

                <Stack direction="row" spacing={1} flexWrap="wrap">
                  {!user ? (
                    <Button component={Link} href={`/login?next=/activities/${activity.id}`} variant="contained">
                      Sign In to Register
                    </Button>
                  ) : activity.isHost ? (
                    <Button
                      variant="contained"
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
                        variant="contained"
                        color="error"
                        disabled={attendMutation.isPending}
                        onClick={() => attendMutation.mutate()}
                      >
                        Cancel Attendance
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
              </Stack>
            </Box>

            {canManage && (
              <Stack
                direction="row"
                spacing={1.25}
                sx={{ px: 3, py: 1.75, bgcolor: tokens.surfaceSubtle, borderTop: `1px solid ${tokens.border}` }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  hidden
                  onChange={handleCoverUpload}
                />
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<CloudUploadOutlinedIcon />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload Cover
                </Button>
                <Button
                  size="small"
                  component={Link}
                  href={`/manage/${activity.id}`}
                  variant="outlined"
                  startIcon={<EditOutlinedIcon />}
                >
                  Edit Event
                </Button>
              </Stack>
            )}
          </Paper>

          {/* Info Rows Card (EventHub Style) */}
          <Paper sx={{ borderRadius: 4, mb: 3, overflow: 'hidden' }}>
            <Stack direction="row" spacing={2} alignItems="flex-start" sx={{ p: 2.75 }}>
              <InfoOutlinedIcon sx={{ color: tokens.primary, mt: 0.25 }} />
              <Typography variant="body1" color="text.primary" sx={{ lineHeight: 1.7, whiteSpace: 'pre-line' }}>
                {activity.description}
              </Typography>
            </Stack>
            <Divider />
            <Stack direction="row" spacing={2} alignItems="center" sx={{ p: 2.5 }}>
              <CalendarTodayOutlinedIcon sx={{ color: tokens.teal }} />
              <Typography variant="body2" fontWeight={600} className="tabular-nums">
                {format(new Date(activity.date), 'dd MMM yyyy · h:mm a')}
              </Typography>
            </Stack>
            <Divider />
            <Stack
              direction="row"
              spacing={2}
              alignItems="center"
              justifyContent="space-between"
              sx={{ p: 2.5 }}
            >
              <Stack direction="row" spacing={2} alignItems="center">
                <LocationOnOutlinedIcon sx={{ color: tokens.rose }} />
                <Typography variant="body2" fontWeight={600}>
                  {activity.venue}, {activity.city}
                </Typography>
              </Stack>
              <Button size="small" variant="outlined" onClick={() => setShowMap((v) => !v)}>
                {showMap ? 'Hide Map' : 'Show Map'}
              </Button>
            </Stack>
            {showMap && (
              <Box sx={{ p: 2, pt: 0 }}>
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
                  height={260}
                  zoom={13}
                />
              </Box>
            )}
          </Paper>

          {/* Chat About This Event (Socket.IO Real-Time) */}
          <Paper sx={{ p: 3, borderRadius: 4 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2.5 }}>
              <Stack direction="row" spacing={1.25} alignItems="center">
                <ChatBubbleOutlineRoundedIcon sx={{ color: tokens.primary }} />
                <Typography variant="h6">Chat about this event</Typography>
              </Stack>
              <Chip
                size="small"
                label={wsConnected ? '● Live Socket.IO' : '● Ready'}
                sx={{
                  bgcolor: wsConnected ? tokens.tealSoft : tokens.surfaceSubtle,
                  color: wsConnected ? tokens.teal : tokens.textSecondary,
                  border: `1px solid ${wsConnected ? 'rgba(20,184,166,0.35)' : tokens.border}`,
                }}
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
                  <UserAvatar displayName={user.displayName} imageUrl={user.imageUrl} size={38} />
                  <Box sx={{ flex: 1 }}>
                    <TextField
                      fullWidth
                      multiline
                      minRows={2}
                      placeholder="Ask the speaker a question or share a tip with attendees..."
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                    />
                    <Stack direction="row" justifyContent="flex-end" sx={{ mt: 1.25 }}>
                      <Button
                        type="submit"
                        variant="contained"
                        endIcon={<SendRoundedIcon />}
                        disabled={postCommentMutation.isPending || !commentBody.trim()}
                      >
                        Post
                      </Button>
                    </Stack>
                  </Box>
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
                No messages yet. Start the discussion!
              </Typography>
            ) : (
              <Stack spacing={2.25}>
                {liveComments.map((c) => (
                  <Stack key={c.id} direction="row" spacing={1.5} alignItems="flex-start">
                    <UserAvatar displayName={c.displayName} imageUrl={c.imageUrl} size={36} />
                    <Box sx={{ flex: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Link
                          href={`/profiles/${c.username}`}
                          style={{ color: tokens.textPrimary, fontWeight: 700, textDecoration: 'none', fontSize: '0.92rem' }}
                        >
                          {c.displayName}
                        </Link>
                        {c.roles.includes('Moderator') && (
                          <Chip
                            label="Mod"
                            size="small"
                            sx={{ height: 20, fontSize: '0.7rem', bgcolor: tokens.tealSoft, color: tokens.teal }}
                          />
                        )}
                        <Typography variant="caption" color="text.secondary">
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

        {/* Right Sidebar: Gradient Attendees Card + Capacity */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Paper sx={{ borderRadius: 4, overflow: 'hidden', mb: 3 }}>
            <Box
              sx={{
                py: 1.75,
                px: 2.5,
                textAlign: 'center',
                background: 'linear-gradient(90deg, #0EA5E9 0%, #14B8A6 100%)',
                color: '#FFFFFF',
              }}
            >
              <Typography variant="subtitle1" fontWeight={800} className="tabular-nums">
                {activity.attendeeCount} {activity.attendeeCount === 1 ? 'person' : 'people'} going
              </Typography>
            </Box>

            <Box sx={{ p: 2.5 }}>
              <Stack spacing={2}>
                {activity.attendees.map((att) => (
                  <Stack
                    key={att.userId}
                    component={Link}
                    href={`/profiles/${att.username}`}
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    sx={{ textDecoration: 'none', color: 'inherit' }}
                  >
                    <UserAvatar displayName={att.displayName} imageUrl={att.imageUrl} size={42} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700} noWrap>
                        {att.displayName}
                      </Typography>
                      <Typography variant="caption" sx={{ color: tokens.teal }}>
                        @{att.username}
                      </Typography>
                    </Box>
                    {att.isHost && (
                      <Chip
                        label="Host"
                        size="small"
                        sx={{
                          bgcolor: tokens.primarySoft,
                          color: tokens.primaryDeep,
                          border: `1px solid ${tokens.primarySoftBorder}`,
                          height: 24,
                        }}
                      />
                    )}
                  </Stack>
                ))}
              </Stack>
            </Box>
          </Paper>

          <Paper sx={{ p: 2.75, borderRadius: 4 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.25 }}>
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
                '& .MuiLinearProgress-bar': {
                  background: 'linear-gradient(90deg, #0EA5E9 0%, #14B8A6 100%)',
                  borderRadius: 4,
                },
              }}
            />
            {activity.waitlistCount > 0 && (
              <Typography variant="caption" sx={{ mt: 1, display: 'block', color: tokens.amber, fontWeight: 600 }}>
                {activity.waitlistCount} member(s) queued on FIFO waitlist.
              </Typography>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}
