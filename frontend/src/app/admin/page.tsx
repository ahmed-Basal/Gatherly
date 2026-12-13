'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Grid,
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
import { format } from 'date-fns';
import { apiClient, ApiEnvelope, extractApiError } from '@/core/api/apiClient';
import { AccountUser, Role } from '@/core/api/types';
import { useSession } from '@/core/auth/useSession';
import { useToast } from '@/core/providers/Providers';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { formatPrice } from '@/ui/EventCard';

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
    enabled: isAdmin && tab === 2,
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
          Admin privileges are required to access the Command Center.
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={2}
        sx={{ mb: 4 }}
      >
        <Box>
          <Typography variant="h3" sx={{ fontSize: { xs: '1.8rem', md: '2.2rem' } }}>
            Admin Command Center
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Governance, executive KPIs, atomic refunds, RBAC role control, and immutable audit logs.
          </Typography>
        </Box>
        <Button
          component="a"
          href={`${(process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:5000').replace(/\/$/, '')}/admin/queues`}
          target="_blank"
          rel="noreferrer"
          variant="outlined"
        >
          Open Bull Board Queues
        </Button>
      </Stack>

      {isLoading || !dashboard ? (
        <Skeleton variant="rounded" height={240} sx={{ borderRadius: 4 }} />
      ) : (
        <>
          <Grid container spacing={2.5} sx={{ mb: 4 }}>
            {[
              { label: 'Total Members', value: dashboard.kpis.totalUsers },
              { label: 'Upcoming Events', value: dashboard.kpis.upcomingActivities },
              { label: 'Paid Tickets', value: dashboard.kpis.ticketsSold },
              { label: 'Gross Revenue', value: formatPrice(dashboard.kpis.grossRevenueCents, 'USD') },
              { label: 'Waitlisted Seats', value: dashboard.kpis.waitlistCount },
              { label: 'Refunded Orders', value: dashboard.kpis.refundedOrdersCount },
            ].map((kpi) => (
              <Grid key={kpi.label} size={{ xs: 6, sm: 4, md: 2 }}>
                <Paper sx={{ p: 2.25, borderRadius: 3.5 }}>
                  <Typography variant="caption" color="text.secondary" fontWeight={600}>
                    {kpi.label}
                  </Typography>
                  <Typography
                    variant="h5"
                    className="tabular-nums"
                    sx={{ mt: 0.5, fontWeight: 800, color: tokens.primaryDeep }}
                  >
                    {kpi.value}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <Paper sx={{ borderRadius: 4, overflow: 'hidden' }}>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ px: 2, borderBottom: `1px solid ${tokens.border}` }}>
              <Tab label="Events Governance" />
              <Tab label="Orders & Refunds" />
              <Tab label="RBAC Users" />
              <Tab label="Audit Trail" />
              <Tab label="Email Diagnostics" />
            </Tabs>

            {tab === 0 && (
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
                              bgcolor: a.isCancelled ? tokens.roseBg : tokens.primarySoft,
                              color: a.isCancelled ? tokens.rose : tokens.primaryDeep,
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

            {tab === 2 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>User</TableCell>
                      <TableCell>Email</TableCell>
                      <TableCell>Toggle Roles</TableCell>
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
                          <Stack direction="row" spacing={1} flexWrap="wrap">
                            {ALL_ROLES.map((role) => {
                              const active = u.roles.includes(role);
                              return (
                                <Chip
                                  key={role}
                                  size="small"
                                  label={role}
                                  clickable={role !== 'User'}
                                  onClick={() => {
                                    if (role === 'User') return;
                                    const next = active
                                      ? u.roles.filter((r) => r !== role)
                                      : [...u.roles, role];
                                    toggleRoleMutation.mutate({ username: u.username, roles: next });
                                  }}
                                  sx={{
                                    bgcolor: active ? tokens.primarySoft : tokens.surfaceSubtle,
                                    color: active ? tokens.primaryDeep : tokens.textMuted,
                                    border: `1px solid ${active ? tokens.primary : tokens.border}`,
                                  }}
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
                          <Chip size="small" label={log.action} sx={{ bgcolor: tokens.primarySoft, color: tokens.primaryDeep }} />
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

            {tab === 4 && (
              <Box sx={{ p: 3.5, maxWidth: 480 }}>
                <Typography variant="h6" sx={{ mb: 1 }}>
                  Email Delivery Diagnostics
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                  Dispatch a live test email through Brevo API or local Mailpit SMTP (view inbox at port 8025).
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
