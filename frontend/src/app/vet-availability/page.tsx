'use client';

import { AppShell } from '@/components/shared';
import { AvailabilityManager } from '@/components/AvailabilityManager';

export default function VetAvailabilityPage() {
  return (
    <AppShell allowedRoles={['vet']} title="CONSULTATION AVAILABILITY 🕒">
      <AvailabilityManager />
    </AppShell>
  );
}
