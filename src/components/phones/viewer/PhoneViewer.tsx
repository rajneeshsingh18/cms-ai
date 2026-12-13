'use client';

import { Check, Pause, Play, Rotate3d } from 'lucide-react';
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import PhoneIllustration from '@/components/PhoneIllustration';
import type { ColorOption } from '@/lib/phones/types';
import type { PhoneScene } from './scene';
import {
  angleValueText,
  colorSwatches,
  hasWebGL2,
  loadDecision,
  readSaveData,
  rescueFocus,
  ROTATE_STEP,
  snapDegrees,
  stageLabel,
  statusMessage,
  type LoadSignals,
  type ViewerStatus,
} from './turntable';

export interface PhoneViewerProps {
  /** Full phone name, for labels ("Samsung Galaxy S23 Ultra"). */
  name: string;
  /** Colour options; the first is shown first. May be empty. */
  colors: ColorOption[];
  /** Rear cameras to draw on the back. */
  lensCount: number;
}

/** Any of these on the page counts as the reader taking part (scroll restoration and anchor jumps fire `scroll` too). */
const INTERACTIONS = ['scroll', 'wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * The colour turntable (client). The server renders the static drawing
 * (PhoneIllustration, back view) in a fixed-aspect stage, so the box never
 * shifts. three.js is fetched only from ./scene's dynamic import, once the
 * reader has interacted with the page and the stage is within ~300 px of the
 * viewport (a "Load 3D view" button under Data Saver); the canvas then fades
 * in over the drawing. Without WebGL 2 the drawing stays and the 3D controls
 * never appear; colour radios recolour the drawing either way.
 *
 * Controls: Front/Back, Pause/Play for the idle spin (off under reduced
 * motion), a Rotate slider (the keyboard route), and drag with inertia on the
 * canvas, which keeps vertical swipes for page scrolling. Every control sits
 * over the stage, so nothing below it moves when the 3D view arrives or fails.
 */
export default function PhoneViewer({ name, colors, lensCount }: PhoneViewerProps): React.JSX.Element {
  const id = useId();
  const swatches = useMemo(() => colorSwatches(colors), [colors]);
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState<ViewerStatus>('idle');
  const [wantScene, setWantScene] = useState(false);
  const [requested, setRequested] = useState(false);
  /** The GPU context went after the 3D view was showing. */
  const [lost, setLost] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [message, setMessage] = useState('');

  const swatch = swatches[selected] ?? swatches[0] ?? null;
  const hex = swatch?.hex ?? null;

  const stageRef = useRef<HTMLDivElement>(null);
  /** The stage's image: out of the tab order, but it takes focus from the controls if the 3D view stops. */
  const artRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sliderRef = useRef<HTMLInputElement>(null);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const loadButtonRef = useRef<HTMLButtonElement>(null);
  const sceneRef = useRef<PhoneScene | null>(null);
  const hexRef = useRef<string | null>(hex);
  const reducedRef = useRef(false);
  const angleRef = useRef(0);
  const focusSliderRef = useRef(false);

  useEffect(() => {
    hexRef.current = hex;
  }, [hex]);

  /** Mirrors the model's angle into the slider and its readout directly: no re-render per frame. */
  const syncAngle = useCallback((degrees: number, force = false): void => {
    const value = snapDegrees(degrees);
    if (value === angleRef.current && !force) return;
    angleRef.current = value;
    const slider = sliderRef.current;
    if (slider) {
      // 360 and 0 are the same angle: a slider parked at its right end stays there.
      if (snapDegrees(Number(slider.value)) !== value) slider.value = String(value);
      slider.setAttribute('aria-valuetext', angleValueText(value));
    }
    if (readoutRef.current) readoutRef.current.textContent = `${value}°`;
  }, []);

  // Reduced motion, followed live: no idle spin by default, no inertia, instant turns.
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = (): void => {
      reducedRef.current = query.matches;
      sceneRef.current?.setReducedMotion(query.matches);
      if (query.matches) setPlaying(false);
    };
    apply();
    query.addEventListener('change', apply);
    return () => query.removeEventListener('change', apply);
  }, []);

  // Decides when three.js may load. Never on page load: only after the reader
  // interacts and the stage comes near, so Lighthouse and readers who never
  // scroll this far never fetch it.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const hasObserver = 'IntersectionObserver' in window;
    const signals: LoadSignals = {
      webgl: hasWebGL2(window),
      saveData: readSaveData(navigator) || window.matchMedia('(prefers-reduced-data: reduce)').matches,
      requested: false,
      interacted: false,
      near: !hasObserver,
    };
    const first = loadDecision(signals);
    if (first === 'unavailable' || first === 'ask') {
      setStatus(first);
      return;
    }

    let observer: IntersectionObserver | null = null;
    function removeInteraction(): void {
      for (const type of INTERACTIONS) window.removeEventListener(type, onInteract);
    }
    function stop(): void {
      observer?.disconnect();
      removeInteraction();
    }
    function check(): void {
      if (loadDecision(signals) !== 'load') return;
      stop();
      setWantScene(true);
      setStatus('loading');
    }
    function onInteract(): void {
      signals.interacted = true;
      removeInteraction();
      check();
    }

    for (const type of INTERACTIONS) window.addEventListener(type, onInteract, { passive: true });
    if (hasObserver) {
      observer = new IntersectionObserver(
        (entries) => {
          signals.near = entries.some((entry) => entry.isIntersecting);
          check();
        },
        { rootMargin: '300px 0px' },
      );
      observer.observe(stage);
    }
    return stop;
  }, []);

  // Loads and mounts the scene. StrictMode and Fast Refresh run this twice:
  // the abort makes the first mount free everything it made.
  useEffect(() => {
    if (!wantScene) return;
    const host = hostRef.current;
    const frame = frameRef.current;
    if (!host || !frame) return;
    const controller = new AbortController();
    let mounted: PhoneScene | null = null;

    import('./scene')
      .then(({ mountPhoneScene }) =>
        mountPhoneScene({
          host,
          frame,
          colorHex: hexRef.current,
          lensCount,
          reducedMotion: reducedRef.current,
          signal: controller.signal,
          onAngle: (degrees) => syncAngle(degrees),
          onDragStart: () => setPlaying(false),
          onContextLost: () => {
            // Lost once showing: the controls unmount next, so a focused one first hands focus to the
            // stage, which stays. (Lost while loading, the mount rejects and the drawing just stays.)
            // The stage is focusable only from here on: earlier, a click on it would take focus and a key
            // press could then draw a focus ring around the whole stage.
            if (mounted) {
              if (artRef.current) artRef.current.tabIndex = -1;
              rescueFocus(stageRef.current, document.activeElement, artRef.current);
              setLost(true);
            }
            mounted?.dispose();
            if (sceneRef.current === mounted) sceneRef.current = null;
            setStatus('unavailable');
          },
        }),
      )
      .then((scene) => {
        if (controller.signal.aborted) {
          scene.dispose();
          return;
        }
        mounted = scene;
        sceneRef.current = scene;
        // The Load button is about to unmount: if it had focus, focus continues on the Rotate slider.
        focusSliderRef.current = loadButtonRef.current !== null && document.activeElement === loadButtonRef.current;
        setStatus('ready');
        setPlaying(!reducedRef.current);
      })
      .catch(() => {
        // No WebGL 2, a software-only GPU, or the chunk failed to load: keep the drawing.
        if (!controller.signal.aborted) setStatus('unavailable');
      });

    return () => {
      controller.abort();
      mounted?.dispose();
      if (sceneRef.current === mounted) sceneRef.current = null;
    };
  }, [wantScene, lensCount, syncAngle]);

  useEffect(() => {
    if (status === 'ready') sceneRef.current?.setColor(hex);
  }, [hex, status]);

  useEffect(() => {
    sceneRef.current?.setAutoRotate(status === 'ready' && playing);
  }, [playing, status]);

  useEffect(() => {
    if (status === 'ready') {
      syncAngle(angleRef.current, true);
      if (focusSliderRef.current) {
        focusSliderRef.current = false;
        sliderRef.current?.focus();
      }
    }
    const announcement = statusMessage(status, requested, lost);
    if (announcement) setMessage(announcement);
  }, [status, requested, lost, syncAngle]);

  const selectColour = (index: number): void => {
    setSelected(index);
    const next = swatches[index];
    if (next) setMessage(`Showing ${next.name}.`);
  };

  const requestLoad = (): void => {
    if (status !== 'ask') return;
    setRequested(true);
    setWantScene(true);
    setStatus('loading');
    setMessage('Loading the 3D view.');
  };

  const turnTo = (degrees: number): void => {
    setPlaying(false);
    sceneRef.current?.setAngle(degrees, true);
  };

  const onRotate = (event: React.ChangeEvent<HTMLInputElement>): void => {
    setPlaying(false);
    sceneRef.current?.setAngle(Number(event.currentTarget.value), false);
  };

  const showLoadButton = requested ? status !== 'ready' : status === 'ask';
  const loadText =
    status === 'ask' ? 'Load 3D view' : status === 'loading' ? 'Loading 3D view…' : '3D view not available';

  return (
    <div className="mx-auto w-full max-w-xl">
      <div
        ref={stageRef}
        data-state={status}
        className="pv-stage relative isolate aspect-[4/5] w-full overflow-hidden rounded-screen border border-hairline select-none sm:aspect-[6/5]"
      >
        <div
          ref={artRef}
          role="img"
          aria-label={stageLabel(name, swatch?.name ?? null)}
          tabIndex={lost ? -1 : undefined}
          className="absolute inset-0 rounded-[inherit] focus-visible:outline-offset-[-3px]"
        >
          <div className="absolute inset-x-0 top-[15%] bottom-[16%]">
            <div ref={frameRef} className="relative mx-auto aspect-[1/2] h-full">
              <span aria-hidden="true" className="pv-floor absolute inset-x-[4%] -bottom-[4%] h-[8%] rounded-[50%]" />
              <PhoneIllustration
                view="back"
                colorHex={hex ?? undefined}
                lensCount={lensCount}
                className="pv-art relative block h-full w-full"
              />
            </div>
          </div>
          <div ref={hostRef} className="pv-canvas absolute inset-0" />
        </div>

        {status === 'ready' ? (
          <div role="group" aria-label="3D view controls" className="pv-overlay pointer-events-none absolute inset-3">
            <div className="pointer-events-auto absolute top-0 left-0 flex h-11 rounded-full bg-paper shadow-sm ring-1 ring-hairline">
              <button
                type="button"
                onClick={() => turnTo(180)}
                className="rounded-l-full pr-3.5 pl-4 text-sm font-semibold text-graphite transition-colors hover:bg-glass"
              >
                Front
              </button>
              <span aria-hidden="true" className="my-3 w-px bg-hairline" />
              <button
                type="button"
                onClick={() => turnTo(0)}
                className="rounded-r-full pr-4 pl-3.5 text-sm font-semibold text-graphite transition-colors hover:bg-glass"
              >
                Back
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
              className="pointer-events-auto absolute top-0 right-0 inline-flex h-11 items-center gap-2 rounded-full bg-paper pr-4 pl-3.5 text-sm font-semibold text-graphite shadow-sm ring-1 ring-hairline transition-colors hover:bg-glass"
            >
              {playing ? (
                <Pause aria-hidden="true" className="size-4" />
              ) : (
                <Play aria-hidden="true" className="size-4" />
              )}
              {playing ? 'Pause' : 'Play'}
              <span className="sr-only"> rotation</span>
            </button>
            <div className="pointer-events-auto absolute inset-x-0 bottom-0 mx-auto flex h-12 max-w-sm items-center gap-3 rounded-full bg-paper pr-4 pl-5 shadow-sm ring-1 ring-hairline">
              <label htmlFor={`${id}-rotate`} className="text-sm font-semibold text-graphite">
                Rotate
              </label>
              <input
                ref={sliderRef}
                id={`${id}-rotate`}
                type="range"
                min={0}
                max={360}
                step={ROTATE_STEP}
                defaultValue={0}
                onChange={onRotate}
                onFocus={() => setPlaying(false)}
                className="h-11 min-w-0 flex-1 cursor-pointer accent-graphite"
              />
              <span ref={readoutRef} aria-hidden="true" className="w-[4ch] text-right text-sm text-steel tabular-nums">
                0°
              </span>
            </div>
          </div>
        ) : null}

        {showLoadButton ? (
          <div className="pv-overlay absolute inset-x-3 bottom-3 flex justify-center">
            <button
              ref={loadButtonRef}
              type="button"
              onClick={requestLoad}
              aria-disabled={status === 'ask' ? undefined : true}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-paper px-5 text-sm font-semibold text-graphite shadow-sm ring-1 ring-control transition-colors hover:ring-graphite aria-disabled:cursor-default aria-disabled:text-steel aria-disabled:ring-hairline"
            >
              <Rotate3d aria-hidden="true" className="size-4" />
              {loadText}
            </button>
          </div>
        ) : null}
      </div>

      <p className="mt-3 text-sm text-pretty text-steel">
        {swatches.length > 0 ? 'Colour preview on a generic phone model.' : 'A generic phone model.'} The real {name}{' '}
        may look different.
      </p>

      {swatches.length > 1 ? (
        // Radios work only with JavaScript, so without it the page's own colour list stands alone.
        <div className="mt-5 hidden js:block">
          <p id={`${id}-colour`} className="text-sm font-semibold text-graphite">
            Colour
          </p>
          <div role="radiogroup" aria-labelledby={`${id}-colour`} className="mt-2.5 flex flex-wrap gap-2">
            {swatches.map((option, index) => (
              <label
                key={index}
                className="group/swatch relative inline-flex min-h-11 cursor-pointer items-center gap-2.5 rounded-full border border-hairline bg-paper py-1.5 pr-4 pl-1.5 text-sm font-semibold text-graphite transition-colors hover:border-control has-checked:border-graphite has-checked:ring-1 has-checked:ring-graphite has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-graphite"
              >
                <input
                  type="radio"
                  name={`${id}-colours`}
                  value={index}
                  checked={index === selected}
                  onChange={() => selectColour(index)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className="grid size-8 shrink-0 place-items-center rounded-full ring-1 ring-graphite/15 ring-inset"
                  style={{ backgroundColor: option.hex, color: option.ink }}
                >
                  <Check strokeWidth={3} className="size-4 opacity-0 group-has-checked/swatch:opacity-100" />
                </span>
                {option.name}
              </label>
            ))}
          </div>
        </div>
      ) : swatch ? (
        <p className="mt-5 flex items-center gap-2.5 text-sm text-steel">
          <span
            aria-hidden="true"
            className="size-5 shrink-0 rounded-full ring-1 ring-graphite/15 ring-inset"
            style={{ backgroundColor: swatch.hex }}
          />
          <span>
            Colour: <span className="font-semibold text-graphite">{swatch.name}</span>
          </span>
        </p>
      ) : null}

      <p aria-live="polite" aria-atomic="true" className="sr-only">
        {message}
      </p>
    </div>
  );
}
