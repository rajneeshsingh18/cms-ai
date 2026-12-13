import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type * as Three from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  approach,
  ART_UNIT,
  artToScene,
  BODY_SHARE,
  cameraIsland,
  clampLensCount,
  decayVelocity,
  dragSensitivity,
  easeOutCubic,
  fitCamera,
  lensLayout,
  PHONE,
  phoneShades,
  PHYSICS,
  releaseVelocity,
  rgba,
  screenArt,
  sideKeys,
  turnDuration,
} from '@/components/phones/viewer/geometry';
import { mountPhoneScene, type PhoneScene, type PhoneSceneOptions } from '@/components/phones/viewer/scene';
import {
  angleValueText,
  colorSwatches,
  hasWebGL2,
  loadDecision,
  normalizeDegrees,
  orientationName,
  readSaveData,
  rescueFocus,
  shortestTurn,
  snapDegrees,
  stageLabel,
  statusMessage,
  type LoadSignals,
} from '@/components/phones/viewer/turntable';
import { DEFAULT_BODY_HEX } from '@/lib/phones/format';
import { mixHex } from '@/lib/phones/palettes';

/** The GPU half of three.js, faked: the scene's renderer calls land in `log`, in order. */
const gpu = vi.hoisted(() => {
  const log: string[] = [];
  let finishCompile = (): void => {};
  class WebGLRenderer {
    readonly domElement = Object.assign(new EventTarget(), { style: {}, dataset: {}, remove: (): void => {} });
    readonly capabilities = { getMaxAnisotropy: (): number => 16 };
    toneMapping = 0;
    private pixelRatio = 1;
    getPixelRatio(): number {
      return this.pixelRatio;
    }
    setPixelRatio(value: number): void {
      this.pixelRatio = value;
      log.push(`setPixelRatio ${value}`);
    }
    setClearColor(): void {}
    setSize(width: number, height: number): void {
      log.push(`setSize ${width}x${height}`);
    }
    compileAsync(): Promise<void> {
      log.push('compileAsync');
      return new Promise((resolve) => {
        finishCompile = resolve;
      });
    }
    render(): void {
      log.push('render');
    }
    setAnimationLoop(loop: unknown): void {
      log.push(loop ? 'loop on' : 'loop off');
    }
    getContext(): { isContextLost(): boolean } {
      return { isContextLost: () => false };
    }
    dispose(): void {}
    forceContextLoss(): void {}
  }
  class PMREMGenerator {
    fromScene(): { texture: null; dispose(): void } {
      return { texture: null, dispose: () => {} };
    }
    dispose(): void {}
  }
  return { log, WebGLRenderer, PMREMGenerator, finishCompile: (): void => finishCompile() };
});

vi.mock('three', async (importOriginal) => ({
  ...(await importOriginal<typeof Three>()),
  WebGLRenderer: gpu.WebGLRenderer,
  PMREMGenerator: gpu.PMREMGenerator,
}));
// Only feeds the fake PMREM generator, so an empty room will do.
vi.mock('three/examples/jsm/environments/RoomEnvironment.js', () => ({
  RoomEnvironment: class {
    dispose(): void {}
  },
}));

const source = (file: string): string =>
  readFileSync(fileURLToPath(new URL(`../../src/components/phones/viewer/${file}`, import.meta.url)), 'utf8');

describe('angles', () => {
  it('normalises any angle into [0, 360)', () => {
    const cases: [number, number][] = [
      [0, 0],
      [90, 90],
      [360, 0],
      [725, 5],
      [-90, 270],
      [-720, 0],
      [Number.NaN, 0],
      [Number.POSITIVE_INFINITY, 0],
    ];
    for (const [input, expected] of cases) expect(normalizeDegrees(input)).toBe(expected);
  });
  it('never returns -0 or 360', () => {
    expect(Object.is(normalizeDegrees(-0), 0)).toBe(true);
    expect(Object.is(normalizeDegrees(-360), 0)).toBe(true);
    expect(normalizeDegrees(-1e-14)).toBe(0);
  });
  it('snaps to the slider step and wraps 360 to 0', () => {
    expect([0, 2, 3, 92, 357.4, 357.5, 359, -2].map((angle) => snapDegrees(angle))).toEqual([
      0, 0, 5, 90, 355, 0, 0, 0,
    ]);
    expect(snapDegrees(100, 90)).toBe(90);
  });
  it('turns the short way round, in (-180, 180]', () => {
    const cases: [number, number, number][] = [
      [0, 90, 90],
      [0, 270, -90],
      [350, 10, 20],
      [10, 350, -20],
      [0, 180, 180],
      [180, 0, 180],
      [90, 90, 0],
      [720, 45, 45],
    ];
    for (const [from, to, expected] of cases) expect(shortestTurn(from, to)).toBe(expected);
  });
  it('names the face towards the reader', () => {
    const cases: [number, string][] = [
      [0, 'back'],
      [44, 'back'],
      [45, 'right side'],
      [134, 'right side'],
      [135, 'front'],
      [224, 'front'],
      [225, 'left side'],
      [314, 'left side'],
      [315, 'back'],
      [-90, 'left side'],
      [450, 'right side'],
    ];
    for (const [angle, expected] of cases) expect(orientationName(angle)).toBe(expected);
  });
  it('gives the slider a spoken value', () => {
    expect(angleValueText(92)).toBe('90 degrees, right side');
    expect(angleValueText(180)).toBe('180 degrees, front');
    expect(angleValueText(359)).toBe('0 degrees, back');
  });
});

describe('colour swatches', () => {
  it('keeps the order, lower-cases hex and picks a readable check mark', () => {
    expect(
      colorSwatches([
        { name: 'Night', hex: '#1A1A1A' },
        { name: 'Cream', hex: '#f5f0e6' },
      ]),
    ).toEqual([
      { name: 'Night', hex: '#1a1a1a', ink: '#ffffff' },
      { name: 'Cream', hex: '#f5f0e6', ink: '#000000' },
    ]);
  });
  it('falls back to the neutral body colour and a numbered name', () => {
    const [first, second] = colorSwatches([
      { name: 'Blue', hex: 'blue' },
      { name: '   ', hex: '#336699' },
    ]);
    expect(first?.hex).toBe(DEFAULT_BODY_HEX);
    expect(second?.name).toBe('Colour 2');
  });
  it('handles no colours', () => {
    expect(colorSwatches([])).toEqual([]);
  });
  it('labels the stage as a generic model', () => {
    expect(stageLabel('Pixel 9', 'Obsidian')).toBe('Pixel 9 in Obsidian, drawn as a generic phone');
    expect(stageLabel('Pixel 9', null)).toBe('Pixel 9, drawn as a generic phone');
  });
});

describe('when three.js loads', () => {
  const base: LoadSignals = { webgl: true, saveData: false, requested: false, interacted: false, near: false };
  it('waits for both an interaction and the stage coming near', () => {
    expect(loadDecision(base)).toBe('wait');
    expect(loadDecision({ ...base, interacted: true })).toBe('wait');
    expect(loadDecision({ ...base, near: true })).toBe('wait');
    expect(loadDecision({ ...base, interacted: true, near: true })).toBe('load');
  });
  it('asks first under Data Saver, and loads once asked', () => {
    expect(loadDecision({ ...base, saveData: true, interacted: true, near: true })).toBe('ask');
    expect(loadDecision({ ...base, saveData: true, requested: true })).toBe('load');
  });
  it('never loads without WebGL 2', () => {
    expect(loadDecision({ ...base, webgl: false, requested: true, interacted: true, near: true })).toBe('unavailable');
  });
  it('reads Data Saver defensively', () => {
    expect(readSaveData(undefined)).toBe(false);
    expect(readSaveData({})).toBe(false);
    expect(readSaveData({ connection: null })).toBe(false);
    expect(readSaveData({ connection: { saveData: 'yes' } })).toBe(false);
    expect(readSaveData({ connection: { saveData: true } })).toBe(true);
  });
  it('detects WebGL 2 by its constructor', () => {
    expect(hasWebGL2(null)).toBe(false);
    expect(hasWebGL2({})).toBe(false);
    expect(hasWebGL2({ WebGL2RenderingContext: {} })).toBe(false);
    expect(hasWebGL2({ WebGL2RenderingContext: function WebGL2RenderingContext() {} })).toBe(true);
  });
});

describe('when the 3D view stops', () => {
  const stopped = 'The 3D view stopped. Showing the drawing instead.';

  it('says so after a context loss, whether or not the reader asked for the view', () => {
    expect(statusMessage('unavailable', false, true)).toBe(stopped);
    // Not "could not load": the view did load.
    expect(statusMessage('unavailable', true, true)).toBe(stopped);
  });
  it('keeps the other announcements', () => {
    const ready = '3D view ready. Drag the phone or use the Rotate slider to turn it.';
    expect(statusMessage('ready', true, false)).toBe(ready);
    expect(statusMessage('ready', true, true)).toBe(ready);
    expect(statusMessage('ready', false, false)).toBeNull();
    expect(statusMessage('unavailable', true, false)).toBe('The 3D view could not load on this device.');
    // A view that loaded by itself fails silently: the drawing just stays.
    expect(statusMessage('unavailable', false, false)).toBeNull();
    for (const status of ['idle', 'ask', 'loading'] as const) expect(statusMessage(status, true, false)).toBeNull();
  });

  const slider = { id: 'rotate' };
  const stage = { contains: (node: object): boolean => node === slider };

  it('moves focus from a vanishing control to the stage, without scrolling', () => {
    const art = { focus: vi.fn() };
    rescueFocus(stage, slider, art);
    expect(art.focus).toHaveBeenCalledTimes(1);
    expect(art.focus).toHaveBeenCalledWith({ preventScroll: true });
  });
  it('leaves focus that is elsewhere alone', () => {
    const art = { focus: vi.fn() };
    rescueFocus(stage, { id: 'review form' }, art);
    rescueFocus(stage, null, art);
    rescueFocus(null, slider, art);
    expect(art.focus).not.toHaveBeenCalled();
    expect(() => rescueFocus(stage, slider, null)).not.toThrow();
  });
  it('wires the handover into the viewer', () => {
    const viewer = source('PhoneViewer.tsx');
    // A div without tabindex cannot take focus, so the stage becomes focusable just before the
    // handover. Only then: a stage that is always focusable takes focus on every click.
    expect(viewer).toMatch(/<div\s+ref=\{artRef\}[^>]*\stabIndex=\{lost \? -1 : undefined\}/);
    expect(viewer).toMatch(
      /onContextLost: \(\) => \{[^}]*artRef\.current\.tabIndex = -1;\s*rescueFocus\(stageRef\.current, document\.activeElement, artRef\.current\)/,
    );
  });
});

describe('model geometry', () => {
  it('maps the drawing body onto a 2-unit-tall phone', () => {
    expect(PHONE.height).toBe(2);
    expect(PHONE.width).toBeCloseTo((184 / 392) * 2, 12);
    expect(PHONE.cornerRadius).toBeCloseTo(32 * ART_UNIT, 12);
    expect(BODY_SHARE).toBeCloseTo(0.98, 12);
    expect(artToScene(100, 200)).toEqual({ x: 0, y: 0 });
    const corner = artToScene(8, 4);
    expect(corner.x).toBeCloseTo(-PHONE.width / 2, 12);
    expect(corner.y).toBeCloseTo(PHONE.height / 2, 12);
  });
  it('clamps the lens count like the drawing', () => {
    const cases: [number, number][] = [
      [-1, 0],
      [0, 0],
      [2.4, 2],
      [2.6, 3],
      [7, 5],
      [Number.NaN, 0],
      // PhoneIllustration draws all five slots for Infinity; the model follows it.
      [Number.POSITIVE_INFINITY, 5],
      [Number.NEGATIVE_INFINITY, 0],
    ];
    for (const [input, expected] of cases) expect(clampLensCount(input)).toBe(expected);
  });
  it('puts lenses and the flash in the drawing slots', () => {
    const three = lensLayout(3);
    expect(three.lenses).toEqual([artToScene(52, 54), artToScene(52, 96), artToScene(52, 138)]);
    expect(three.flash).toEqual(artToScene(90, 46));
    expect(three.ringRadius).toBeCloseTo(18 * ART_UNIT, 12);
    expect(three.glassRadius).toBeCloseTo(12 * ART_UNIT, 12);
    expect(three.flashRadius).toBeCloseTo(5.5 * ART_UNIT, 12);
    // Upper left of the back, as in the drawing.
    for (const lens of three.lenses) expect(lens.x < 0 && lens.y > 0).toBe(true);

    expect(lensLayout(4).flash).toEqual(artToScene(94, 132));
    expect(lensLayout(5).flash).toEqual(artToScene(94, 136));
    expect(lensLayout(5).lenses.at(-1)).toEqual(artToScene(94, 96));
    expect(lensLayout(9).lenses).toHaveLength(5);
    expect(lensLayout(0)).toMatchObject({ lenses: [], flash: null });
  });
  it('raises a camera island round the lenses and the flash', () => {
    expect(cameraIsland(0)).toBeNull();
    // One lens: drawing units 26–103.5 across and 28–80 down, a pill concentric with the ring.
    const single = cameraIsland(1);
    expect(single?.center).toEqual(artToScene(64.75, 54));
    expect(single?.width).toBeCloseTo(77.5 * ART_UNIT, 12);
    expect(single?.height).toBeCloseTo(52 * ART_UNIT, 12);
    expect(single?.radius).toBeCloseTo(26 * ART_UNIT, 12);

    for (let count = 1; count <= 5; count += 1) {
      const island = cameraIsland(count);
      const { lenses, flash, ringRadius, flashRadius } = lensLayout(count);
      if (!island || !flash) throw new Error(`no island or flash for ${count} lenses`);
      const halfWidth = island.width / 2 + 1e-12;
      const halfHeight = island.height / 2 + 1e-12;
      const parts = [...lenses.map((lens) => ({ ...lens, r: ringRadius })), { ...flash, r: flashRadius }];
      for (const part of parts) {
        expect(Math.abs(part.x - island.center.x) + part.r).toBeLessThanOrEqual(halfWidth);
        expect(Math.abs(part.y - island.center.y) + part.r).toBeLessThanOrEqual(halfHeight);
      }
      // Well clear of the body's rounded corner, and a valid rounded rectangle.
      expect(island.center.x - island.width / 2).toBeGreaterThan(-PHONE.width / 2 + PHONE.cornerRadius / 2);
      expect(island.center.y + island.height / 2).toBeLessThan(PHONE.height / 2 - PHONE.cornerRadius / 2);
      expect(island.radius * 2).toBeLessThanOrEqual(Math.min(island.width, island.height) + 1e-12);
    }
  });
  it('places the side keys proud of the left edge seen from behind', () => {
    const keys = sideKeys();
    expect(keys).toHaveLength(2);
    expect(keys[0]?.y).toBeCloseTo(81 * ART_UNIT, 12);
    expect(keys[0]?.length).toBeCloseTo(30 * ART_UNIT, 12);
    expect(keys[1]?.y).toBeCloseTo(26 * ART_UNIT, 12);
    expect(keys[1]?.length).toBeCloseTo(56 * ART_UNIT, 12);
    for (const key of keys) {
      expect(key.x - key.radius).toBeCloseTo(-PHONE.width / 2 - 2.5 * ART_UNIT, 12);
      // The inner half sits inside the frame, so no gap shows between key and body.
      expect(key.x + key.radius).toBeGreaterThan(-PHONE.width / 2);
    }
  });
});

describe('model colours', () => {
  it('shades the body like the drawing', () => {
    expect(phoneShades('#336699')).toEqual({
      base: '#336699',
      light: mixHex('#336699', '#ffffff', 0.3),
      shade: mixHex('#336699', '#000000', 0.34),
      frame: mixHex('#336699', '#c3c8cf', 0.45),
    });
    expect(phoneShades('#ABCDEF').base).toBe('#abcdef');
  });
  it('falls back to the neutral body colour', () => {
    for (const input of [null, undefined, '', 'red', '#12345']) expect(phoneShades(input).base).toBe(DEFAULT_BODY_HEX);
  });
  it('paints a dark screen that ends near black', () => {
    const art = screenArt('#336699');
    expect(art.stops.map((stop) => stop.offset)).toEqual([0, 0.55, 1]);
    expect(art.stops[0]?.color).toBe(mixHex(mixHex('#336699', '#ffffff', 0.3), '#000000', 0.45));
    expect(art.stops.at(-1)?.color).toBe('#030405');
    for (const value of [art.bezel, art.radius, art.cameraY, art.cameraRadius]) {
      expect(value).toBeGreaterThan(0);
      expect(value).toBeLessThan(0.2);
    }
  });
  it('writes canvas colours with clamped alpha', () => {
    expect(rgba('#ff8000', 0.5)).toBe('rgba(255, 128, 0, 0.5)');
    expect(rgba('#ff8000', 2)).toBe('rgba(255, 128, 0, 1)');
    expect(rgba('#ff8000', -1)).toBe('rgba(255, 128, 0, 0)');
    expect(rgba('#ff8000', Number.NaN)).toBe('rgba(255, 128, 0, 1)');
    expect(rgba('nope', 1)).toBe(rgba(DEFAULT_BODY_HEX, 1));
  });
});

describe('camera framing', () => {
  it('projects the back face to the drawing body height', () => {
    const fovDegrees = 24;
    for (const [height, bodyPx] of [
      [500, 300],
      [380, 220],
      [900, 640],
    ] as const) {
      const fit = fitCamera({ width: 400, height, centerX: 200, centerY: height / 2, bodyPx, fovDegrees });
      const visible = 2 * (fit.distance - PHONE.depth / 2) * Math.tan((fovDegrees * Math.PI) / 360);
      expect((PHONE.height / visible) * height).toBeCloseTo(bodyPx, 6);
    }
  });
  it('shifts the view so the model centre lands on the drawing centre', () => {
    const centred = fitCamera({ width: 400, height: 500, centerX: 200, centerY: 250, bodyPx: 300, fovDegrees: 24 });
    expect([centred.offsetX, centred.offsetY]).toEqual([0, 0]);
    const shifted = fitCamera({ width: 400, height: 500, centerX: 150, centerY: 200, bodyPx: 300, fovDegrees: 24 });
    expect([shifted.offsetX, shifted.offsetY]).toEqual([50, 50]);
  });
  it('stays finite for an empty box', () => {
    const fit = fitCamera({ width: 0, height: 0, centerX: 0, centerY: 0, bodyPx: 0, fovDegrees: 24 });
    expect(Number.isFinite(fit.distance)).toBe(true);
  });
});

describe('drag physics', () => {
  it('turns 225° across the stage, with a floor for narrow stages', () => {
    expect(dragSensitivity(400) * 400).toBeCloseTo(1.25 * Math.PI, 12);
    expect(dragSensitivity(100)).toBe(dragSensitivity(200));
    expect(dragSensitivity(Number.NaN)).toBe(dragSensitivity(200));
  });
  it('measures a flick from the last 100 ms', () => {
    const steady = [0, 16, 32, 48].map((t) => ({ t, x: t * 0.2 }));
    expect(releaseVelocity(steady, 50, 0.01)).toBeCloseTo(2, 9);
    expect(
      releaseVelocity(
        steady.map(({ t, x }) => ({ t, x: -x })),
        50,
        0.01,
      ),
    ).toBeCloseTo(-2, 9);
    const paused = [
      { t: 0, x: 0 },
      { t: 200, x: 0 },
      { t: 250, x: 10 },
      { t: 300, x: 20 },
    ];
    expect(releaseVelocity(paused, 300, 0.01)).toBeCloseTo(2, 9);
  });
  it('treats a held pointer or a single sample as no flick', () => {
    const steady = [0, 16, 32, 48].map((t) => ({ t, x: t * 0.2 }));
    expect(releaseVelocity(steady, 48 + PHYSICS.staleMs + 1, 0.01)).toBe(0);
    expect(releaseVelocity([{ t: 0, x: 0 }], 5, 0.01)).toBe(0);
    expect(releaseVelocity([], 5, 0.01)).toBe(0);
  });
  it('caps the flick speed', () => {
    const fast = [
      { t: 0, x: 0 },
      { t: 10, x: 400 },
    ];
    expect(releaseVelocity(fast, 10, 0.01)).toBe(PHYSICS.maxVelocity);
    expect(
      releaseVelocity(
        fast.map(({ t, x }) => ({ t, x: -x })),
        10,
        0.01,
      ),
    ).toBe(-PHYSICS.maxVelocity);
  });
  it('lets inertia die away and stop', () => {
    expect(decayVelocity(1, 0)).toBe(1);
    expect(decayVelocity(1, 0.1)).toBeCloseTo(Math.exp(-PHYSICS.friction * 0.1), 12);
    expect(decayVelocity(1, -1)).toBe(1);
    expect(decayVelocity(0.021, 0.1)).toBe(0);
    let velocity = PHYSICS.maxVelocity;
    let frames = 0;
    while (velocity !== 0 && frames < 1000) {
      velocity = decayVelocity(velocity, 1 / 60);
      frames += 1;
    }
    expect(velocity).toBe(0);
    expect(frames).toBeLessThan(200);
  });
  it('eases towards a target independently of the frame rate', () => {
    expect(approach(0, 1, 0.6, 0.6)).toBeCloseTo(1 - Math.exp(-1), 12);
    expect(approach(approach(0, 1, 0.05, 0.6), 1, 0.05, 0.6)).toBeCloseTo(approach(0, 1, 0.1, 0.6), 12);
    expect(approach(0.99995, 1, 0.016, 0.6)).toBe(1);
    expect(approach(0.3, 1, 0.1, 0)).toBe(1);
  });
  it('eases Front and Back turns', () => {
    expect([-1, 0, 0.5, 1, 2].map(easeOutCubic)).toEqual([0, 0, 0.875, 1, 1]);
    expect(turnDuration(0)).toBeCloseTo(0.45, 12);
    expect(turnDuration(-90)).toBeCloseTo(0.625, 12);
    expect(turnDuration(180)).toBeCloseTo(0.8, 12);
    expect(turnDuration(400)).toBeCloseTo(0.8, 12);
  });
});

describe('3D scene resizing', () => {
  const rect = (left: number, top: number, width: number, height: number): Omit<DOMRect, 'toJSON'> => ({
    left,
    top,
    width,
    height,
    x: left,
    y: top,
    right: left + width,
    bottom: top + height,
  });
  let host = { clientWidth: 600, clientHeight: 500 };
  let scene: PhoneScene | null = null;
  // The scene's observer callbacks, caught by the fake observers below.
  let onResize = (): void => {};
  let onIntersect = (_entries: { isIntersecting: boolean }[]): void => {};

  const options = (): PhoneSceneOptions => {
    const stage = Object.assign(host, {
      getBoundingClientRect: () => rect(0, 0, host.clientWidth, host.clientHeight),
      append: (): void => {},
    });
    return {
      host: stage as unknown as HTMLElement,
      frame: { getBoundingClientRect: () => rect(225, 75, 150, 300) } as unknown as HTMLElement,
      colorHex: '#336699',
      lensCount: 3,
      reducedMotion: true,
      signal: new AbortController().signal,
      onAngle: () => {},
      onDragStart: () => {},
      onContextLost: () => {},
    };
  };

  /** Mounts the scene and lets its shaders "compile", so it is live. */
  const mount = async (): Promise<PhoneScene> => {
    const mounting = mountPhoneScene(options());
    await vi.waitFor(() => expect(gpu.log).toContain('compileAsync'));
    gpu.finishCompile();
    return mounting;
  };

  beforeEach(() => {
    host = { clientWidth: 600, clientHeight: 500 };
    gpu.log.length = 0;
    vi.stubGlobal('window', {
      devicePixelRatio: 1,
      requestIdleCallback: (callback: () => void): number => {
        callback();
        return 0;
      },
      matchMedia: () => ({ addEventListener: (): void => {} }),
    });
    vi.stubGlobal(
      'document',
      Object.assign(new EventTarget(), {
        hidden: false,
        createElement: () => ({ width: 0, height: 0, getContext: () => null }),
      }),
    );
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          onResize = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          onIntersect = callback;
        }
        observe(): void {}
        disconnect(): void {}
      },
    );
  });
  afterEach(() => {
    scene?.dispose();
    scene = null;
    vi.unstubAllGlobals();
  });

  it('draws the first frame only once the shaders are compiled', async () => {
    const mounting = mountPhoneScene(options());
    await vi.waitFor(() => expect(gpu.log).toContain('compileAsync'));
    // The mount sizes the canvas first; drawing then would compile every shader on the main thread.
    expect(gpu.log).toContain('setSize 600x500');
    expect(gpu.log).not.toContain('render');
    gpu.finishCompile();
    scene = await mounting;
    expect(gpu.log.slice(gpu.log.indexOf('compileAsync'))).toEqual(['compileAsync', 'render']);
  });
  it('redraws a resized canvas at once, before the paint', async () => {
    scene = await mount();
    gpu.log.length = 0;
    host.clientWidth = 480;
    onResize();
    // Synchronous: ResizeObserver runs after the frame's rAF, so leaving it to the loop paints an empty stage.
    expect(gpu.log).toEqual(['setSize 480x500', 'render']);
  });
  it('redraws a resize offscreen too, without waking the loop', async () => {
    scene = await mount();
    onIntersect([{ isIntersecting: false }]);
    gpu.log.length = 0;
    host.clientWidth = 480;
    onResize();
    // Otherwise the cleared canvas shows when the stage scrolls back into view.
    expect(gpu.log).toEqual(['setSize 480x500', 'render']);
  });
});

describe('bundle and CSP boundaries', () => {
  const viewer = source('PhoneViewer.tsx');
  const helpers = source('turntable.ts');
  const scene = source('scene.ts');
  const geometry = source('geometry.ts');

  it('reaches three.js only through the lazy scene chunk', () => {
    for (const file of [viewer, helpers, geometry]) expect(file).not.toMatch(/from 'three/);
    expect(viewer).not.toMatch(/^import (?!type )[^;]*from '\.\/(scene|geometry)'/m);
    expect(viewer).toContain("import('./scene')");
  });
  it('uses named three imports and the jsm RoomEnvironment', () => {
    expect(scene).not.toMatch(/import \* as/);
    expect(scene).toContain("from 'three/examples/jsm/environments/RoomEnvironment.js'");
  });
  it('fetches nothing remote and starts no workers', () => {
    for (const file of [viewer, helpers, scene, geometry]) {
      expect(file).not.toMatch(/https?:\/\//);
      expect(file).not.toMatch(/new Worker|blob:|createObjectURL|fetch\(|Loader\b/);
    }
  });
  it('frees what the scene allocates', () => {
    for (const call of ['renderer.dispose()', 'renderer.forceContextLoss()', 'pmrem.dispose()', 'room.dispose()']) {
      expect(scene).toContain(call);
    }
  });
});
