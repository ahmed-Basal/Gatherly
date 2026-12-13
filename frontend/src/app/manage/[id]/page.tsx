'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Container, Skeleton } from '@mui/material';
import { apiClient, ApiEnvelope } from '@/core/api/apiClient';
import { ActivityItem } from '@/core/api/types';
import { ActivityForm } from '@/modules/activities/ActivityForm';

export default function ManageActivityPage() {
  const { id } = useParams<{ id: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ['activity', id],
    queryFn: async () => {
      const res = await apiClient.get<ApiEnvelope<ActivityItem>>(`/activities/${id}`);
      return res.data.data;
    },
  });

  if (isLoading || !data) {
    return (
      <Container maxWidth="md" sx={{ py: 5 }}>
        <Skeleton variant="rounded" height={420} sx={{ borderRadius: 4 }} />
      </Container>
    );
  }

  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <ActivityForm existing={data} />
    </Container>
  );
}
