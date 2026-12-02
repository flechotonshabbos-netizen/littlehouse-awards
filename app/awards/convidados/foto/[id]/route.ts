import { downloadGuestPhoto } from '@/lib/avatars';
import { getSessionHash } from '@/lib/backend';
import { guestIdPattern } from '@/lib/guest-photos';

export const runtime = 'nodejs';

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const session = await getSessionHash();
  if (!session || !guestIdPattern.test(id)) return new Response(null, { status: 404 });
  const file = await downloadGuestPhoto(session, id).catch(() => null);
  if (!file) return new Response(null, { status: 404 });

  return new Response(file, {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
