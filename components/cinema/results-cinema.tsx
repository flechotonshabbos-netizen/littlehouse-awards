'use client';

import { Maximize2, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import './cinema.css';
import { makeProgress, SceneProvider } from '@/components/cinema/scene-context';
import type { SceneApi } from '@/components/cinema/scene-context';
import { ActionsBoardScene } from '@/components/cinema/scenes/actions-board-scene';
import { ActionsScene } from '@/components/cinema/scenes/actions-scene';
import { DuelsScene } from '@/components/cinema/scenes/duels-scene';
import { EmojiAwardsScene } from '@/components/cinema/scenes/emoji-awards-scene';
import { FinaleScene } from '@/components/cinema/scenes/finale-scene';
import { HeartRaceScene } from '@/components/cinema/scenes/heart-race-scene';
import { HouseScene } from '@/components/cinema/scenes/house-scene';
import { IntroScene } from '@/components/cinema/scenes/intro-scene';
import { MostVotedScene } from '@/components/cinema/scenes/most-voted-scene';
import { QueridoBoardScene } from '@/components/cinema/scenes/querido-board-scene';
import { QueridoPodiumScene } from '@/components/cinema/scenes/querido-podium-scene';
import { QueridometroScene } from '@/components/cinema/scenes/queridometro-scene';
import { StatsScene } from '@/components/cinema/scenes/stats-scene';
import { ThemesScene } from '@/components/cinema/scenes/themes-scene';
import { CinemaAudio } from '@/lib/cinema-audio';
import { FxEngine } from '@/lib/cinema-fx';
import { clamp01 } from '@/lib/cinema-math';
import { buildScenes } from '@/lib/cinema-timeline';
import type { CinemaData, SceneId } from '@/lib/cinema-timeline';
import type { AwardsResults, CinemaSocial, Duel, QueridometroTotal } from '@/lib/types';

const unlockKey = 'littlehouse-cinema-unlocked-v1';
const musicPath = '/awards/resultados/musica';
const sceneViews: Record<SceneId, () => ReactNode> = {
  intro: () => <IntroScene />,
  stats: () => <StatsScene />,
  house: () => <HouseScene />,
  mostVoted: () => <MostVotedScene />,
  themes: () => <ThemesScene />,
  queridometro: () => <QueridometroScene />,
  heartRace: () => <HeartRaceScene />,
  queridoPodium: () => <QueridoPodiumScene />,
  emojiAwards: () => <EmojiAwardsScene />,
  queridoBoard: () => <QueridoBoardScene />,
  actions: () => <ActionsScene />,
  actionsBoard: () => <ActionsBoardScene />,
  duels: () => <DuelsScene />,
  finale: () => <FinaleScene />,
};

type Props = {
  dashboard: Pick<AwardsResults, 'ranking' | 'mostVoted' | 'results'>;
  duels?: Duel[];
  queridometro?: QueridometroTotal[];
  social?: CinemaSocial | null;
  ceremonyLabel?: string;
  simulated?: boolean;
  children: ReactNode;
};

export function ResultsCinema({ dashboard, duels = [], queridometro = [], social = null, ceremonyLabel, simulated = false, children }: Props) {
  const reduced = useReducedMotion() ?? false;
  const data = useMemo<CinemaData>(() => ({
    ranking: dashboard.ranking, mostVoted: dashboard.mostVoted, results: dashboard.results,
    duels, queridometro, social, ceremonyLabel, simulated,
  }), [dashboard, duels, queridometro, social, ceremonyLabel, simulated]);
  const scenes = useMemo(() => buildScenes(data), [data]);
  const lastRequired = scenes.findIndex((scene) => scene.id === 'mostVoted');

  const [fx] = useState(() => new FxEngine());
  const [audio] = useState(() => new CinemaAudio());
  const [stage, setStage] = useState<'idle' | 'playing' | 'done'>('idle');
  const [sceneIndex, setSceneIndex] = useState(0);
  const [t, setT] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [musicOn, setMusicOn] = useState(false);
  const [storedUnlock, setStoredUnlock] = useState(false);
  const [rehearsal, setRehearsal] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [cursorHidden, setCursorHidden] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const clock = useRef({ t: 0, index: 0 });
  const cursorTimer = useRef<number>(undefined);

  const unlocked = storedUnlock || rehearsal || sceneIndex > lastRequired;

  useEffect(() => {
    if (!simulated) setStoredUnlock(localStorage.getItem(unlockKey) === '1');
  }, [simulated]);

  useEffect(() => {
    if (sceneIndex > lastRequired && stage === 'playing' && !simulated) {
      try { localStorage.setItem(unlockKey, '1'); } catch { /* sem armazenamento */ }
      setStoredUnlock(true);
    }
  }, [sceneIndex, lastRequired, stage, simulated]);

  useEffect(() => {
    fx.enabled = !reduced;
    fx.onShake = (power) => {
      root.current?.animate(
        Array.from({ length: 9 }, (_, step) => {
          const decay = (1 - step / 9) * power;
          return { transform: `translate(${(Math.random() - 0.5) * 22 * decay}px, ${(Math.random() - 0.5) * 22 * decay}px)` };
        }).concat([{ transform: 'none' }]),
        { duration: 520, easing: 'ease-out' },
      );
    };
    fx.onFlash = (power) => {
      flash.current?.animate([{ opacity: Math.min(0.9, 0.55 * power) }, { opacity: 0 }], { duration: 650, easing: 'ease-out' });
    };
  }, [fx, reduced]);

  useEffect(() => {
    if (stage !== 'playing' || !canvas.current) return;
    return fx.attach(canvas.current);
  }, [fx, stage]);

  useEffect(() => {
    fx.paused = paused;
  }, [fx, paused]);

  const goTo = useCallback((index: number) => {
    clock.current = { t: 0, index };
    fx.clear();
    setSceneIndex(index);
    setT(0);
  }, [fx]);

  // Relógio da apresentação: cada cena é uma função do tempo, então pausar é só parar o relógio.
  useEffect(() => {
    if (stage !== 'playing' || paused) return;
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const state = clock.current;
      state.t += dt;
      const duration = scenes[state.index]?.duration ?? Infinity;
      if (state.t >= duration && state.index < scenes.length - 1) {
        goTo(state.index + 1);
        return;
      }
      setT(state.t);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [stage, paused, scenes, goTo]);

  const leave = useCallback(() => {
    // A música continua de fundo nos resultados; se estava pausado, volta a tocar.
    audio.resume();
    fx.clear();
    setStage('done');
    setPaused(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
  }, [audio, fx]);

  const start = useCallback(async () => {
    await audio.start();
    audio.setMuted(muted);
    audio.startMusic(musicPath);
    setMusicOn(true);
    clock.current = { t: 0, index: 0 };
    setSceneIndex(0);
    setT(0);
    setPaused(false);
    setStage('playing');
    try { await root.current?.requestFullscreen?.(); } catch { /* o navegador pode recusar */ }
  }, [audio, muted]);

  const togglePause = useCallback(() => {
    setPaused((current) => {
      if (current) audio.resume(); else audio.pause();
      return !current;
    });
  }, [audio]);

  const toggleMute = useCallback(() => {
    setMuted((current) => {
      audio.setMuted(!current);
      return !current;
    });
  }, [audio]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void root.current?.requestFullscreen?.().catch(() => {});
  }, []);

  const next = useCallback(() => {
    if (unlocked && clock.current.index < scenes.length - 1) goTo(clock.current.index + 1);
  }, [unlocked, scenes.length, goTo]);
  const previous = useCallback(() => {
    if (unlocked) goTo(Math.max(0, clock.current.index - (clock.current.t > 2 ? 0 : 1)));
  }, [unlocked, goTo]);

  useEffect(() => {
    if (stage !== 'playing') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA'].includes(event.target.tagName)) return;
      if (event.code === 'Space') { event.preventDefault(); togglePause(); }
      else if (event.key === 'ArrowRight') next();
      else if (event.key === 'ArrowLeft') previous();
      else if (event.key.toLowerCase() === 'f') toggleFullscreen();
      else if (event.key.toLowerCase() === 'm') toggleMute();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, togglePause, next, previous, toggleFullscreen, toggleMute]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === root.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (stage !== 'playing') return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock?.request('screen').then((sentinel) => { lock = sentinel; }).catch(() => {});
    return () => { void lock?.release().catch(() => {}); };
  }, [stage]);

  useEffect(() => () => {
    audio.stopAll();
  }, [audio]);

  const hudTimer = useRef<number | undefined>(undefined);
  const [hudOn, setHudOn] = useState(false);
  function tapHud(event: React.PointerEvent) {
    // Celular deitado: o toque mostra os controles por alguns segundos.
    if (event.pointerType !== 'touch' || (event.target as HTMLElement).closest('.cin-hud')) return;
    setHudOn(true);
    window.clearTimeout(hudTimer.current);
    hudTimer.current = window.setTimeout(() => setHudOn(false), 4500);
  }

  function wakeCursor() {
    setCursorHidden(false);
    window.clearTimeout(cursorTimer.current);
    cursorTimer.current = window.setTimeout(() => setCursorHidden(true), 2600);
  }

  const finish = useCallback(() => leave(), [leave]);
  const scene = scenes[sceneIndex];
  const api = useMemo<SceneApi>(() => ({
    t, fx, audio, reduced, data, finish, p: makeProgress(t, reduced),
  }), [t, fx, audio, reduced, data, finish]);

  if (stage === 'done') {
    return (
      <>
        <div className="cin-replay">
          {musicOn && (
            <button type="button" className="button button-quiet" onClick={toggleMute}>
              {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />} {muted ? 'Ligar música' : 'Desligar música'}
            </button>
          )}
          <button type="button" className="button button-outline" onClick={() => setStage('idle')}>
            <RotateCcw size={16} aria-hidden="true" /> Rever apresentação
          </button>
        </div>
        {children}
      </>
    );
  }

  const fadeIn = clamp01(t / 0.5);
  const fadeOut = Number.isFinite(scene.duration) ? clamp01((scene.duration - t) / 0.5) : 1;

  return (
    <div ref={root} className={'cin-root' + (fullscreen ? ' cin-fullscreen' : '') + (cursorHidden && stage === 'playing' ? ' cin-nocursor' : '') + (hudOn ? ' cin-hud-on' : '')}
      onPointerMove={wakeCursor} onPointerDown={tapHud}>
      {stage === 'idle' ? (
        <div className="cin-start">
          <img src="/trofeu.webp" alt="" />
          <p className="eyebrow">{simulated ? 'Ensaio com dados fictícios' : 'Little House Awards 2026'}</p>
          <h1>A noite dos resultados</h1>
          <p className="muted">Ligue o som e, se estiver projetando, use a tela cheia.<span className="cin-keys"> Espaço pausa, F tela cheia e M muda o som.</span></p>
          <div className="cin-start-actions">
            <button type="button" className="button button-gold cin-start-button" onClick={() => void start()}>
              <Play size={18} aria-hidden="true" /> Iniciar cerimônia
            </button>
            <button type="button" className="button button-quiet" onClick={() => window.history.back()}>Voltar</button>
            {storedUnlock && (
              <button type="button" className="button button-quiet" onClick={() => setStage('done')}>Ir direto para os resultados</button>
            )}
          </div>
          {simulated && (
            <label className="cin-rehearsal">
              <input type="checkbox" checked={rehearsal} onChange={(event) => setRehearsal(event.target.checked)} />
              Modo ensaio: liberar pular e navegar entre cenas
            </label>
          )}
        </div>
      ) : (
        <>
          <canvas ref={canvas} className="cin-canvas" aria-hidden="true" />
          <div className="cin-flash" ref={flash} aria-hidden="true" />
          <div className="cin-vignette" aria-hidden="true" />
          <div className="cin-scene-wrap" style={{ opacity: Math.min(fadeIn, fadeOut) }} aria-live="off">
            <SceneProvider value={api} key={scene.id}>{sceneViews[scene.id]()}</SceneProvider>
          </div>

          {paused && <div className="cin-paused" role="status"><Pause size={40} aria-hidden="true" /> Pausado</div>}

          <div className="cin-hud">
            <ol className="cin-progress" aria-label="Progresso da apresentação">
              {scenes.map((entry, index) => (
                <li key={entry.id}>
                  <i style={{ width: (index < sceneIndex ? 1 : index === sceneIndex && Number.isFinite(entry.duration) ? clamp01(t / entry.duration) : index === sceneIndex ? 1 : 0) * 100 + '%' }} />
                </li>
              ))}
            </ol>
            <div className="cin-controls">
              <button type="button" onClick={previous} disabled={!unlocked} aria-label="Cena anterior"><SkipBack size={18} aria-hidden="true" /></button>
              <button type="button" onClick={togglePause} aria-label={paused ? 'Continuar' : 'Pausar'}>
                {paused ? <Play size={18} aria-hidden="true" /> : <Pause size={18} aria-hidden="true" />}
              </button>
              <button type="button" onClick={next} disabled={!unlocked} aria-label="Próxima cena"><SkipForward size={18} aria-hidden="true" /></button>
              <button type="button" onClick={toggleMute} aria-label={muted ? 'Ativar som' : 'Silenciar'}>
                {muted ? <VolumeX size={18} aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />}
              </button>
              {document.fullscreenEnabled && <button type="button" onClick={toggleFullscreen} aria-label="Tela cheia"><Maximize2 size={18} aria-hidden="true" /></button>}
              <button type="button" className="cin-skip" onClick={leave} disabled={!unlocked}
                title={unlocked ? undefined : 'Disponível depois do Ranking da casa e dos Convidados mais votados'}>
                {unlocked ? 'Pular para os resultados' : 'Pular (após o ranking e os mais votados)'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
