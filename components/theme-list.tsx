'use client';

import { useMemo, useState } from 'react';
import { ThemeVote } from '@/components/ballots';
import type { Nominee, Theme } from '@/lib/types';

type Sort = 'relevance' | 'recent';

export function ThemeList({ themes, open, participants }: {
  themes: Theme[]; open: boolean; participants: Nominee[];
}) {
  const [sort, setSort] = useState<Sort>('relevance');
  // O servidor já envia os temas do mais recente para o mais antigo; o sort é estável.
  const sorted = useMemo(
    () => sort === 'recent' ? themes : [...themes].sort((a, b) => b.relevanceScore - a.relevanceScore),
    [themes, sort],
  );

  return (
    <>
      <div className="theme-sort" role="group" aria-label="Ordenar temas">
        <button type="button" className={'button ' + (sort === 'relevance' ? 'button-gold' : 'button-outline')} aria-pressed={sort === 'relevance'} onClick={() => setSort('relevance')}>Mais relevantes</button>
        <button type="button" className={'button ' + (sort === 'recent' ? 'button-gold' : 'button-outline')} aria-pressed={sort === 'recent'} onClick={() => setSort('recent')}>Mais recentes</button>
      </div>
      <div className="theme-grid">
        {sorted.map((theme, index) => (
          <ThemeVote key={theme.id} theme={theme} open={open} order={index % 4} participants={participants} />
        ))}
      </div>
    </>
  );
}
