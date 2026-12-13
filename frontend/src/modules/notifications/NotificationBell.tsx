'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Popover,
  Typography,
} from '@mui/material';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded';
import { formatDistanceToNow } from 'date-fns';
import { apiClient, ApiEnvelope } from '@/core/api/apiClient';
import { NotificationItem } from '@/core/api/types';
import { useThemeMode } from '@/theme/ThemeModeProvider';

export function NotificationBell({ enabled }: { enabled: boolean }) {
  const { tokens } = useThemeMode();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);

  const { data } = useQuery({
    queryKey: ['notifications'],
    enabled,
    queryFn: async () => {
      const res = await apiClient.get<
        ApiEnvelope<{ items: NotificationItem[]; unreadCount: number }>
      >('/notifications');
      return res.data.data;
    },
  });

  // Subscribe to NestJS @Sse() stream using 30s single-use opaque ticket (Zero-JWT URL)
  useEffect(() => {
    if (!enabled) return;
    let source: EventSource | null = null;
    let cancelled = false;

    const connect = async () => {
      try {
        const res = await apiClient.post<ApiEnvelope<{ ticket: string }>>('/notifications/ticket');
        if (cancelled || !res.data.data?.ticket) return;
        const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api').replace(
          /\/$/,
          '',
        );
        source = new EventSource(
          `${apiBase}/notifications/stream?ticket=${encodeURIComponent(res.data.data.ticket)}`,
        );
        source.addEventListener('notification', () => {
          void queryClient.invalidateQueries({ queryKey: ['notifications'] });
        });
      } catch {
        // Silent retry handled by normal query refresh
      }
    };

    void connect();
    return () => {
      cancelled = true;
      source?.close();
    };
  }, [enabled, queryClient]);

  const items = data?.items ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  const markAllRead = async () => {
    await apiClient.post('/notifications/read-all');
    await queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const handleOpenItem = async (item: NotificationItem) => {
    if (!item.isRead) {
      await apiClient.post(`/notifications/${item.id}/read`);
      await queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
    setAnchorEl(null);
    if (item.link) router.push(item.link);
  };

  return (
    <>
      <IconButton
        aria-label="Open notifications"
        onClick={(e) => setAnchorEl(e.currentTarget)}
        sx={{
          color: tokens.textSecondary,
          border: `1px solid ${tokens.border}`,
          borderRadius: 2.5,
          width: 38,
          height: 38,
          '&:hover': { borderColor: tokens.primary, color: tokens.primary },
        }}
      >
        <Badge badgeContent={unreadCount} color="primary" max={9}>
          <NotificationsNoneRoundedIcon fontSize="small" />
        </Badge>
      </IconButton>

      <Popover
        open={Boolean(anchorEl)}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: {
            mt: 1,
            width: 360,
            maxHeight: 440,
            borderRadius: 3,
            boxShadow: tokens.shadowDropdown,
          },
        }}
      >
        <Box sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography variant="subtitle2" fontWeight={700}>
            Notifications
          </Typography>
          {unreadCount > 0 && (
            <Button
              size="small"
              startIcon={<DoneAllRoundedIcon fontSize="small" />}
              onClick={markAllRead}
              sx={{ py: 0.25, px: 1, fontSize: '0.78rem' }}
            >
              Mark all read
            </Button>
          )}
        </Box>
        <Divider />
        {items.length === 0 ? (
          <Box sx={{ p: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              You are all caught up. Live alerts appear here automatically.
            </Typography>
          </Box>
        ) : (
          <List disablePadding sx={{ maxHeight: 360, overflowY: 'auto' }}>
            {items.map((item) => (
              <ListItemButton
                key={item.id}
                onClick={() => handleOpenItem(item)}
                sx={{
                  alignItems: 'flex-start',
                  py: 1.4,
                  px: 2,
                  bgcolor: item.isRead ? 'transparent' : tokens.primarySoft,
                  borderBottom: `1px solid ${tokens.border}`,
                }}
              >
                <ListItemText
                  primary={
                    <Typography variant="body2" fontWeight={item.isRead ? 600 : 700}>
                      {item.title}
                    </Typography>
                  }
                  secondary={
                    <>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.35 }}>
                        {item.message}
                      </Typography>
                      <Typography variant="caption" color="text.disabled" sx={{ mt: 0.4, display: 'block' }}>
                        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                      </Typography>
                    </>
                  }
                />
              </ListItemButton>
            ))}
          </List>
        )}
      </Popover>
    </>
  );
}
