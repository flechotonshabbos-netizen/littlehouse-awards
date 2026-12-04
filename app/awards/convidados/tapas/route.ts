import { isAwardsSameOrigin } from '@/lib/awards-request';
import { callAwards, getSessionHash } from '@/lib/backend';
import { readGuestSlapBatch, slapIntervalMs } from '@/lib/guest-slaps';

export const runtime = 'nodejs';

const maxPayloadBytes = 4_096;
const maxTrackedSessions = 2_048;
const nextRequest = new Map<string, { until: number; busy: boolean }>();

function reply(body: object, status: number, headers?: Record<string, string>) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });
}

function limited(waitMs: number) {
  return reply({ error: 'Aguarde para enviar o próximo lote.' }, 429, {
    'Retry-After': String(Math.max(1, Math.ceil(waitMs / 1000))),
  });
}

async function readPayload(request: Request) {
  if (Number(request.headers.get('content-length')) > maxPayloadBytes) return { oversized: true };
  if (!request.body) return {};

  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxPayloadBytes) {
        void reader.cancel().catch(() => {});
        return { oversized: true };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { batch: readGuestSlapBatch(JSON.parse(text + decoder.decode())) };
  } catch {
    return {};
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  if (!isAwardsSameOrigin(request)) return reply({ error: 'Envie tapas pela página de Convidados.' }, 403);
  const session = await getSessionHash();
  if (!session) return reply({ error: 'Entre com seu convite para enviar tapas.' }, 401);
  if (request.headers.get('content-type')?.split(';', 1)[0] !== 'application/json') {
    return reply({ error: 'Lote de tapas inválido.' }, 415);
  }

  const { batch, oversized } = await readPayload(request);
  if (oversized) return reply({ error: 'Lote de tapas muito grande.' }, 413);
  if (!batch) return reply({ error: 'Lote de tapas inválido.' }, 400);

  const previous = nextRequest.get(session);
  const now = Date.now();
  if (previous?.busy || (previous && previous.until > now)) return limited((previous?.until ?? now) - now);
  nextRequest.delete(session);
  if (nextRequest.size >= maxTrackedSessions) {
    const oldest = nextRequest.keys().next();
    if (!oldest.done) nextRequest.delete(oldest.value);
  }
  const current = { until: now + slapIntervalMs, busy: true };
  nextRequest.set(session, current);

  try {
    const result = await callAwards('awards_send_guest_slaps', {
      p_session_hash: session,
      p_viewer_id: batch.viewerId,
      p_batch_id: batch.batchId,
      p_taps: batch.taps,
    });
    if (result.status === 'unauthorized') return reply({ error: 'Entre com seu convite para enviar tapas.' }, 401);
    if (result.status === 'limited') return limited(result.retryAfterMs);
    if ('totals' in result) return reply({ totals: result.totals ?? [] }, 200);
    return reply({ error: 'Lote de tapas inválido.' }, 400);
  } catch {
    return reply({ error: 'O envio de tapas está temporariamente indisponível.' }, 503);
  } finally {
    current.busy = false;
  }
}
