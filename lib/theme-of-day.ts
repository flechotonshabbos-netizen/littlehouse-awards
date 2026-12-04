// Escolhe um tema por dia, de forma estável: o mesmo dia sempre resulta no mesmo tema
// e novos temas só o substituem se tiverem a menor pontuação do dia.
function hash(text: string) {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619) >>> 0;
  }
  return value;
}

export function fortalezaDay(now: string) {
  return new Date(Date.parse(now) - 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function themeOfDay(themeIds: string[], now: string) {
  const day = fortalezaDay(now);
  let best: string | null = null;
  let bestScore = Infinity;
  for (const id of themeIds) {
    const score = hash(day + ':' + id);
    if (score < bestScore) {
      best = id;
      bestScore = score;
    }
  }
  return best;
}
