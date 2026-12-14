'use client';

import React, { useMemo, useState } from 'react';
import { Box, IconButton, Stack, Typography } from '@mui/material';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { useThemeMode } from '@/theme/ThemeModeProvider';

const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export function MiniCalendar({
  selectedDate,
  onSelectDate,
}: {
  selectedDate: string;
  onSelectDate: (isoDate: string) => void;
}) {
  const { tokens } = useThemeMode();
  const activeDate = selectedDate ? new Date(selectedDate) : null;
  const [cursor, setCursor] = useState<Date>(activeDate || new Date());

  const days = useMemo(() => {
    const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [cursor]);

  return (
    <Box>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
        <CalendarTodayOutlinedIcon sx={{ fontSize: 17, color: tokens.teal }} />
        <Typography variant="subtitle2" fontWeight={700} sx={{ color: tokens.teal }}>
          Select date
        </Typography>
      </Stack>

      <Box
        sx={{
          p: 1.75,
          borderRadius: 3,
          bgcolor: tokens.surfaceSubtle,
          border: `1px solid ${tokens.border}`,
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
          <IconButton size="small" aria-label="Previous month" onClick={() => setCursor((d) => subMonths(d, 1))}>
            <ChevronLeftRoundedIcon fontSize="small" />
          </IconButton>
          <Typography variant="body2" fontWeight={700}>
            {format(cursor, 'MMMM yyyy')}
          </Typography>
          <IconButton size="small" aria-label="Next month" onClick={() => setCursor((d) => addMonths(d, 1))}>
            <ChevronRightRoundedIcon fontSize="small" />
          </IconButton>
        </Stack>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5, mb: 0.75 }}>
          {WEEKDAYS.map((day) => (
            <Typography
              key={day}
              variant="caption"
              sx={{
                textAlign: 'center',
                fontSize: '0.65rem',
                fontWeight: 700,
                color: tokens.textMuted,
              }}
            >
              {day}
            </Typography>
          ))}
        </Box>

        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
          {days.map((day) => {
            const inMonth = isSameMonth(day, cursor);
            const isSelected = Boolean(activeDate && isSameDay(day, activeDate));
            const isToday = isSameDay(day, new Date());

            return (
              <Box
                key={day.toISOString()}
                component="button"
                type="button"
                onClick={() => {
                  if (isSelected) {
                    onSelectDate('');
                  } else {
                    onSelectDate(format(day, 'yyyy-MM-dd'));
                  }
                }}
                sx={{
                  border: isToday && !isSelected ? `1px solid ${tokens.primary}` : '1px solid transparent',
                  borderRadius: 1.75,
                  py: 0.6,
                  cursor: 'pointer',
                  fontSize: '0.78rem',
                  fontWeight: isSelected ? 800 : 500,
                  fontFamily: 'inherit',
                  bgcolor: isSelected ? tokens.primary : 'transparent',
                  color: isSelected
                    ? '#FFFFFF'
                    : inMonth
                      ? tokens.textPrimary
                      : tokens.textMuted,
                  opacity: inMonth ? 1 : 0.42,
                  '&:hover': {
                    bgcolor: isSelected ? tokens.primaryHover : tokens.surfaceHover,
                  },
                }}
              >
                {format(day, 'd')}
              </Box>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}
