'use client';

import React from 'react';
import { Avatar } from '@mui/material';
import { resolveMediaUrl } from '@/core/api/apiClient';
import { useThemeMode } from '@/theme/ThemeModeProvider';

export function UserAvatar({
  displayName,
  imageUrl,
  size = 36,
}: {
  displayName: string;
  imageUrl?: string | null;
  size?: number;
}) {
  const { tokens } = useThemeMode();
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <Avatar
      src={resolveMediaUrl(imageUrl)}
      alt={displayName}
      sx={{
        width: size,
        height: size,
        fontSize: Math.max(12, Math.round(size * 0.38)),
        fontWeight: 700,
        bgcolor: tokens.primarySoft,
        color: tokens.primaryDeep,
        border: `1px solid ${tokens.primarySoftBorder}`,
      }}
    >
      {initials || 'G'}
    </Avatar>
  );
}
