import { nearest } from './layout.ts';

/** Time for a browser gesture to go quiet. Native ScrollView has its own snap physics. */
export const SNAP_QUIET_MS = 64;
const MAX_SNAP_MS = 164;
const RELEVANT_SPEED_MS = 125;

export function settleDuration(distance: number, speed: number): number {
  const aligned = distance * speed > 0 ? Math.min(20, Math.abs(speed) * 22) : 0;
  return Math.round(Math.max(78, Math.min(MAX_SNAP_MS, 88 + 0.44 * Math.abs(distance) - aligned)));
}

type Runtime = {
  read: () => number;
  write: (top: number) => void;
  now: () => number;
  delay: (ms: number, callback: () => void) => number;
  cancelDelay: (id: number) => void;
  frame: (callback: (time: number) => void) => number;
  cancelFrame: (id: number) => void;
};

/** A single bounded finish after browser-native scrolling. It never consumes wheel, touch or keyboard input. */
export function createDrumSnap(anchors: number[], reduced: boolean, runtime: Runtime) {
  let idle: number | undefined;
  let animation: number | undefined;
  let ownedTop: number | undefined;
  let held = false;
  let movement = { top: runtime.read(), time: -Infinity, speed: 0 };
  let activity = -Infinity;

  function stopMotion() {
    if (animation !== undefined) runtime.cancelFrame(animation);
    animation = undefined;
  }

  function stop() {
    if (idle !== undefined) runtime.cancelDelay(idle);
    idle = undefined;
    stopMotion();
  }

  function write(top: number) {
    // The map's anchors are integral. Match the browser's scrollTop precision even during interpolation.
    ownedTop = Math.round(top);
    runtime.write(ownedTop);
  }

  function place(top: number) {
    stop();
    write(top);
  }

  function move(top: number) {
    // A just-finished lesson can schedule its own focus while a finger is already down.
    // The user's active gesture still owns the surface, even if it started before that schedule.
    if (held) return;
    stop();
    const from = runtime.read();
    const delta = top - from;
    const speed = runtime.now() - movement.time <= RELEVANT_SPEED_MS ? movement.speed : 0;
    const nearestRow = nearest(anchors, from);
    const farJump = Math.abs(nearest(anchors, top) - nearestRow) > 2;
    if (reduced || Math.abs(delta) <= 1 || farJump) return write(top);

    const start = runtime.now();
    const duration = settleDuration(delta, speed);
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / duration));
      const rest = 1 - progress;
      write(progress === 1 ? top : top - delta * rest * rest * rest);
      animation = progress < 1 ? runtime.frame(step) : undefined;
    };
    animation = runtime.frame(step);
  }

  function queue() {
    if (held || idle !== undefined) return;
    idle = runtime.delay(Math.max(0, SNAP_QUIET_MS - (runtime.now() - activity)), () => {
      idle = undefined;
      if (held) return;
      if (runtime.now() - activity < SNAP_QUIET_MS) return queue();
      const current = runtime.read();
      const target = anchors[nearest(anchors, current)];
      if (current !== target) move(target);
    });
  }

  function input() {
    // Called before the browser applies a new input. The next movement belongs to that input, not to us.
    stopMotion();
    activity = runtime.now();
    queue();
  }

  function onScroll() {
    const top = runtime.read();
    // A scroll event caused by our own position never starts another settle.
    if (ownedTop !== undefined && Math.abs(ownedTop - top) < 0.75) return;
    ownedTop = undefined;
    stopMotion();
    const time = runtime.now();
    const elapsed = time - movement.time;
    movement = { top, time, speed: elapsed > 0 && elapsed < 90 ? (top - movement.top) / elapsed : 0 };
    activity = time;
    queue();
  }

  function hold() {
    held = true;
    stop();
  }

  function release() {
    if (!held) return;
    held = false;
    activity = runtime.now();
    queue();
  }

  function pause() {
    stop();
    held = false;
  }

  return { place, move, input, onScroll, hold, release, pause };
}

/** Browser-only attachment; no gesture recognizer and no second smooth-scroll animation. */
export function attachDrumSnap(node: HTMLElement, anchors: number[], reduced: boolean, onGesture: () => void) {
  const snap = createDrumSnap(anchors, reduced, {
    read: () => node.scrollTop,
    write: top => { node.scrollTop = top; },
    now: () => performance.now(),
    delay: (ms, callback) => window.setTimeout(callback, Math.ceil(ms)),
    cancelDelay: id => window.clearTimeout(id),
    frame: callback => window.requestAnimationFrame(callback),
    cancelFrame: id => window.cancelAnimationFrame(id),
  });
  const passive = { passive: true } as const;
  const doc = node.ownerDocument;
  let pointer: number | undefined;
  const wheel = (event: WheelEvent) => {
    if (!event.ctrlKey && event.deltaY !== 0) { onGesture(); snap.input(); }
  };
  const pointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    pointer = event.pointerId;
    onGesture();
    snap.hold();
  };
  const pointerEnd = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    pointer = undefined;
    snap.release();
  };
  const touchStart = () => { onGesture(); snap.hold(); };
  const touchEnd = (event: TouchEvent) => { if (event.touches.length === 0) snap.release(); };
  const keys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '];
  const keyDown = (event: KeyboardEvent) => {
    if (!event.altKey && !event.ctrlKey && !event.metaKey && keys.includes(event.key)) { onGesture(); snap.input(); }
  };

  node.addEventListener('wheel', wheel, passive);
  node.addEventListener('scroll', snap.onScroll, passive);
  node.addEventListener('pointerdown', pointerDown, passive);
  node.addEventListener('touchstart', touchStart, passive);
  node.addEventListener('touchend', touchEnd, passive);
  node.addEventListener('touchcancel', touchEnd, passive);
  node.addEventListener('keydown', keyDown);
  doc.addEventListener('pointerup', pointerEnd, passive);
  doc.addEventListener('pointercancel', pointerEnd, passive);

  function dispose() {
    snap.pause();
    node.removeEventListener('wheel', wheel);
    node.removeEventListener('scroll', snap.onScroll);
    node.removeEventListener('pointerdown', pointerDown);
    node.removeEventListener('touchstart', touchStart);
    node.removeEventListener('touchend', touchEnd);
    node.removeEventListener('touchcancel', touchEnd);
    node.removeEventListener('keydown', keyDown);
    doc.removeEventListener('pointerup', pointerEnd);
    doc.removeEventListener('pointercancel', pointerEnd);
  }

  return { place: snap.place, move: snap.move, pause: snap.pause, dispose };
}
