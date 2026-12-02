import { guestPhotoPath } from '@/lib/guest-photos';

export function GuestAvatar({ name, photoId }: { name: string; photoId: string | null }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((word) => [...word][0]).join('').toUpperCase();
  return (
    <div className="guest-avatar" aria-hidden="true">
      <span>{initials}</span>
      {photoId && <img src={guestPhotoPath + '/' + photoId} alt="" width={80} height={80} loading="lazy" />}
    </div>
  );
}
