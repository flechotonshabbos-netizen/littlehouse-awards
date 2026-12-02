import { guestPhotoPath } from '@/lib/guest-photos';

export function GuestAvatar({ name, photoId, compact = false }: { name: string; photoId: string | null; compact?: boolean }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase();
  const size = compact ? 32 : 80;
  return (
    <span className={'guest-avatar' + (compact ? ' guest-avatar-compact' : '')} aria-hidden="true">
      <span>{initials}</span>
      {photoId && <img src={guestPhotoPath + '/' + photoId} alt="" width={size} height={size} loading="lazy" />}
    </span>
  );
}
