'use client';

import React, { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Alert, Box, Button, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import { apiClient, extractApiError } from '@/core/api/apiClient';
import { useToast } from '@/core/providers/Providers';

function ResetPasswordInner() {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const token = params.get('token') || '';
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await apiClient.post('/auth/reset-password', { token, newPassword });
      toast.show('Password updated! Please sign in with your new password.');
      router.push('/login');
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
          Choose a new password
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          All existing sessions will be revoked once your password is changed.
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2.25}>
            <TextField
              label="New Password"
              type="password"
              required
              fullWidth
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              helperText="Minimum 8 characters"
            />
            <Button type="submit" variant="contained" size="large" disabled={loading || !token}>
              {loading ? 'Updating...' : 'Update Password'}
            </Button>
          </Stack>
        </Box>
      </Paper>
    </Container>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordInner />
    </Suspense>
  );
}
