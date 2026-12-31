import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { callAwards, getSessionHash } from '@/lib/backend';

export const runtime = 'nodejs';

// Música de fundo da apresentação: para convidados com sessão válida
// ou, depois da revelação, para quem assiste à apresentação pública.
const musicPath = path.join(process.cwd(), 'media', 'musica-cerimonia.mp3');
let cached: Buffer | null = null;

async function canListen() {
  const session = await getSessionHash();
  if (session) {
    const valid = await callAwards('awards_tutorial_seen', { p_session_hash: session }).catch(() => null);
    if (valid !== null) return true;
  }
  const schedule = await callAwards('awards_public_schedule', {}).catch(() => null);
  return Boolean(schedule && Date.now() >= Date.parse(schedule.revealAt));
}

export async function GET(request: Request) {
  if (!await canListen()) return new Response(null, { status: 404 });

  cached ??= await readFile(musicPath).catch(() => null);
  if (!cached) return new Response(null, { status: 404 });
  const file = cached;
  const size = file.length;
  const headers = {
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=86400',
    'X-Content-Type-Options': 'nosniff',
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
    if (start > end || start >= size) {
      return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
    }
    return new Response(new Uint8Array(file.subarray(start, end + 1)), {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) },
    });
  }
  return new Response(new Uint8Array(file), { headers: { ...headers, 'Content-Length': String(size) } });
}
