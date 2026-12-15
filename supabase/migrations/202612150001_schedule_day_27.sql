-- A cerimônia mudou para o dia 27 de dezembro de 2026 (horário de Fortaleza).
-- Mantém os horários: encerramento às 10h e revelação às 11h.
update awards_private.schedule
set ceremony_date = date '2026-12-27',
    close_at = timestamptz '2026-12-27 10:00:00-03',
    reveal_at = timestamptz '2026-12-27 11:00:00-03';
