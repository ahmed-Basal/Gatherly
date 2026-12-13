'use client';

import React from 'react';
import { Container, Alert } from '@mui/material';
import { useSession } from '@/core/auth/useSession';
import { ActivityForm } from '@/modules/activities/ActivityForm';

export default function CreateActivityPage() {
  const { isLoading, hasRole } = useSession();

  if (isLoading) return null;

  if (!hasRole('Organizer', 'Admin')) {
    return (
      <Container maxWidth="md" sx={{ py: 6 }}>
        <Alert severity="warning" sx={{ borderRadius: 3 }}>
          Organizer or Admin role is required to create events. Sign in with the Demo Organizer or Admin account to test hosting.
        </Alert>
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <ActivityForm />
    </Container>
  );
}
