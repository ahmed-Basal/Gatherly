'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Alert, Button, Container, Paper, Typography } from '@mui/material';
import { apiClient, extractApiError } from '@/core/api/apiClient';

function VerifyEmailInner() {
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [status, setStatus] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }
    apiClient
      .post('/auth/verify-email', { token })
      .then(() => setStatus('ok'))
      .catch((err) => {
        setStatus('error');
        setMessage(extractApiError(err));
      });
  }, [token]);

  return (
    <Container maxWidth="xs" sx={{ py: 8 }}>
      <Paper sx={{ p: 4, borderRadius: 4, textAlign: 'center' }}>
        <Typography variant="h4" sx={{ mb: 2 }}>
          Email Verification
        </Typography>
        {status === 'loading' && <Typography color="text.secondary">Verifying your email...</Typography>}
        {status === 'ok' && (
          <>
            <Alert severity="success" sx={{ mb: 3 }}>
              Your email has been verified!
            </Alert>
            <Button component={Link} href="/activities" variant="contained">
              Continue to Events
            </Button>
          </>
        )}
        {status === 'error' && (
          <>
            <Alert severity="error" sx={{ mb: 3 }}>
              {message}
            </Alert>
            <Button component={Link} href="/login" variant="outlined">
              Go to Sign In
            </Button>
          </>
        )}
      </Paper>
    </Container>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={null}>
      <VerifyEmailInner />
    </Suspense>
  );
}
