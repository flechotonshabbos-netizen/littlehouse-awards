import type { ReactNode } from 'react';
import { GuestSlapProvider } from '@/components/guest-slaps';

export default function AwardsLayout({ children }: { children: ReactNode }) {
  return <GuestSlapProvider>{children}</GuestSlapProvider>;
}
