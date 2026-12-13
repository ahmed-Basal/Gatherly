'use client';

import React, { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Snackbar, Alert } from '@mui/material';
import { create } from 'zustand';
import { ThemeModeProvider } from '@/theme/ThemeModeProvider';

interface ToastState {
  open: boolean;
  message: string;
  severity: 'success' | 'error' | 'info' | 'warning';
  show: (message: string, severity?: 'success' | 'error' | 'info' | 'warning') => void;
  close: () => void;
}

export const useToast = create<ToastState>((set) => ({
  open: false,
  message: '',
  severity: 'success',
  show: (message, severity = 'success') => set({ open: true, message, severity }),
  close: () => set({ open: false }),
}));

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const toast = useToast();

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeModeProvider>
        {children}
        <Snackbar
          open={toast.open}
          autoHideDuration={4200}
          onClose={toast.close}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        >
          <Alert
            onClose={toast.close}
            severity={toast.severity}
            variant="filled"
            sx={{ borderRadius: 2.5, fontWeight: 600 }}
          >
            {toast.message}
          </Alert>
        </Snackbar>
      </ThemeModeProvider>
    </QueryClientProvider>
  );
}
