'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { markTutorialSeen } from '@/app/awards/tutorial-actions';
import type { Dashboard } from '@/lib/types';

const guestStep = {
  id: 'tutorial-guests',
  title: 'Convidados',
  description: 'Abra a lista para editar seu perfil. Toque no ícone de mão para dar tapas anônimos nos amigos. Cada perfil mostra o total recebido.',
};

const votingSteps = [
  {
    id: 'tutorial-new-theme',
    title: 'Novo tema',
    description: 'Crie uma categoria, escolha os indicados e adicione opções de texto livre se quiser.',
  },
  {
    id: 'themes-title',
    title: 'Temas da premiação',
    description: 'Vote em uma opção por tema. Para avaliar o tema, a seta para cima (↑) soma 1 ao saldo de relevância e a seta para baixo (↓) subtrai 1. Aperte a mesma seta de novo para retirar seu voto. Esse saldo define o ranking dos temas mais relevantes.',
  },
];

const resultsStep = {
  id: 'ranking-title',
  title: 'Ranking da casa',
  description: 'Veja quem venceu mais temas e confira os resultados por categoria.',
};

type Spotlight = { top: number; left: number; width: number; height: number; placement: 'top' | 'bottom' };

export function AwardsTutorial({ viewerId, seen, phase }: { viewerId: string; seen: boolean; phase: Dashboard['phase'] }) {
  const params = useSearchParams();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [spotlight, setSpotlight] = useState<Spotlight | null>(null);
  const storageKey = 'littlehouse-tutorial:' + viewerId;
  const steps = phase === 'revealed' ? [guestStep, resultsStep]
    : [guestStep, ...votingSteps.filter((step) => phase === 'open' || step.id !== 'tutorial-new-theme')];
  const activeIndex = Math.min(index, steps.length - 1);
  const step = steps[activeIndex];

  useEffect(() => {
    if (seen) return;
    try {
      if (window.localStorage.getItem(storageKey)) {
        void markTutorialSeen();
        return;
      }
    } catch {
      // The server still records completion when browser storage is unavailable.
    }
    setOpen(true);
  }, [seen, storageKey]);

  useEffect(() => {
    if (params.get('tutorial') !== '1') return;
    setIndex(0);
    setOpen(true);
    const url = new URL(window.location.href);
    url.searchParams.delete('tutorial');
    window.history.replaceState(null, '', url);
  }, [params]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const target = document.getElementById(step.id);
    if (!target) {
      setSpotlight(null);
      return;
    }
    target.scrollIntoView({ block: 'center', behavior: 'instant' });

    function measure() {
      if (!target) return;
      const box = target.getBoundingClientRect();
      const top = Math.max(0, box.top - 6);
      const left = Math.max(0, box.left - 6);
      const bottom = Math.min(window.innerHeight, box.bottom + 6);
      const right = Math.min(window.innerWidth, box.right + 6);
      if (bottom <= top || right <= left) {
        setSpotlight(null);
        return;
      }
      setSpotlight({
        top, left, width: right - left, height: bottom - top,
        placement: top > window.innerHeight / 2 ? 'top' : 'bottom',
      });
    }

    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true, capture: true });
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [open, step.id]);

  function dismiss() {
    setOpen(false);
    setIndex(0);
    if (seen) return;
    try {
      window.localStorage.setItem(storageKey, '1');
    } catch {
      // Keep the tutorial dismissible without browser storage.
    }
    void markTutorialSeen();
  }

  return (
    <dialog ref={dialog} className="awards-tour" aria-labelledby="tour-title" aria-describedby="tour-description"
      onCancel={(event) => { event.preventDefault(); dismiss(); }}>
      {spotlight ? (
        <div className="tour-spotlight" aria-hidden="true" style={{
          top: spotlight.top, left: spotlight.left, width: spotlight.width, height: spotlight.height,
        }} />
      ) : <div className="tour-shade" aria-hidden="true" />}
      <section className={'tour-card tour-card-' + (spotlight?.placement ?? 'bottom')}>
        <p className="eyebrow">{activeIndex + 1} de {steps.length}</p>
        <h2 id="tour-title">{step.title}</h2>
        <p id="tour-description" className="muted">{step.description}</p>
        <div className="tour-controls">
          <button className="button button-quiet" type="button" onClick={dismiss}>Pular tutorial</button>
          <div className="tour-navigation">
            {activeIndex > 0 && <button className="button button-outline" type="button" onClick={() => setIndex(activeIndex - 1)}>Voltar</button>}
            <button className="button button-gold" type="button"
              onClick={() => activeIndex < steps.length - 1 ? setIndex(activeIndex + 1) : dismiss()}>
              {activeIndex < steps.length - 1 ? 'Próximo' : 'Concluir'}
            </button>
          </div>
        </div>
      </section>
    </dialog>
  );
}
