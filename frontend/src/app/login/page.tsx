'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useThemeMode } from '@/theme/ThemeModeProvider';
import { useToast } from '@/core/providers/Providers';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@gatherly.dev', desc: 'KPIs, RBAC, refunds, audit logs' },
  { role: 'Organizer', email: 'organizer@gatherly.dev', desc: 'Host events, cover upload, QR check-in' },
  { role: 'Moderator', email: 'moderator@gatherly.dev', desc: 'Live Q&A moderation & RSVPs' },
  { role: 'Attendee', email: 'user@gatherly.dev', desc: 'Discover, waitlist, sandbox checkout' },
];

function LoginFormInner() {
  const router = useRouter();
  const params = useSearchParams();
  const queryClient = useQueryClient();
  const { tokens } = useThemeMode();
  const toast = useToast();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nextPath = params.get('next') || '/activities';

  const submitCredentials = async (idValue: string, pwValue: string) => {
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: idValue, password: pwValue }),
      });
      const json = (await res.json()) as { success?: boolean; message?: string };
      if (!res.ok || !json.success) {
        setError(json.message || 'Invalid email/username or password');
        return;
      }
      await queryClient.invalidateQueries();
      toast.show('Welcome back to Gatherly');
      router.push(nextPath);
      router.refresh();
    } catch {
      setError('Unable to reach authentication service');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ py: { xs: 5, md: 8 } }}>
      <Grid container spacing={4} alignItems="stretch">
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 4, borderRadius: 4, height: '100%' }}>
            <Typography variant="h4" sx={{ mb: 0.75 }}>
              Sign in to Gatherly
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Access your tickets, live Q&amp;A threads, and community workspace.
            </Typography>

            {error && (
              <Alert severity="error" sx={{ mb: 2.5, borderRadius: 2.5 }}>
                {error}
              </Alert>
            )}

            <Box
              component="form"
              onSubmit={(e) => {
                e.preventDefault();
                void submitCredentials(identifier, password);
              }}
            >
              <Stack spacing={2.25}>
                <TextField
                  label="Email or Username"
                  required
                  fullWidth
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="username"
                />
                <TextField
                  label="Password"
                  type="password"
                  required
                  fullWidth
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                />
                <Box sx={{ textAlign: 'right' }}>
                  <Link
                    href="/forgot-password"
                    style={{ color: tokens.primary, fontSize: '0.85rem', fontWeight: 600, textDecoration: 'none' }}
                  >
                    Forgot password?
                  </Link>
                </Box>
                <Button type="submit" variant="contained" size="large" disabled={submitting} fullWidth>
                  {submitting ? 'Signing in...' : 'Sign In'}
                </Button>
              </Stack>
            </Box>

            <Divider sx={{ my: 3 }} />
            <Typography variant="body2" color="text.secondary" textAlign="center">
              New to Gatherly?{' '}
              <Link href="/register" style={{ color: tokens.primary, fontWeight: 700, textDecoration: 'none' }}>
                Create an account
              </Link>
            </Typography>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Paper
            sx={{
              p: 4,
              borderRadius: 4,
              height: '100%',
              bgcolor: tokens.surfaceSubtle,
            }}
          >
            <Typography variant="h5" sx={{ mb: 0.75 }}>
              One-Click Demo Roles
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Test every RBAC workspace instantly using seeded Gatherly accounts (password:{' '}
              <span className="mono-code">Gatherly@2026!</span>).
            </Typography>

            <Stack spacing={1.5}>
              {DEMO_ACCOUNTS.map((demo) => (
                <Paper
                  key={demo.email}
                  sx={{
                    p: 2,
                    borderRadius: 3,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Chip
                        label={demo.role}
                        size="small"
                        sx={{ bgcolor: tokens.primarySoft, color: tokens.primaryDeep, fontWeight: 700 }}
                      />
                      <Typography variant="caption" className="mono-code" color="text.secondary" noWrap>
                        {demo.email}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                      {demo.desc}
                    </Typography>
                  </Box>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={submitting}
                    onClick={() => void submitCredentials(demo.email, 'Gatherly@2026!')}
                    sx={{ flexShrink: 0 }}
                  >
                    Sign In
                  </Button>
                </Paper>
              ))}
            </Stack>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginFormInner />
    </Suspense>
  );
}
