'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Button, Chip, Container, Divider, Paper, Skeleton, Stack, Typography } from '@mui/material';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { apiClient, ApiEnvelope, extractApiError } from '@/core/api/apiClient';
import { TicketOrderItem } from '@/core/api/types';
import { useToast } from '@/core/providers/Providers';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { formatPrice } from '@/ui/EventCard';

function SandboxCheckoutInner() {
  const params = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { tokens } = useThemeMode();

  const orderId = params.get('orderId') || '';

  const { data: order, isLoading } = useQuery({
    queryKey: ['order-status', orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<TicketOrderItem>>(
        `/payments/orders/${orderId}/status`,
      );
      return res.data.data;
    },
  });

  const completeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post<ApiEnvelope<TicketOrderItem>>(
        `/payments/sandbox-complete/${orderId}`,
      );
      return res.data.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      await queryClient.invalidateQueries({ queryKey: ['activities'] });
      toast.show('Sandbox ticket confirmed!');
      router.push(`/payment/success?orderId=${encodeURIComponent(orderId)}`);
    },
    onError: (err) => toast.show(extractApiError(err), 'error'),
  });

  if (isLoading) {
    return (
      <Container maxWidth="sm" sx={{ py: 7 }}>
        <Skeleton variant="rounded" height={340} sx={{ borderRadius: 4 }} />
      </Container>
    );
  }

  if (!order) {
    return (
      <Container maxWidth="sm" sx={{ py: 7 }}>
        <Alert severity="error">Ticket order not found or no longer accessible.</Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="sm" sx={{ py: 7 }}>
      <Paper sx={{ p: 4, borderRadius: 4 }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="h4">Sandbox Checkout</Typography>
          <Chip label="Demo Mode" size="small" sx={{ bgcolor: tokens.primarySoft, color: tokens.primaryDeep }} />
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Your seat is reserved for 30 minutes under a PostgreSQL advisory lock. Completing this sandbox order issues a real <span className="mono-code">GATHERLY-*</span> QR check-in pass without charging any card.
        </Typography>

        <Paper sx={{ p: 2.5, borderRadius: 3, bgcolor: tokens.surfaceSubtle, mb: 3 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            {order.activityTitle}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {order.activityCity} · {order.activityVenue}
          </Typography>
          <Divider sx={{ my: 2 }} />
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="body2" color="text.secondary">
              Total Due (Sandbox)
            </Typography>
            <Typography variant="h5" fontWeight={800} className="tabular-nums" sx={{ color: tokens.primaryDeep }}>
              {formatPrice(order.amountCents, order.currency)}
            </Typography>
          </Stack>
        </Paper>

        {order.status === 'Paid' ? (
          <Stack spacing={2}>
            <Alert severity="success">
              Order already paid! Check-in code:{' '}
              <strong className="mono-code">{order.checkInCode}</strong>
            </Alert>
            <Button component={Link} href="/tickets" variant="contained" fullWidth>
              Open My Tickets
            </Button>
          </Stack>
        ) : (
          <Stack spacing={1.5}>
            <Button
              variant="contained"
              size="large"
              fullWidth
              startIcon={<LockOutlinedIcon />}
              disabled={completeMutation.isPending}
              onClick={() => completeMutation.mutate()}
            >
              {completeMutation.isPending ? 'Confirming Ticket...' : 'Complete Sandbox Payment'}
            </Button>
            <Button component={Link} href={`/activities/${order.activityId}`} variant="outlined" fullWidth>
              Return to Event
            </Button>
          </Stack>
        )}
      </Paper>
    </Container>
  );
}

export default function SandboxCheckoutPage() {
  return (
    <Suspense fallback={null}>
      <SandboxCheckoutInner />
    </Suspense>
  );
}
