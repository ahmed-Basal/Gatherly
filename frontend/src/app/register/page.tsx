'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { useToast } from '@/core/providers/Providers';

export default function RegisterPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { tokens } = useThemeMode();
  const toast = useToast();

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, username, email, password }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string; errors?: string[] };
      if (!res.ok || !json.success) {
        setError(json.errors?.join(' · ') || json.message || 'Registration failed');
        return;
      }
      await queryClient.invalidateQueries();
      toast.show('Account created! Check your inbox for the verification email.');
      router.push('/activities');
    } catch {
      setError('Unable to reach registration service');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="xs" sx={{ py: 8 }}>
      <Paper sx={{ p: 4, borderRadius: 4 }}>
        <Typography variant="h4" sx={{ mb: 0.75 }}>
          Join Gatherly
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Create your developer profile to RSVP, buy tickets, and join live Q&amp;A.
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2.5 }}>
            {error}
          </Alert>
        )}

        <Box component="form" onSubmit={handleSubmit}>
          <Stack spacing={2.25}>
            <TextField
              label="Full Name"
              required
              fullWidth
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <TextField
              label="Username"
              required
              fullWidth
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              helperText="Letters, numbers, underscores, dots, or hyphens"
            />
            <TextField
              label="Email Address"
              type="email"
              required
              fullWidth
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextField
              label="Password"
              type="password"
              required
              fullWidth
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              helperText="Minimum 8 characters"
            />
            <Button type="submit" variant="contained" size="large" disabled={submitting} fullWidth>
              {submitting ? 'Creating Account...' : 'Create Account'}
            </Button>
          </Stack>
        </Box>

        <Typography variant="body2" color="text.secondary" textAlign="center" sx={{ mt: 3 }}>
          Already have an account?{' '}
          <Link href="/login" style={{ color: tokens.primary, fontWeight: 700, textDecoration: 'none' }}>
            Sign In
          </Link>
        </Typography>
      </Paper>
    </Container>
  );
}
