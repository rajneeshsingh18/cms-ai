import type { gsap as GsapInstance } from 'gsap';
import type { ScrollTrigger as ScrollTriggerClass } from 'gsap/ScrollTrigger';
import { MOTION_SELECTORS } from './contract';
import { formatCountup } from './Countup';
import {
  COUNTUP,
  DRAW,
  GROW,
  HEADER_OFFSET,
  REVEAL,
  STORY_DIM,
  introPlate,
  isBelowViewport,
  plateFromData,
  railProgress,
  readingLine,
  revealStartLine,
  storyCenters,
  storyHalfWindow,
  storyTime,
  type PlateState,
} from './timing';

/**
 * The GSAP half of the phone-page motion layer (ADR-018). ./PhoneMotion.tsx
 * imports this module, gsap and ScrollTrigger together after the reader's
 * first interaction and passes GSAP in, so nothing here loads GSAP itself.
 *
 * Rules it keeps (motion contract, ./contract.ts):
 * - It builds nothing unless (prefers-reduced-motion: no-preference) matches,
 *   and it takes everything back (inline styles, triggers, listeners) when
 *   that changes or the page unmounts.
 * - Only elements that start below the viewport are hidden, with opacity and
 *   transform; anything on screen or already scrolled past is left alone.
 * - Each element plays once and is never re-hidden on the way back up.
 * - A count-up below the viewport is set to zero and counts from the moment
 *   it can be seen: with the entrance of the hidden content around it, or
 *   else as it enters the viewport. A zero never stands on screen.
 *
 * The scroll story (src/components/phones/story/PhoneStory.tsx) is marked up
 * with these attributes:
 *   [data-story]                  the section
 *   [data-story-plate]            the sticky, decorative plate
 *   [data-story-device]           the box that rotates, scales and moves
 *   [data-story-face]             the layers inside it, named by view: a phone's "front" | "back", a laptop's "front" | "side", or "photo"
 *   [data-story-mark="<id>"]      a chapter's overlay, with [data-story-draw] strokes (pathLength 1)
 *   [data-story-chapters]         the <ol> of chapters
 *   [data-story-chapter="<id>"]   a chapter, with data-story-view/-rotate/-scale/-x/-y for its plate pose
 *   [data-story-stat]             a chapter's giant number, dimmed while the chapter is not active
 *   [data-story-tick]             a chapter's marker on the rail
 *   [data-story-rail]             the rail's fill
 * story.css chooses the story layout before first paint and flags it with
 * `--story-mode: 1`; the static layout is never animated.
 */

type Gsap = typeof GsapInstance;
type ScrollTriggerStatic = typeof ScrollTriggerClass;

interface Motion {
  gsap: Gsap;
  ScrollTrigger: ScrollTriggerStatic;
  root: HTMLElement;
  /** Elements already handled once: never hidden again, even after a reduced-motion round trip. */
  done: WeakSet<Element>;
  /** Hidden content waiting for its entrance (for the keyboard-focus safety net). */
  hidden: Map<Element, GSAPTween>;
  /** Count-ups inside hidden content, by that content: they start with its entrance. */
  followers: Map<Element, GSAPTween[]>;
  /** Entrances still waiting for their trigger. */
  queued: Set<GSAPTween>;
  /** Every entrance, to finish before printing. */
  tweens: GSAPTween[];
  cleanups: (() => void)[];
}

interface StoryParts {
  section: HTMLElement;
  list: HTMLElement;
  plate: HTMLElement;
  device: HTMLElement;
  chapters: HTMLElement[];
}

const active = new WeakSet<HTMLElement>();

const revealStart = (): string => `clamp(top ${revealStartLine(window.innerHeight)}px)`;
/** As the element's top enters the viewport. Anything that starts below the viewport can reach it. */
const enterStart = (): string => 'top bottom';

const inDocumentOrder = (a: Element, b: Element): number =>
  a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;

/** The nearest ancestor of `el` below `root` that `set` holds, or null. */
function ancestorIn(el: Element, set: { has(node: Element): boolean }, root: Element): Element | null {
  for (let node = el.parentElement; node && node !== root; node = node.parentElement) {
    if (set.has(node)) return node;
  }
  return null;
}

const notNull = <T>(value: T | null): value is T => value !== null;

function queue(motion: Motion, tween: GSAPTween): void {
  motion.queued.add(tween);
  motion.tweens.push(tween);
}

/** Starts a queued entrance after `delay` seconds. False when focus or print has already shown it. */
function play(motion: Motion, tween: GSAPTween, delay: number): boolean {
  if (!motion.queued.delete(tween)) return false;
  tween.delay(delay).restart(true);
  return true;
}

/** Plays each entrance once its element crosses `start`; elements entering together follow one another. */
function playOnEnter(motion: Motion, entries: Map<Element, GSAPTween>, start: () => string, stagger: number): void {
  if (entries.size === 0) return;
  motion.ScrollTrigger.batch([...entries.keys()], {
    start,
    once: true,
    onEnter: (batch) => {
      let order = 0;
      for (const el of batch) {
        const tween = entries.get(el);
        if (!tween || !play(motion, tween, order * stagger)) continue;
        // Count-ups inside start as their content fades in, so none is seen at zero.
        for (const follower of motion.followers.get(el) ?? []) play(motion, follower, order * stagger);
        order += 1;
      }
    },
  });
}

/** [data-reveal] elements and the children of [data-reveal-stagger] containers. */
function buildReveals(motion: Motion): void {
  const { gsap, root } = motion;
  const candidates = new Set<HTMLElement>();
  root.querySelectorAll<HTMLElement>(MOTION_SELECTORS.reveal).forEach((el) => candidates.add(el));
  root.querySelectorAll<HTMLElement>(MOTION_SELECTORS.stagger).forEach((container) => {
    for (const child of Array.from(container.children)) {
      if (child instanceof HTMLElement) candidates.add(child);
    }
  });
  // One entrance per element: nothing inside another entrance animates on its own.
  const targets = [...candidates]
    .filter((el) => !motion.done.has(el) && !ancestorIn(el, candidates, root))
    .sort(inDocumentOrder);

  // Read every position before writing any style.
  const viewport = window.innerHeight;
  const below = new Set(targets.filter((el) => isBelowViewport(el.getBoundingClientRect().top, viewport)));

  const entries = new Map<Element, GSAPTween>();
  for (const el of targets) {
    motion.done.add(el);
    if (!below.has(el)) continue;
    // Leave no inline styles behind, unless the server wrote some of its own.
    const clear = !el.style.opacity && !el.style.transform;
    const tween = gsap.fromTo(
      el,
      { opacity: 0, y: REVEAL.rise },
      {
        opacity: 1,
        y: 0,
        duration: REVEAL.duration,
        ease: REVEAL.ease,
        paused: true,
        immediateRender: true,
        ...(clear ? { clearProps: 'opacity,transform' } : {}),
      },
    );
    entries.set(el, tween);
    motion.hidden.set(el, tween);
    queue(motion, tween);
  }
  playOnEnter(motion, entries, revealStart, REVEAL.stagger);
}

/**
 * <Countup> numbers count from zero. Width is locked to the final text, so nothing around them moves.
 * Runs after buildReveals, which fills motion.hidden.
 */
function buildCountups(motion: Motion): void {
  const { gsap, root } = motion;
  const viewport = window.innerHeight;
  const measured = Array.from(root.querySelectorAll<HTMLElement>(MOTION_SELECTORS.countup))
    .filter((el) => !motion.done.has(el))
    .map((el) => ({ el, box: el.getBoundingClientRect() }));

  const general = new Map<Element, GSAPTween>();
  const story = new Map<Element, GSAPTween>();
  for (const { el, box } of measured) {
    motion.done.add(el);
    const value = Number(el.dataset.countup);
    const decimals = Math.max(0, Math.min(3, Math.round(Number(el.dataset.countupDecimals) || 0)));
    if (!isBelowViewport(box.top, viewport) || !Number.isFinite(value) || value <= 0) continue;

    const original = el.textContent ?? '';
    const restore = (): void => {
      el.textContent = original;
      el.style.removeProperty('display');
      el.style.removeProperty('min-width');
      el.style.removeProperty('text-align');
    };
    el.style.display = 'inline-block';
    el.style.minWidth = `${box.width}px`;
    el.style.textAlign = 'right';
    el.textContent = formatCountup(0, decimals);

    const counter = { value: 0 };
    const tween = gsap.to(counter, {
      value,
      duration: COUNTUP.duration,
      ease: COUNTUP.ease,
      paused: true,
      onUpdate: () => {
        el.textContent = formatCountup(counter.value, decimals);
      },
      onComplete: restore,
    });
    // Runs after the context has reverted the tween, so the server's text always comes back.
    motion.cleanups.push(restore);
    queue(motion, tween);
    // The zero is hidden with the content around it until that content's entrance (KeySpecs tiles).
    const host = ancestorIn(el, motion.hidden, root);
    if (host) motion.followers.set(host, [...(motion.followers.get(host) ?? []), tween]);
    else (el.closest('[data-story-chapter]') ? story : general).set(el, tween);
  }
  // Anything else counts as it enters the viewport, before its zero can be read.
  playOnEnter(motion, general, enterStart, REVEAL.stagger);
  // The parts of one story stat ('6.8" · 120 Hz') count together.
  playOnEnter(motion, story, enterStart, 0);
}

/** [data-draw] strokes draw on from empty to the offset the server rendered. */
function buildDraws(motion: Motion): void {
  const { gsap, root } = motion;
  const viewport = window.innerHeight;
  const measured = Array.from(root.querySelectorAll<SVGElement>(MOTION_SELECTORS.draw))
    .filter((el) => !motion.done.has(el))
    .map((el) => ({
      el,
      below: isBelowViewport(el.getBoundingClientRect().top, viewport),
      offset: parseFloat(getComputedStyle(el).strokeDashoffset),
    }));

  const entries = new Map<Element, GSAPTween>();
  for (const { el, below, offset } of measured) {
    motion.done.add(el);
    const final = Number.isFinite(offset) ? offset : 0;
    if (!below || final >= 1) continue;
    // A gap longer than the path keeps round caps from showing as a dot at either end.
    const tween = gsap.fromTo(
      el,
      { strokeDasharray: '1 1.1', strokeDashoffset: 1 },
      {
        strokeDasharray: '1 1.1',
        strokeDashoffset: final,
        duration: DRAW.duration,
        ease: DRAW.ease,
        paused: true,
        immediateRender: true,
      },
    );
    entries.set(el, tween);
    queue(motion, tween);
  }
  playOnEnter(motion, entries, revealStart, REVEAL.stagger);
}

/** [data-grow] bars grow from zero to their inline scaleX. */
function buildGrows(motion: Motion): void {
  const { gsap, root } = motion;
  const viewport = window.innerHeight;
  const measured = Array.from(root.querySelectorAll<HTMLElement>(MOTION_SELECTORS.grow))
    .filter((el) => !motion.done.has(el))
    .map((el) => ({
      el,
      below: isBelowViewport(el.getBoundingClientRect().top, viewport),
      scale: Number(gsap.getProperty(el, 'scaleX')),
    }));

  const entries = new Map<Element, GSAPTween>();
  for (const { el, below, scale } of measured) {
    motion.done.add(el);
    if (!below || !(scale > 0)) continue;
    const tween = gsap.fromTo(
      el,
      { scaleX: 0 },
      { scaleX: scale, duration: GROW.duration, ease: GROW.ease, paused: true, immediateRender: true },
    );
    entries.set(el, tween);
    queue(motion, tween);
  }
  playOnEnter(motion, entries, revealStart, GROW.stagger);
}

const deviceVars = (state: PlateState): GSAPTweenVars => ({
  rotation: state.rotate,
  scale: state.scale,
  xPercent: state.x,
  yPercent: state.y,
});

/** The scrubbed story: one ScrollTrigger maps the reading line's position to one paused timeline. */
function armStory(motion: Motion, { section, list, plate, device, chapters }: StoryParts): void {
  const { gsap, ScrollTrigger } = motion;
  const poses = chapters.map((chapter) => plateFromData(chapter.dataset));
  const steps = [introPlate(poses[0]), ...poses];
  // Every face layer ("front", "back", a laptop's "side"): the one named by a step's view is shown, the rest hidden.
  const faces = Array.from(section.querySelectorAll<HTMLElement>('[data-story-face]')).filter(
    (face) => face.dataset.storyFace !== 'photo',
  );
  const markById = new Map<string, SVGGElement>();
  section.querySelectorAll<SVGGElement>('[data-story-mark]').forEach((mark) => {
    if (mark.dataset.storyMark) markById.set(mark.dataset.storyMark, mark);
  });
  const marks = chapters.map((chapter) => markById.get(chapter.dataset.storyChapter ?? '') ?? null);
  const stats = chapters.map((chapter) => chapter.querySelector<HTMLElement>('[data-story-stat]'));
  const ticks = chapters.map((chapter) => chapter.querySelector<HTMLElement>('[data-story-tick]'));
  const rail = section.querySelector<HTMLElement>('[data-story-rail]');
  const draws = section.querySelectorAll<SVGGElement>('[data-story-draw]');
  const opacityOf = (view: string, face: HTMLElement): number => (face.dataset.storyFace === view ? 1 : 0);

  // Step 0, the intro. Every value here is reverted with the context.
  const first = steps[0];
  gsap.set(device, deviceVars(first));
  // A single face (a photo) is left alone, as before: there is nothing to switch between.
  if (faces.length > 1) {
    for (const face of faces) gsap.set(face, { opacity: opacityOf(first.view, face) });
  }
  const presentMarks = marks.filter(notNull);
  if (presentMarks.length > 0) gsap.set(presentMarks, { opacity: 0 });
  if (draws.length > 0) gsap.set(draws, { strokeDashoffset: 1 });
  const presentStats = stats.filter(notNull);
  if (presentStats.length > 0) gsap.set(presentStats, { opacity: STORY_DIM });
  const presentTicks = ticks.filter(notNull);
  if (presentTicks.length > 0) gsap.set(presentTicks, { opacity: 0 });
  if (rail) gsap.set(rail, { scaleY: 0 });

  // Step k sits at time k; every change between two steps happens inside [k, k + 1].
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none', immediateRender: false } });
  const fade = (target: Element | null, from: number, to: number, at: number, duration: number): void => {
    if (target) tl.fromTo(target, { opacity: from }, { opacity: to, duration }, at);
  };
  for (let k = 0; k < steps.length - 1; k += 1) {
    const from = steps[k];
    const to = steps[k + 1];
    tl.fromTo(device, deviceVars(from), { ...deviceVars(to), duration: 1, ease: 'power1.inOut' }, k);
    if (faces.length > 1 && from.view !== to.view) {
      for (const face of faces) fade(face, opacityOf(from.view, face), opacityOf(to.view, face), k + 0.25, 0.5);
    }
    // Step k shows chapter k - 1; step k + 1 shows chapter k.
    const leaving = k - 1;
    if (leaving >= 0) {
      fade(marks[leaving] ?? null, 1, 0, k, 0.35);
      fade(stats[leaving] ?? null, 1, STORY_DIM, k, 0.4);
      fade(ticks[leaving] ?? null, 1, 0, k, 0.4);
    }
    const entering = marks[k] ?? null;
    fade(entering, 0, 1, k + 0.5, 0.3);
    const strokes = entering ? entering.querySelectorAll('[data-story-draw]') : [];
    if (strokes.length > 0) {
      tl.fromTo(
        strokes,
        { strokeDashoffset: 1 },
        { strokeDashoffset: 0, duration: 0.35, ease: 'power1.out', stagger: { amount: 0.15 } },
        k + 0.5,
      );
    }
    fade(stats[k] ?? null, STORY_DIM, 1, k + 0.4, 0.5);
    fade(ticks[k] ?? null, 0, 1, k + 0.4, 0.5);
  }

  const setRail = rail ? (gsap.quickSetter(rail, 'scaleY') as (value: number) => void) : null;
  let geometry: { listTop: number; listHeight: number; line: number; centers: number[]; half: number } | null = null;

  const measure = (): void => {
    const viewport = window.innerHeight;
    const listBox = list.getBoundingClientRect();
    const plateBox = plate.getBoundingClientRect();
    const plateStyle = getComputedStyle(plate);
    const sticky = plateStyle.position === 'sticky';
    // Phones: the plate sits above the chapters; wide screens: beside them.
    const stacked = plateBox.left < listBox.right && plateBox.right > listBox.left;
    const stickyTop = sticky ? parseFloat(plateStyle.top) || 0 : HEADER_OFFSET;
    const visibleTop = sticky && stacked ? stickyTop + plateBox.height : stickyTop;
    const tops = chapters.map((chapter) => chapter.getBoundingClientRect().top - listBox.top);
    const half = storyHalfWindow(
      viewport,
      chapters.map((chapter) => chapter.getBoundingClientRect().height),
    );
    geometry = {
      listTop: listBox.top + window.scrollY,
      listHeight: listBox.height,
      line: readingLine(viewport, visibleTop),
      centers: storyCenters(tops, half),
      half,
    };
  };

  const update = (scroll: number): void => {
    if (!geometry) return;
    const position = scroll + geometry.line - geometry.listTop;
    tl.time(storyTime(position, geometry.centers, geometry.half));
    setRail?.(railProgress(position, geometry.listHeight));
  };

  ScrollTrigger.create({
    trigger: list,
    start: 'top bottom',
    end: 'bottom top',
    onRefresh: (self) => {
      measure();
      update(self.scroll());
    },
    onUpdate: (self) => update(self.scroll()),
  });
}

function buildStory(motion: Motion, context: gsap.Context, section: HTMLElement): void {
  const list = section.querySelector<HTMLElement>('[data-story-chapters]');
  const plate = section.querySelector<HTMLElement>('[data-story-plate]');
  const device = section.querySelector<HTMLElement>('[data-story-device]');
  const chapters = list ? Array.from(list.querySelectorAll<HTMLElement>('[data-story-chapter]')) : [];
  if (!list || !plate || !device || chapters.length < 2) return;
  // Animate only the layout story.css chose for motion (tall chapters, sticky plate).
  if (getComputedStyle(section).getPropertyValue('--story-mode').trim() !== '1') return;

  const arm = (): void => armStory(motion, { section, list, plate, device, chapters });
  const box = section.getBoundingClientRect();
  if (box.bottom <= 0 || box.top >= window.innerHeight) {
    arm();
    return;
  }
  // On screen now: switching the plate to its scroll-driven pose would jump in
  // front of the reader. Arm it once the story is out of view.
  const observer = new IntersectionObserver((entries) => {
    if (entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    context.add(arm);
  });
  observer.observe(section);
  motion.cleanups.push(() => observer.disconnect());
}

/** Keyboard focus, printing and late layout changes. */
function watch(motion: Motion): void {
  const { root, ScrollTrigger } = motion;
  const finish = (tween: GSAPTween): void => {
    motion.queued.delete(tween);
    if (tween.progress() < 1) tween.progress(1);
  };
  // Focus inside content that has not made its entrance yet shows it at once, with its final numbers.
  const onFocus = (event: FocusEvent): void => {
    for (let node = event.target instanceof Element ? event.target : null; node; node = node.parentElement) {
      const tween = motion.hidden.get(node);
      if (tween && tween.progress() < 1) {
        finish(tween);
        motion.followers.get(node)?.forEach(finish);
      }
      if (node === root) break;
    }
  };
  // Paper gets the finished page.
  const onPrint = (): void => motion.tweens.forEach(finish);
  // Content that changes height later (images, <details>, the review form) moves every trigger.
  // The safe refresh waits 0.2 s and then for scrolling to stop, so it never moves the page
  // under the reader. Only height counts: widths change with the window, which ScrollTrigger
  // watches itself, and the observer's first call, at the size just measured, is skipped.
  let height = root.getBoundingClientRect().height;
  const resize = new ResizeObserver(() => {
    const next = root.getBoundingClientRect().height;
    if (next === height) return;
    height = next;
    ScrollTrigger.refresh(true);
  });
  root.addEventListener('focusin', onFocus);
  window.addEventListener('beforeprint', onPrint);
  resize.observe(root);
  motion.cleanups.push(() => {
    root.removeEventListener('focusin', onFocus);
    window.removeEventListener('beforeprint', onPrint);
    resize.disconnect();
  });
}

/**
 * Starts motion for the page under `root` (normally <main>). Returns a stop
 * function that restores the server-rendered page exactly.
 */
export function startPhoneMotion(gsap: Gsap, ScrollTrigger: ScrollTriggerStatic, root: HTMLElement): () => void {
  if (active.has(root)) return () => undefined;
  active.add(root);
  gsap.registerPlugin(ScrollTrigger);

  const done = new WeakSet<Element>();
  const mm = gsap.matchMedia();
  mm.add(
    '(prefers-reduced-motion: no-preference)',
    (context) => {
      const motion: Motion = {
        gsap,
        ScrollTrigger,
        root,
        done,
        hidden: new Map(),
        followers: new Map(),
        queued: new Set(),
        tweens: [],
        cleanups: [],
      };
      buildReveals(motion);
      buildCountups(motion);
      buildDraws(motion);
      buildGrows(motion);
      root.querySelectorAll<HTMLElement>('[data-story]').forEach((section) => buildStory(motion, context, section));
      watch(motion);
      return () => {
        for (const cleanup of motion.cleanups.splice(0)) cleanup();
      };
    },
    root,
  );

  let alive = true;
  // Archivo's width axis changes line lengths once the font arrives. Every trigger was just
  // measured, so measure again only if a font is still loading, and safely (see watch()).
  if (document.fonts.status !== 'loaded') {
    void document.fonts.ready.then(() => {
      if (alive) ScrollTrigger.refresh(true);
    });
  }

  return () => {
    alive = false;
    mm.revert();
    active.delete(root);
  };
}
