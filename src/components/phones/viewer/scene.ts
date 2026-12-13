import {
  CanvasTexture,
  CapsuleGeometry,
  CircleGeometry,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  approach,
  ART_UNIT,
  BODY_SHARE,
  cameraIsland,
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
  type DragSample,
} from './geometry';
import { normalizeDegrees, shortestTurn } from './turntable';

/*
 * The 3D turntable. Only PhoneViewer's dynamic import() loads this module, so
 * three.js stays out of every page's first load. The phone is procedural:
 * the public CSP allows no remote models and no blob workers. It is
 * PhoneIllustration in 3D (same proportions, lens slots and colours), so the
 * drawing crossfades into it without a jump. No brand marks.
 *
 * Frames are drawn on demand: while the phone turns (idle spin, drag,
 * inertia, a Front/Back turn) or once after a change (colour, size, slider).
 * Nothing is drawn while the stage is offscreen or the tab is hidden, except
 * the one frame a resize needs: a new size clears the canvas.
 */

export interface PhoneSceneOptions {
  /** The box the canvas fills (positioned over the whole stage). */
  host: HTMLElement;
  /** The drawing's box: the model is framed to cover the drawing exactly. */
  frame: HTMLElement;
  colorHex: string | null;
  lensCount: number;
  reducedMotion: boolean;
  /** Aborted when the viewer unmounts: the mount stops and frees what it made. */
  signal: AbortSignal;
  /** After each drawn frame in which the angle changed; degrees in [0, 360). */
  onAngle: (degrees: number) => void;
  /** The reader grabbed the phone (past the scroll slop). */
  onDragStart: () => void;
  /** The browser took the GPU context away: show the drawing again. */
  onContextLost: () => void;
}

export interface PhoneScene {
  setColor(hex: string | null): void;
  /** Turns to an angle; `animate` eases there unless reduced motion is on. Stops the idle spin. */
  setAngle(degrees: number, animate: boolean): void;
  setAutoRotate(on: boolean): void;
  setReducedMotion(reduced: boolean): void;
  /** Frees every geometry, material, texture and the GL context, and removes the canvas. Safe to call twice. */
  dispose(): void;
}

const FOV = 24;
const MAX_PIXEL_RATIO = 1.5;
/** Lifts flat plates off the faces they cover; polygonOffset does the rest. */
const LIFT = 0.0004;
/** While only the idle spin runs, draw at most ~60 frames a second, even on 120 Hz screens. */
const IDLE_FRAME_MS = 15;
const SCREEN_TEXTURE_WIDTH = 256;
/** Pulls a plate's depth towards the camera so it never flickers against the face under it. */
const ON_TOP = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 } as const;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
const toDegrees = (radians: number): number => (radians * 180) / Math.PI;
const abortError = (): DOMException => new DOMException('The 3D view was closed.', 'AbortError');

/** Resolves in idle time (or soon, where requestIdleCallback is missing), so setup does not land mid-scroll. */
function nextIdle(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(() => resolve(), { timeout: 600 });
    else window.setTimeout(resolve, 32);
  });
}

/**
 * Waits for `work`, but rejects as soon as the viewer unmounts or the GPU
 * context is lost (shader compilation would otherwise poll forever). The
 * guard's listeners are removed once anything settles.
 */
async function unlessInterrupted<T>(work: Promise<T>, canvas: HTMLCanvasElement, signal: AbortSignal): Promise<T> {
  const settled = new AbortController();
  try {
    return await Promise.race([
      work,
      new Promise<never>((_resolve, reject) => {
        if (signal.aborted) reject(abortError());
        signal.addEventListener('abort', () => reject(abortError()), { signal: settled.signal });
        canvas.addEventListener('webglcontextlost', () => reject(new Error('The GPU context was lost.')), {
          signal: settled.signal,
        });
      }),
    ]);
  } finally {
    settled.abort();
  }
}

/** A rounded rectangle centred on the origin, with circular corners. */
function roundedRect(width: number, height: number, radius: number): Shape {
  const x = -width / 2;
  const y = -height / 2;
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const shape = new Shape();
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.absarc(x + width - r, y + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(x + width, y + height - r);
  shape.absarc(x + width - r, y + height - r, r, 0, Math.PI / 2, false);
  shape.lineTo(x + r, y + height);
  shape.absarc(x + r, y + height - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(x, y + r);
  shape.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** ShapeGeometry's UVs are raw shape coordinates: stretch them to 0–1 so a texture covers the plate. */
function fitUvs(geometry: BufferGeometry): void {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  if (!box || !position || !uv) return;
  const width = box.max.x - box.min.x || 1;
  const height = box.max.y - box.min.y || 1;
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, (position.getX(i) - box.min.x) / width, (position.getY(i) - box.min.y) / height);
  }
  uv.needsUpdate = true;
}

function roundedRectPath(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

function softSpot(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
): void {
  const gradient = context.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, rgba(color, alpha));
  gradient.addColorStop(1, rgba(color, 0));
  context.fillStyle = gradient;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

/** Paints the switched-off screen: black glass, a dim wash of the body colour, the punch-hole camera. */
function paintScreen(canvas: HTMLCanvasElement, hex: string | null): void {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  const art = screenArt(hex);
  context.fillStyle = '#020203';
  context.fillRect(0, 0, width, height);

  const inset = width * art.bezel;
  context.save();
  roundedRectPath(context, inset, inset, width - inset * 2, height - inset * 2, width * art.radius);
  context.clip();
  const wash = context.createLinearGradient(0, 0, width * 0.8, height);
  for (const stop of art.stops) wash.addColorStop(stop.offset, stop.color);
  context.fillStyle = wash;
  context.fillRect(0, 0, width, height);
  softSpot(context, width * 0.14, height * 0.24, width * 0.7, art.glow, 0.22);
  softSpot(context, width * 0.86, height * 0.84, width * 0.8, art.shade, 0.6);
  context.restore();

  const cameraRadius = width * art.cameraRadius;
  context.beginPath();
  context.arc(width / 2, height * art.cameraY, cameraRadius, 0, Math.PI * 2);
  context.fillStyle = '#000000';
  context.fill();
  context.lineWidth = Math.max(1, cameraRadius * 0.3);
  context.strokeStyle = '#1d2026';
  context.stroke();
}

/**
 * Builds the scene into `options.host` and resolves once the first frame is
 * drawn. Rejects when WebGL 2 is missing or software-only, or with an
 * AbortError when the signal fires first; either way nothing is left behind.
 */
export async function mountPhoneScene(options: PhoneSceneOptions): Promise<PhoneScene> {
  const { host, frame, signal } = options;
  await nextIdle();
  if (signal.aborted) throw abortError();

  // Throws without WebGL 2, or when only a slow software renderer is available.
  const renderer = new WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  });
  const canvas = renderer.domElement;
  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 40);
  const phone = new Group();
  const listeners = new AbortController();
  const listen = { signal: listeners.signal };
  const materials: Material[] = [];
  const resources: { dispose(): void }[] = [];
  let io: IntersectionObserver | null = null;
  let ro: ResizeObserver | null = null;

  // Motion state. Yaw is in radians and unbounded; the reader sees it modulo a turn.
  let yaw = 0;
  let spin = 0;
  let velocity = 0;
  let autoRotate = false;
  let reduced = options.reducedMotion;
  let tween: { from: number; to: number; start: number; duration: number } | null = null;
  let dragging = false;
  let dirty = true;
  /** False until the first frame: no loop may run (and compile shaders synchronously) before compileAsync is done. */
  let started = false;
  let running = false;
  let disposed = false;
  let visible = true;
  let last: number | null = null;
  let lastDraw = -Infinity;
  let drawnYaw = Number.NaN;
  let emitted = Number.NaN;

  const dispose = (): void => {
    if (disposed) return;
    disposed = true;
    running = false;
    listeners.abort();
    io?.disconnect();
    ro?.disconnect();
    renderer.setAnimationLoop(null);
    const geometries = new Set<BufferGeometry>();
    scene.traverse((object) => {
      if (object instanceof Mesh) geometries.add(object.geometry);
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const resource of resources) resource.dispose();
    scene.clear();
    // dispose() first: it removes three's own context-lost listener before the context goes.
    // A context the browser already took needs no forcing (and would log a WebGL error).
    const alreadyLost = renderer.getContext().isContextLost();
    renderer.dispose();
    if (!alreadyLost) renderer.forceContextLoss();
    canvas.remove();
  };

  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = NeutralToneMapping;
    canvas.style.touchAction = 'pan-y pinch-zoom';
    // Replaced by resize() as soon as the stage has a size.
    camera.position.set(0, 0, 8);

    // Image-based lighting from a procedural room: no HDR download.
    const pmrem = new PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const environment = pmrem.fromScene(room, 0.04);
    room.dispose();
    pmrem.dispose();
    resources.push(environment);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.95;
    const key = new DirectionalLight('#ffffff', 1.3);
    key.position.set(2.5, 3.5, 4);
    const fill = new DirectionalLight('#dfe8ff', 0.5);
    fill.position.set(-3, 1, -2.5);
    scene.add(key, fill);

    const shades = phoneShades(options.colorHex);
    const screenCanvas = document.createElement('canvas');
    const screenTexture = new CanvasTexture(screenCanvas);
    screenTexture.colorSpace = SRGBColorSpace;
    screenTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    resources.push(screenTexture);

    const frameMaterial = new MeshStandardMaterial({ color: shades.frame, metalness: 0.85, roughness: 0.32 });
    const backMaterial = new MeshPhysicalMaterial({
      color: shades.base,
      metalness: 0,
      roughness: 0.4,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      ...ON_TOP,
    });
    // Satin, against the glossy back, so the island reads as its own part.
    const islandMaterial = new MeshPhysicalMaterial({
      color: shades.base,
      metalness: 0,
      roughness: 0.55,
      clearcoat: 0.6,
      clearcoatRoughness: 0.45,
    });
    const ringMaterial = new MeshStandardMaterial({ color: shades.shade, metalness: 0.7, roughness: 0.28 });
    const lensMaterial = new MeshPhysicalMaterial({
      color: '#0a0f18',
      metalness: 0,
      roughness: 0.06,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      ...ON_TOP,
    });
    const flashMaterial = new MeshStandardMaterial({ color: '#fff4d8', emissive: '#4d4636', roughness: 0.4 });
    const screenMaterial = new MeshStandardMaterial({
      color: '#000000',
      metalness: 0,
      roughness: 0.06,
      emissive: '#ffffff',
      emissiveMap: screenTexture,
      emissiveIntensity: 0.9,
      ...ON_TOP,
    });
    materials.push(
      frameMaterial,
      backMaterial,
      islandMaterial,
      ringMaterial,
      lensMaterial,
      flashMaterial,
      screenMaterial,
    );

    // Body: a rounded rectangle extruded with a round bevel, so the metal frame has soft edges.
    const { width, height, depth, cornerRadius, bevel, islandRise, lensRise } = PHONE;
    const capWidth = width - bevel * 2;
    const capHeight = height - bevel * 2;
    const capRadius = cornerRadius - bevel;
    const bodyGeometry = new ExtrudeGeometry(roundedRect(capWidth, capHeight, capRadius), {
      depth: depth - bevel * 2,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 5,
      curveSegments: 16,
    });
    bodyGeometry.center();
    phone.add(new Mesh(bodyGeometry, frameMaterial));

    // Back glass, inset by the drawing's outline width so a thin metal edge shows round it.
    const rim = 1.5 * ART_UNIT;
    const back = new Mesh(
      new ShapeGeometry(roundedRect(capWidth - rim * 2, capHeight - rim * 2, capRadius - rim), 16),
      backMaterial,
    );
    back.position.z = depth / 2 + LIFT;
    phone.add(back);

    // Front glass and screen, facing -z: the reader sees it at 180°.
    const glassInset = 0.6 * ART_UNIT;
    const plateWidth = capWidth - glassInset * 2;
    const plateHeight = capHeight - glassInset * 2;
    screenCanvas.width = SCREEN_TEXTURE_WIDTH;
    screenCanvas.height = Math.round((SCREEN_TEXTURE_WIDTH * plateHeight) / plateWidth);
    paintScreen(screenCanvas, options.colorHex);
    const frontGeometry = new ShapeGeometry(roundedRect(plateWidth, plateHeight, capRadius - glassInset), 16);
    fitUvs(frontGeometry);
    const front = new Mesh(frontGeometry, screenMaterial);
    front.rotation.y = Math.PI;
    front.position.z = -depth / 2 - LIFT;
    phone.add(front);

    // Camera: a raised island in the drawing's camera corner, carrying one ringed
    // lens per rear camera in the drawing's slots, plus the flash.
    const island = cameraIsland(options.lensCount);
    let cameraBase = depth / 2 + LIFT;
    if (island) {
      const edge = islandRise * 0.4;
      // Extruded from -edge to islandRise - edge; the bevel softens the island's rim.
      const islandGeometry = new ExtrudeGeometry(
        roundedRect(island.width - edge * 2, island.height - edge * 2, island.radius - edge),
        {
          depth: islandRise - edge * 2,
          bevelEnabled: true,
          bevelThickness: edge,
          bevelSize: edge,
          bevelSegments: 3,
          // A small part: half the body's tessellation is still smooth.
          curveSegments: 8,
        },
      );
      const plate = new Mesh(islandGeometry, islandMaterial);
      plate.position.set(island.center.x, island.center.y, cameraBase + edge);
      phone.add(plate);
      cameraBase += islandRise;
    }
    const layout = lensLayout(options.lensCount);
    if (layout.lenses.length > 0) {
      const ringGeometry = new CylinderGeometry(layout.ringRadius, layout.ringRadius, lensRise, 48);
      ringGeometry.rotateX(Math.PI / 2);
      const glassGeometry = new CircleGeometry(layout.glassRadius, 40);
      for (const { x, y } of layout.lenses) {
        const ring = new Mesh(ringGeometry, ringMaterial);
        ring.position.set(x, y, cameraBase + lensRise / 2);
        const glass = new Mesh(glassGeometry, lensMaterial);
        glass.position.set(x, y, cameraBase + lensRise + LIFT);
        phone.add(ring, glass);
      }
    }
    if (layout.flash) {
      const flashGeometry = new CylinderGeometry(layout.flashRadius, layout.flashRadius, 0.006, 24);
      flashGeometry.rotateX(Math.PI / 2);
      const flash = new Mesh(flashGeometry, flashMaterial);
      flash.position.set(layout.flash.x, layout.flash.y, cameraBase + 0.003);
      phone.add(flash);
    }

    // Side keys: flattened capsules on the right edge as you hold the phone.
    for (const sideKey of sideKeys()) {
      const keyGeometry = new CapsuleGeometry(
        sideKey.radius,
        Math.max(0.001, sideKey.length - sideKey.radius * 2),
        4,
        12,
      );
      const mesh = new Mesh(keyGeometry, frameMaterial);
      mesh.position.set(sideKey.x, sideKey.y, 0);
      mesh.scale.set(1, 1, 2.4);
      phone.add(mesh);
    }
    scene.add(phone);

    const isActive = (): boolean => dragging || tween !== null || velocity !== 0 || autoRotate || spin !== 0;

    const draw = (now: number): void => {
      phone.rotation.y = yaw;
      renderer.render(scene, camera);
      lastDraw = now;
      drawnYaw = yaw;
      dirty = false;
      const degrees = normalizeDegrees(toDegrees(yaw));
      if (degrees !== emitted) {
        emitted = degrees;
        options.onAngle(degrees);
      }
    };

    const sleep = (): void => {
      if (!running) return;
      running = false;
      renderer.setAnimationLoop(null);
    };

    const tick = (now: number): void => {
      const dt = last === null ? 0 : Math.min((now - last) / 1000, PHYSICS.maxStep);
      last = now;
      if (tween) {
        const progress = (now - tween.start) / (tween.duration * 1000);
        yaw = progress >= 1 ? tween.to : tween.from + (tween.to - tween.from) * easeOutCubic(progress);
        if (progress >= 1) tween = null;
      } else if (!dragging) {
        const target = autoRotate ? PHYSICS.spinSpeed : 0;
        // Under reduced motion the spin starts and stops at once instead of easing.
        spin = reduced ? target : approach(spin, target, dt, PHYSICS.spinEase);
        yaw += (spin + velocity) * dt;
        velocity = decayVelocity(velocity, dt);
      }
      const active = isActive();
      const idling = !dragging && tween === null && velocity === 0;
      if (dirty || (yaw !== drawnYaw && (!idling || !active || now - lastDraw >= IDLE_FRAME_MS))) draw(now);
      if (!active && !dirty) sleep();
    };

    const wake = (): void => {
      if (!started || running || disposed || !visible || document.hidden) return;
      if (!dirty && !isActive()) return;
      running = true;
      last = null;
      renderer.setAnimationLoop(tick);
    };

    const resize = (): void => {
      const canvasWidth = host.clientWidth;
      const canvasHeight = host.clientHeight;
      const hostBox = host.getBoundingClientRect();
      const box = frame.getBoundingClientRect();
      if (canvasWidth === 0 || canvasHeight === 0 || hostBox.height === 0 || box.height === 0) return;
      // Layout pixels per on-screen pixel: 1 unless an ancestor is mid-transform (a scroll reveal).
      const scale = canvasHeight / hostBox.height;
      const fit = fitCamera({
        width: canvasWidth,
        height: canvasHeight,
        centerX: (box.left + box.width / 2 - hostBox.left) * scale,
        centerY: (box.top + box.height / 2 - hostBox.top) * scale,
        bodyPx: box.height * BODY_SHARE * scale,
        fovDegrees: FOV,
      });
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio);
      renderer.setSize(canvasWidth, canvasHeight, false);
      camera.position.set(0, 0, fit.distance);
      camera.setViewOffset(canvasWidth, canvasHeight, fit.offsetX, fit.offsetY, canvasWidth, canvasHeight);
      // A new size clears the canvas, and ResizeObserver runs after this frame's rAF, so waiting for the
      // loop would paint an empty stage. Draw now, offscreen too, or the stage scrolls back in empty.
      // Until the first frame the mount draws, once the shaders are compiled.
      if (started && !disposed) draw(performance.now());
      else dirty = true;
      wake();
    };

    // Drag to turn, 1:1 under the pointer, with a flick carrying on as inertia.
    // touch-action: pan-y keeps vertical swipes scrolling the page; a touch only
    // becomes a drag after it travels sideways past the slop.
    let pointerId: number | null = null;
    let pending = false;
    let startX = 0;
    let startY = 0;
    let lastX = 0;
    let samples: DragSample[] = [];

    const release = (): void => {
      const id = pointerId;
      pointerId = null;
      pending = false;
      dragging = false;
      delete canvas.dataset.dragging;
      if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    };

    canvas.addEventListener(
      'pointerdown',
      (event) => {
        if (pointerId !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
        pointerId = event.pointerId;
        pending = true;
        startX = event.clientX;
        startY = event.clientY;
        lastX = event.clientX;
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          // The pointer is already gone; pointerup/cancel will clean up.
        }
      },
      listen,
    );

    canvas.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerId !== pointerId) return;
        if (pending) {
          const dx = event.clientX - startX;
          const dy = event.clientY - startY;
          if (Math.abs(dy) > PHYSICS.slopPx && Math.abs(dy) > Math.abs(dx)) {
            release();
            return;
          }
          if (Math.abs(dx) <= PHYSICS.slopPx) return;
          pending = false;
          dragging = true;
          tween = null;
          spin = 0;
          velocity = 0;
          autoRotate = false;
          lastX = event.clientX;
          samples = [{ t: event.timeStamp, x: event.clientX }];
          canvas.dataset.dragging = '';
          options.onDragStart();
          wake();
          return;
        }
        if (!dragging) return;
        yaw += (event.clientX - lastX) * dragSensitivity(host.clientWidth);
        lastX = event.clientX;
        samples.push({ t: event.timeStamp, x: event.clientX });
        if (samples.length > 8) samples.shift();
        wake();
      },
      listen,
    );

    const end = (event: PointerEvent): void => {
      if (event.pointerId !== pointerId) return;
      if (dragging && event.type === 'pointerup' && !reduced) {
        velocity = releaseVelocity(samples, event.timeStamp, dragSensitivity(host.clientWidth));
      }
      release();
      wake();
    };
    canvas.addEventListener('pointerup', end, listen);
    canvas.addEventListener('pointercancel', end, listen);
    canvas.addEventListener('lostpointercapture', end, listen);

    canvas.addEventListener(
      'webglcontextlost',
      () => {
        sleep();
        options.onContextLost();
      },
      listen,
    );
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) sleep();
        else wake();
      },
      listen,
    );

    host.append(canvas);
    resize();
    // Compile shaders off the main thread where KHR_parallel_shader_compile allows, before the first frame.
    await unlessInterrupted(renderer.compileAsync(scene, camera), canvas, signal);
    draw(performance.now());
    started = true;

    io = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1];
      if (!entry) return;
      visible = entry.isIntersecting;
      if (visible) wake();
      else sleep();
    });
    io.observe(host);
    ro = new ResizeObserver(resize);
    ro.observe(host);
    ro.observe(frame);
    // A move to a screen of another pixel density resizes nothing, so watch the density itself.
    const watchPixelRatio = (): void => {
      window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`).addEventListener(
        'change',
        () => {
          resize();
          watchPixelRatio();
        },
        { once: true, signal: listeners.signal },
      );
    };
    watchPixelRatio();

    return {
      setColor(hex) {
        if (disposed) return;
        const next = phoneShades(hex);
        backMaterial.color.set(next.base);
        islandMaterial.color.set(next.base);
        frameMaterial.color.set(next.frame);
        ringMaterial.color.set(next.shade);
        paintScreen(screenCanvas, hex);
        screenTexture.needsUpdate = true;
        dirty = true;
        wake();
      },
      setAngle(degrees, animate) {
        if (disposed) return;
        const turn = toRadians(shortestTurn(toDegrees(yaw), degrees));
        spin = 0;
        velocity = 0;
        autoRotate = false;
        if (animate && !reduced && Math.abs(turn) > 1e-4) {
          tween = { from: yaw, to: yaw + turn, start: performance.now(), duration: turnDuration(toDegrees(turn)) };
        } else {
          tween = null;
          yaw += turn;
          dirty = true;
        }
        wake();
      },
      setAutoRotate(on) {
        if (disposed) return;
        autoRotate = on;
        wake();
      },
      setReducedMotion(nextReduced) {
        if (disposed) return;
        reduced = nextReduced;
        if (reduced) {
          velocity = 0;
          if (tween) {
            yaw = tween.to;
            tween = null;
            dirty = true;
          }
        }
        wake();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
