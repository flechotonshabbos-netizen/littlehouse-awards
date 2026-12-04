'use client';

import { domAnimation, LazyMotion, MotionConfig, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import type { ReactNode } from 'react';

export function SiteMotion({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>{children}</LazyMotion>
    </MotionConfig>
  );
}

type RevealProps = {
  as?: 'article' | 'li' | 'span';
  children: ReactNode;
  className?: string;
  id?: string;
  order?: number;
  effect?: 'podium';
};

export function Reveal({ as = 'article', children, className, id, order = 0, effect }: RevealProps) {
  const reduced = useReducedMotion();
  const Element = m[as];
  const podium = effect === 'podium';

  return (
    <Element
      id={id}
      className={className}
      initial={false}
      whileInView={reduced ? undefined : podium
        ? { opacity: [0.65, 1], y: [26, -3, 0], scale: [0.96, 1.015, 1] }
        : { opacity: [0.82, 1], y: [12, 0] }}
      viewport={{ once: true }}
      transition={{ duration: podium ? 0.82 : 0.58, ease: [0.22, 1, 0.36, 1], delay: Math.min(order, 3) * (podium ? 0.2 : 0.08) }}
    >
      {children}
    </Element>
  );
}

export function ResultsLights() {
  const reduced = useReducedMotion();

  return (
    <m.div
      aria-hidden="true"
      className="results-lights"
      initial={false}
      animate={reduced ? { x: 0, y: 0, opacity: 1 } : { x: ['-6%', '7%'], y: ['3%', '-4%'], opacity: [0.56, 1] }}
      transition={reduced ? { duration: 0 } : { duration: 14, ease: 'easeInOut', repeat: Infinity, repeatType: 'mirror' }}
    />
  );
}

export function HeroTitle({ id, lead, accent }: { id: string; lead: string; accent: string }) {
  return (
    <h1 id={id}>
      <Reveal as="span" className="hero-title-part">{lead}</Reveal>{' '}
      <em><Reveal as="span" className="hero-title-part" order={2}>{accent}</Reveal></em>
    </h1>
  );
}
