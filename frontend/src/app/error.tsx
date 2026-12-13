'use client';

import React from 'react';
import { Button, Container, Paper, Typography } from '@mui/material';

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <Container maxWidth="sm" sx={{ py: 10 }}>
      <Paper sx={{ p: 5, borderRadius: 4, textAlign: 'center' }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Something went wrong
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {error.message || 'An unexpected error occurred while rendering this view.'}
        </Typography>
        <Button variant="contained" onClick={reset}>
          Try Again
        </Button>
      </Paper>
    </Container>
  );
}
