import 'server-only';

const fortaleza = 'America/Fortaleza';

const scheduleFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeStyle: 'short',
  timeZone: fortaleza,
});

const ceremonyFormatter = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

const inputFormatter = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: fortaleza,
});

export function formatScheduleTime(value: string) {
  return scheduleFormatter.format(new Date(value));
}

export function formatCeremonyDate(value: string) {
  return ceremonyFormatter.format(new Date(value + 'T12:00:00Z'));
}

export function toScheduleInput(value: string) {
  const parts = Object.fromEntries(inputFormatter.formatToParts(new Date(value))
    .map(({ type, value }) => [type, value]));
  return parts.year + '-' + parts.month + '-' + parts.day + 'T' + parts.hour + ':' + parts.minute;
}

export function isCalendarDate(value: FormDataEntryValue | null): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const parsed = new Date(value + 'T12:00:00Z');
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isScheduleInput(value: FormDataEntryValue): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
    && isCalendarDate(value.slice(0, 10));
}
