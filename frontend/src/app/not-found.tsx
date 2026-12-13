'use client';

import React from 'react';
import Link from 'next/link';
import { Button, Container, Paper, Typography } from '@mui/material';

export default function NotFoundPage() {
  return (
    <Container maxWidth="sm" sx={{ py: 10 }}>
      <Paper sx={{ p: 5, borderRadius: 4, textAlign: 'center' }}>
        <Typography variant="h2" sx={{ mb: 1 }}>
          404
        </Typography>
        <Typography variant="h6" sx={{ mb: 1.5 }}>
          Page not found
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          The event or page you are looking for may have moved or been removed.
        </Typography>
        <Button component={Link} href="/activities" variant="contained">
          Browse Upcoming Events
        </Button>
      </Paper>
    </Container>
  );
}
