'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  FormControlLabel,
  Grid,
  LinearProgress,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import AttachMoneyRoundedIcon from '@mui/icons-material/AttachMoneyRounded';
import ConfirmationNumberOutlinedIcon from '@mui/icons-material/ConfirmationNumberOutlined';
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined';
import EventAvailableOutlinedIcon from '@mui/icons-material/EventAvailableOutlined';
import { format } from 'date-fns';
import { apiClient, ApiEnvelope, extractApiError } from '@/core/api/apiClient';
import { AccountUser, Role } from '@/core/api/types';
import { useSession } from '@/core/auth/useSession';
import { useToast } from '@/core/providers/Providers';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { formatPrice } from '@/ui/EventCard';

interface TrackAnalyticsItem {
  track: string;
  eventsCount: number;
  attendeesCount: number;
  revenueCents: number;
}

interface AdminDashboardData {
  kpis: {
    totalUsers: number;
    totalActivities: number;
    upcomingActivities: number;
    cancelledActivities: number;
    ticketsSold: number;
    grossRevenueCents: number;
    refundedOrdersCount: number;
    waitlistCount: number;
  };
  trackAnalytics: TrackAnalyticsItem[];
  recentOrders: {
    id: string;
    status: string;
    amountCents: number;
    currency: string;
    isSandbox: boolean;
    checkInCode: string | null;
    activityTitle: string;
    buyerDisplayName: string;
    buyerUsername: string;
    createdAt: string;
  }[];
  activities: {
    id: string;
    title: string;
    category: string;
    city: string;
    date: string;
    priceCents: number;
    maxCapacity: number;
    isCancelled: boolean;
    hostUsername: string;
    attendeeCount: number;
    waitlistCount: number;
  }[];
}

interface AuditLogResponse {
  items: {
    id: string;
    action: string;
    actorUsername: string;
    entityType: string;
    entityId: string;
    createdAt: string;
  }[];
}

const ALL_ROLES: Role[] = ['Admin', 'Organizer', 'Moderator', 'User'];

const ROLE_COLORS: Record<Role, { bg: string; color: string }> = {
  Admin: { bg: 'rgba(245, 158, 11, 0.18)', color: '#FBBF24' },
  Organizer: { bg: 'rgba(14, 165, 233, 0.18)', color: '#38BDF8' },
  Moderator: { bg: 'rgba(168, 85, 247, 0.18)', color: '#C084FC' },
  User: { bg: 'rgba(20, 184, 166, 0.18)', color: '#2DD4BF' },
};

export default function AdminPage() {
  const { hasRole, isLoading: sessionLoading } = useSession();
  const { tokens } = useThemeMode();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState(0);
  const [testEmailTo, setTestEmailTo] = useState('admin@gatherly.dev');

  const isAdmin = hasRole('Admin');

  const { data: dashboard, isLoading } = useQuery({
    queryKey: ['admin-dashboard'],
    enabled: isAdmin,
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<AdminDashboardData>>('/admin/dashboard');
      return res.data.data;
    },
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    enabled: isAdmin,
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<AccountUser[]>>('/admin/users');
      return res.data.data;
    },
  });

  const { data: auditLogs } = useQuery({
    queryKey: ['admin-audit-logs'],
    enabled: isAdmin && tab === 3,
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<AuditLogResponse>>('/admin/audit-logs');
      return res.data.data;
    },
  });

  const toggleCancelMutation = useMutation({
    mutationFn: async (activityId: string) => {
      await apiClient.post(`/admin/activities/${activityId}/toggle-cancel`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast.show('Event status updated & audit logged');
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const refundMutation = useMutation({
    mutationFn: async (orderId: string) => {
      await apiClient.post(`/admin/orders/${orderId}/refund`);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-dashboard'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast.show('Order refunded, waitlist promoted & audit logged');
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const toggleRoleMutation = useMutation({
    mutationFn: async ({ username, roles }: { username: string; roles: Role[] }) => {
      await apiClient.post(`/admin/users/${username}/roles`, { roles });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] });
      await queryClient.invalidateQueries({ queryKey: ['admin-audit-logs'] });
      toast.show('User RBAC roles updated & Redis cache invalidated');
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  const testEmailMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post('/admin/email/test', { to: testEmailTo });
    },
    onSuccess: () => toast.show(`Test email sent to ${testEmailTo}`),
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  if (sessionLoading) return null;
  if (!isAdmin) {
    return (
      <Container maxWidth="md" sx={{ py: 6 }}>
        <Alert severity="error" sx={{ borderRadius: 3 }}>
          Admin privileges are required to access the Admin Control Center.
        </Alert>
      </Container>
    );
  }

  const maxTrackAttendees = Math.max(
    1,
    ...(dashboard?.trackAnalytics ?? []).map((t) => t.attendeesCount),
  );

  return (
    <Container maxWidth="lg" sx={{ py: 4.5 }}>
      {/* Header Banner */}
      <Paper sx={{ p: 3.5, borderRadius: 4, mb: 3.5 }}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
        >
          <Stack direction="row" spacing={2} alignItems="center">
            <AdminPanelSettingsOutlinedIcon sx={{ fontSize: 36, color: tokens.primary }} />
            <Box>
              <Typography variant="h4">Admin Control Center</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.35 }}>
                Manage RBAC roles, inspect revenue &amp; Stripe refunds, moderate events, and track community analytics.
              </Typography>
            </Box>
          </Stack>
          <Button
            component="a"
            href={`${(process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000').replace(/\/$/, '')}/admin/queues`}
            target="_blank"
            rel="noreferrer"
            variant="outlined"
          >
            Bull Board Queues
          </Button>
        </Stack>
      </Paper>

      {isLoading || !dashboard ? (
        <Skeleton variant="rounded" height={240} sx={{ borderRadius: 4 }} />
      ) : (
        <>
          {/* 4 Top-Accent KPI Cards (EventHub Style) */}
          <Grid container spacing={2.5} sx={{ mb: 3.5 }}>
            {[
              {
                label: 'Total Revenue',
                value: `$${(dashboard.kpis.grossRevenueCents / 100).toFixed(2)}`,
                accent: tokens.teal,
                iconBg: tokens.tealSoft,
                icon: <AttachMoneyRoundedIcon sx={{ color: tokens.teal }} />,
              },
              {
                label: 'Paid Tickets',
                value: dashboard.kpis.ticketsSold,
                accent: tokens.amber,
                iconBg: tokens.amberBg,
                icon: <ConfirmationNumberOutlinedIcon sx={{ color: tokens.amber }} />,
              },
              {
                label: 'Developers',
                value: dashboard.kpis.totalUsers,
                accent: tokens.primary,
                iconBg: tokens.primarySoft,
                icon: <GroupsOutlinedIcon sx={{ color: tokens.primary }} />,
              },
              {
                label: 'Active / Cancelled Events',
                value: `${dashboard.kpis.upcomingActivities} / ${dashboard.kpis.cancelledActivities}`,
                accent: '#38BDF8',
                iconBg: 'rgba(56, 189, 248, 0.14)',
                icon: <EventAvailableOutlinedIcon sx={{ color: '#38BDF8' }} />,
              },
            ].map((kpi) => (
              <Grid key={kpi.label} size={{ xs: 12, sm: 6, md: 3 }}>
                <Paper
                  sx={{
                    p: 2.75,
                    borderRadius: 3.5,
                    borderTop: `2.5px solid ${kpi.accent}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <Box>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      {kpi.label}
                    </Typography>
                    <Typography variant="h4" className="tabular-nums" sx={{ mt: 0.75, fontWeight: 800 }}>
                      {kpi.value}
                    </Typography>
                  </Box>
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 2.5,
                      bgcolor: kpi.iconBg,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {kpi.icon}
                  </Box>
                </Paper>
              </Grid>
            ))}
          </Grid>

          {/* Track Attendance & Revenue Analytics */}
          <Paper sx={{ p: 3, borderRadius: 4, mb: 3.5 }}>
            <Typography variant="h6" sx={{ mb: 2.5 }}>
              Track Attendance &amp; Revenue Analytics
            </Typography>
            <Grid container spacing={2}>
              {(dashboard.trackAnalytics ?? []).map((item) => (
                <Grid key={item.track} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Paper sx={{ p: 2.25, borderRadius: 3, bgcolor: tokens.surfaceSubtle }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.25 }}>
                      <Typography variant="subtitle2" fontWeight={700}>
                        {item.track.toLowerCase()}
                      </Typography>
                      <Typography
                        variant="caption"
                        className="tabular-nums"
                        sx={{ color: tokens.teal, fontWeight: 700 }}
                      >
                        {formatPrice(item.revenueCents, 'USD').replace('Free', '$0')} rev
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.max(18, Math.round((item.attendeesCount / maxTrackAttendees) * 100))}
                      sx={{
                        height: 6,
                        borderRadius: 3,
                        mb: 1.25,
                        bgcolor: 'rgba(148, 163, 184, 0.16)',
                        '& .MuiLinearProgress-bar': { bgcolor: tokens.teal, borderRadius: 3 },
                      }}
                    />
                    <Typography variant="caption" color="text.secondary" className="tabular-nums">
                      {item.eventsCount} events · {item.attendeesCount} attendees
                    </Typography>
                  </Paper>
                </Grid>
              ))}
            </Grid>
          </Paper>

          {/* Main Governance Tabs */}
          <Paper sx={{ borderRadius: 4, overflow: 'hidden' }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2, borderBottom: `1px solid ${tokens.border}` }}>
              <Tab label={`Users & Roles (${users?.length ?? dashboard.kpis.totalUsers})`} />
              <Tab label={`Orders & Refunds (${dashboard.recentOrders.length})`} />
              <Tab label={`Events Moderation (${dashboard.activities.length})`} />
              <Tab label="Audit Logs" />
              <Tab label="Email Diagnostics" />
            </Tabs>

            {/* Tab 0: Users & Roles with Checkboxes */}
            {tab === 0 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Developer</TableCell>
                      <TableCell>Email</TableCell>
                      <TableCell>Active Roles</TableCell>
                      <TableCell>Assign Roles</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(users ?? []).map((u) => (
                      <TableRow key={u.id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>
                            {u.displayName} {u.isProtectedOwner ? '(Owner)' : ''}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            @{u.username}
                          </Typography>
                        </TableCell>
                        <TableCell>{u.email}</TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.75} flexWrap="wrap">
                            {u.roles.map((r) => (
                              <Chip
                                key={r}
                                size="small"
                                label={r}
                                sx={{
                                  height: 24,
                                  bgcolor: ROLE_COLORS[r].bg,
                                  color: ROLE_COLORS[r].color,
                                }}
                              />
                            ))}
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" flexWrap="wrap" spacing={0.5}>
                            {ALL_ROLES.map((role) => {
                              const checked = u.roles.includes(role);
                              return (
                                <FormControlLabel
                                  key={role}
                                  label={<Typography variant="caption">{role}</Typography>}
                                  control={
                                    <Checkbox
                                      size="small"
                                      checked={checked}
                                      disabled={role === 'User' || toggleRoleMutation.isPending}
                                      onChange={() => {
                                        const next = checked
                                          ? u.roles.filter((r) => r !== role)
                                          : [...u.roles, role];
                                        toggleRoleMutation.mutate({ username: u.username, roles: next });
                                      }}
                                    />
                                  }
                                />
                              );
                            })}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* Tab 1: Orders & Refunds */}
            {tab === 1 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Order / Code</TableCell>
                      <TableCell>Attendee</TableCell>
                      <TableCell>Event</TableCell>
                      <TableCell>Amount</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Refund</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dashboard.recentOrders.map((o) => (
                      <TableRow key={o.id} hover>
                        <TableCell className="mono-code">{o.checkInCode || o.id.slice(0, 8)}</TableCell>
                        <TableCell>@{o.buyerUsername}</TableCell>
                        <TableCell>{o.activityTitle}</TableCell>
                        <TableCell className="tabular-nums">{formatPrice(o.amountCents, o.currency)}</TableCell>
                        <TableCell>
                          <Chip size="small" label={o.status} />
                        </TableCell>
                        <TableCell align="right">
                          {o.status === 'Paid' && (
                            <Button
                              size="small"
                              variant="outlined"
                              color="error"
                              disabled={refundMutation.isPending}
                              onClick={() => refundMutation.mutate(o.id)}
                            >
                              Refund
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* Tab 2: Events Moderation */}
            {tab === 2 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Event</TableCell>
                      <TableCell>City</TableCell>
                      <TableCell>Seats</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {dashboard.activities.map((a) => (
                      <TableRow key={a.id} hover>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700}>{a.title}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            @{a.hostUsername} · {format(new Date(a.date), 'MMM d, yyyy')}
                          </Typography>
                        </TableCell>
                        <TableCell>{a.city}</TableCell>
                        <TableCell className="tabular-nums">
                          {a.attendeeCount}/{a.maxCapacity}
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={a.isCancelled ? 'Cancelled' : 'Active'}
                            sx={{
                              bgcolor: a.isCancelled ? tokens.roseBg : tokens.tealSoft,
                              color: a.isCancelled ? tokens.rose : tokens.teal,
                            }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Button
                            size="small"
                            variant="outlined"
                            color={a.isCancelled ? 'primary' : 'error'}
                            onClick={() => toggleCancelMutation.mutate(a.id)}
                          >
                            {a.isCancelled ? 'Reactivate' : 'Cancel'}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* Tab 3: Audit Logs */}
            {tab === 3 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Action</TableCell>
                      <TableCell>Actor</TableCell>
                      <TableCell>Entity</TableCell>
                      <TableCell>Timestamp</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {(auditLogs?.items ?? []).map((log) => (
                      <TableRow key={log.id} hover>
                        <TableCell>
                          <Chip
                            size="small"
                            label={log.action}
                            sx={{ bgcolor: tokens.primarySoft, color: tokens.primaryDeep }}
                          />
                        </TableCell>
                        <TableCell>@{log.actorUsername}</TableCell>
                        <TableCell className="mono-code">
                          {log.entityType}:{log.entityId.slice(0, 8)}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {format(new Date(log.createdAt), 'MMM d, HH:mm:ss')}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* Tab 4: Email Diagnostics */}
            {tab === 4 && (
              <Box sx={{ p: 3.5, maxWidth: 480 }}>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Email Delivery Diagnostics
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                  Dispatch a live test email through Brevo API or local Mailpit SMTP (port 8025).
                </Typography>
                <Stack direction="row" spacing={1.5}>
                  <TextField
                    fullWidth
                    type="email"
                    label="Recipient Email"
                    value={testEmailTo}
                    onChange={(e) => setTestEmailTo(e.target.value)}
                  />
                  <Button
                    variant="contained"
                    disabled={testEmailMutation.isPending}
                    onClick={() => testEmailMutation.mutate()}
                  >
                    Send Test
                  </Button>
                </Stack>
              </Box>
            )}
          </Paper>
        </>
      )}
    </Container>
  );
}
