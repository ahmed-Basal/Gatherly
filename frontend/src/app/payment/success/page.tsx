'use client';

import React, { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Box, Button, Container, Paper, Stack, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { QRCodeSVG } from 'qrcode.react';
import { apiClient, ApiEnvelope } from '@/core/api/apiClient';
import { TicketOrderItem } from '@/core/api/types';
import { useThemeMode } from '@/theme/ThemeModeProvider';

function PaymentSuccessInner() {
  const params = useSearchParams();
  const { tokens } = useThemeMode();
  const orderId = params.get('orderId') || '';

  const { data: order } = useQuery({
    queryKey: ['order-status', orderId],
    enabled: Boolean(orderId),
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<TicketOrderItem>>(
        `/payments/orders/${orderId}/status`,
      );
      return res.data.data;
    },
  });

  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Paper sx={{ p: 4.5, borderRadius: 4, textAlign: 'center' }}>
        <CheckCircleRoundedIcon sx={{ fontSize: 56, color: tokens.primary, mb: 1.5 }} />
        <Typography variant="h4" sx={{ mb: 1 }}>
          Ticket Confirmed!
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {order
            ? `You are all set for ${order.activityTitle}. A confirmation email has been queued.`
            : 'Your ticket order has been confirmed.'}
        </Typography>

        {order?.checkInCode && (
          <Box
            sx={{
              p: 3,
              mb: 3,
              borderRadius: 3,
              bgcolor: tokens.primarySoft,
              border: `1px solid ${tokens.primarySoftBorder}`,
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 1.5,
            }}
          >
            <Box sx={{ p: 1.5, bgcolor: '#FFFFFF', borderRadius: 2.5 }}>
              <QRCodeSVG value={order.checkInCode} size={140} fgColor="#064E3B" />
            </Box>
            <Typography variant="h6" className="mono-code" sx={{ color: tokens.primaryDeep, fontWeight: 800 }}>
              {order.checkInCode}
            </Typography>
          </Box>
        )}

        <Stack direction="row" spacing={1.5} justifyContent="center">
          <Button component={Link} href="/tickets" variant="contained">
            View My Tickets
          </Button>
          <Button component={Link} href="/activities" variant="outlined">
            Explore More Events
          </Button>
        </Stack>
      </Paper>
    </Container>
  );
}

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={null}>
      <PaymentSuccessInner />
    </Suspense>
  );
}
