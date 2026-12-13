'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Alert, Box, Button, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import { apiClient, extractApiError } from '@/core/api/apiClient';
import { useThemeMode } from '@/theme/ThemeModeProvider';

export default function ForgotPasswordPage() {
  const { tokens } = useThemeMode();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiClient.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="xs" sx={{ py: 8 }}>
      <Paper sx={{ p: 4, borderRadius: 4 }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Reset your password
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Enter your account email and we will send a single-use password reset link.
        </Typography>

        {sent ? (
          <Alert severity="success" sx={{ borderRadius: 2.5 }}>
            If an account matches <strong>{email}</strong>, a reset link has been sent. Check Mailpit (port 8025) in local Docker.
          </Alert>
        ) : (
          <Box component="form" onSubmit={handleSubmit}>
            <Stack spacing={2.25}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField
                label="Email Address"
                type="email"
                required
                fullWidth
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Button type="submit" variant="contained" size="large" disabled={loading}>
                {loading ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </Stack>
          </Box>
        )}

        <Box sx={{ mt: 3, textAlign: 'center' }}>
          <Link href="/login" style={{ color: tokens.primary, fontWeight: 600, textDecoration: 'none', fontSize: '0.88rem' }}>
            Back to Sign In
          </Link>
        </Box>
      </Paper>
    </Container>
  );
}
