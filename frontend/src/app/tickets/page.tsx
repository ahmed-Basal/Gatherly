'use client';

import React, { useState } from 'react';
import Link from 'next/link';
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
  TextField,
  Typography,
} from '@mui/material';
import QrCodeScannerRoundedIcon from '@mui/icons-material/QrCodeScannerRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import { QRCodeSVG } from 'qrcode.react';
import { format } from 'date-fns';
import { apiClient, ApiEnvelope, extractApiError } from '@/core/api/apiClient';
import { TicketOrderItem } from '@/core/api/types';
import { useSession } from '@/core/auth/useSession';
import { useToast } from '@/core/providers/Providers';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { formatPrice } from '@/ui/EventCard';

export default function TicketsPage() {
  const { hasRole } = useSession();
  const { tokens } = useThemeMode();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [scanCode, setScanCode] = useState('');
  const [scanResult, setScanResult] = useState<{
    attendeeDisplayName: string;
    activityTitle: string;
    checkInCode: string;
  } | null>(null);

  const { data: orders, isLoading } = useQuery({
    queryKey: ['my-orders'],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<TicketOrderItem[]>>('/payments/my-orders');
      return res.data.data;
    },
  });

  const checkInMutation = useMutation({
    mutationFn: async (code: string) => {
      const res = await apiClient.post<
        ApiEnvelope<{ attendeeDisplayName: string; activityTitle: string; checkInCode: string }>
      >('/payments/check-in', { checkInCode: code });
      return res.data.data;
    },
    onSuccess: async (data) => {
      setScanResult(data);
      setScanCode('');
      await queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      toast.show(`Checked in ${data.attendeeDisplayName}`);
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  return (
    <Container maxWidth="lg" sx={{ py: 5 }}>
      <Typography variant="h3" sx={{ fontSize: { xs: '1.8rem', md: '2.2rem' }, mb: 0.75 }}>
        My Tickets &amp; Venue Passes
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
        Present your QR code or <span className="mono-code">GATHERLY-*</span> code at venue check-in.
      </Typography>

      {hasRole('Organizer', 'Admin') && (
        <Paper sx={{ p: 3, mb: 4, borderRadius: 4, bgcolor: tokens.surfaceSubtle }}>
          <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
            <QrCodeScannerRoundedIcon sx={{ color: tokens.primary }} />
            <Typography variant="h6">Organizer Door Check-In Desk</Typography>
          </Stack>
          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              if (scanCode.trim()) checkInMutation.mutate(scanCode.trim());
            }}
          >
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
              <TextField
                fullWidth
                placeholder="Enter or scan check-in code (e.g. GATHERLY-DEMO-2026)"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
              />
              <Button
                type="submit"
                variant="contained"
                disabled={checkInMutation.isPending || !scanCode.trim()}
                sx={{ minWidth: 160 }}
              >
                {checkInMutation.isPending ? 'Verifying...' : 'Verify Check-In'}
              </Button>
            </Stack>
          </Box>
          {scanResult && (
            <Alert severity="success" sx={{ mt: 2, borderRadius: 2.5 }}>
              Checked in <strong>{scanResult.attendeeDisplayName}</strong> for{' '}
              <strong>{scanResult.activityTitle}</strong> (<span className="mono-code">{scanResult.checkInCode}</span>).
            </Alert>
          )}
        </Paper>
      )}

      {isLoading ? (
        <Grid container spacing={3}>
          {[1, 2].map((i) => (
            <Grid key={i} size={{ xs: 12, md: 6 }}>
              <Skeleton variant="rounded" height={220} sx={{ borderRadius: 4 }} />
            </Grid>
          ))}
        </Grid>
      ) : !orders || orders.length === 0 ? (
        <Paper sx={{ p: 6, textAlign: 'center', borderRadius: 4 }}>
          <Typography variant="h6" sx={{ mb: 1 }}>
            No paid tickets yet
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
            Explore upcoming workshops and summits to book your first pass.
          </Typography>
          <Button component={Link} href="/activities" variant="contained">
            Browse Paid Events
          </Button>
        </Paper>
      ) : (
        <Grid container spacing={3}>
          {orders.map((order) => (
            <Grid key={order.id} size={{ xs: 12, md: 6 }}>
              <Paper
                sx={{
                  p: 3,
                  borderRadius: 4,
                  display: 'flex',
                  flexDirection: { xs: 'column', sm: 'row' },
                  gap: 3,
                  alignItems: 'center',
                }}
              >
                <Box sx={{ flex: 1, width: '100%' }}>
                  <Stack direction="row" spacing={1} sx={{ mb: 1.5 }} flexWrap="wrap">
                    <Chip
                      label={order.status}
                      size="small"
                      sx={{
                        bgcolor:
                          order.status === 'Paid'
                            ? tokens.primarySoft
                            : order.status === 'Pending'
                              ? tokens.amberBg
                              : tokens.roseBg,
                        color:
                          order.status === 'Paid'
                            ? tokens.primaryDeep
                            : order.status === 'Pending'
                              ? tokens.amber
                              : tokens.rose,
                        fontWeight: 700,
                      }}
                    />
                    {order.isSandbox && <Chip label="Sandbox" size="small" variant="outlined" />}
                    {order.checkedInAt && (
                      <Chip
                        icon={<CheckCircleOutlineRoundedIcon fontSize="small" />}
                        label="Checked In"
                        size="small"
                        color="primary"
                      />
                    )}
                  </Stack>

                  <Typography variant="h6" sx={{ mb: 0.5 }}>
                    <Link
                      href={`/activities/${order.activityId}`}
                      style={{ color: tokens.textPrimary, textDecoration: 'none' }}
                    >
                      {order.activityTitle}
                    </Link>
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {format(new Date(order.activityDate), 'EEE, MMM d, yyyy · h:mm a')}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    {order.activityCity} — {order.activityVenue}
                  </Typography>

                  <Stack direction="row" spacing={2} alignItems="center">
                    <Typography variant="subtitle1" fontWeight={800} className="tabular-nums">
                      {formatPrice(order.amountCents, order.currency)}
                    </Typography>
                    {order.checkInCode && (
                      <Chip
                        label={order.checkInCode}
                        className="mono-code"
                        size="small"
                        sx={{ bgcolor: tokens.surfaceSubtle, fontWeight: 700 }}
                      />
                    )}
                  </Stack>

                  {order.status === 'Pending' && order.isSandbox && (
                    <Button
                      component={Link}
                      href={`/payment/checkout?orderId=${encodeURIComponent(order.id)}`}
                      variant="contained"
                      size="small"
                      sx={{ mt: 2 }}
                    >
                      Complete Sandbox Payment
                    </Button>
                  )}
                </Box>

                {order.status === 'Paid' && order.checkInCode && (
                  <Box
                    sx={{
                      p: 1.75,
                      bgcolor: '#FFFFFF',
                      borderRadius: 3,
                      border: `1px solid ${tokens.border}`,
                      flexShrink: 0,
                    }}
                  >
                    <QRCodeSVG value={order.checkInCode} size={116} fgColor="#064E3B" />
                  </Box>
                )}
              </Paper>
            </Grid>
          ))}
        </Grid>
      )}
    </Container>
  );
}
