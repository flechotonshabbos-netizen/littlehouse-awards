import { handleAvatarUpload } from '@/lib/avatars';

export const runtime = 'nodejs';

export function POST(request: Request) {
  return handleAvatarUpload(request, true);
}
