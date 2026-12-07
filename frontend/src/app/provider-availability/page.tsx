'use client';

import React from 'react';
import { AppShell } from '@/components/shared';
import { AvailabilityManager } from '@/components/AvailabilityManager';

export default function ProviderAvailabilityPage() {
  return (
    <AppShell allowedRoles={['provider']} title="Service Staff Availability">
      <AvailabilityManager />
    </AppShell>
  );
}
