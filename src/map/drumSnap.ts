import { nearest } from './layout.ts';

/** Time for a browser gesture to go quiet. Native ScrollView has its own snap physics. */
export const SNAP_QUIET_MS = 64;
const MAX_SNAP_MS = 164;
const RELEVANT_SPEED_MS = 125;
const WHEEL_QUIET_MS = 54;
const WHEEL_NEW_BURST_MS = 105;
const WHEEL_PEAK_PX = 14;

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

type WheelRun = {
  direction: 1 | -1;
  start: number;
  position: number;
  travel: number;
  strokes: number;
  peak: number;
  last: number;
  lastAt: number;
  speed: number;
  drops: number;
  tail: boolean;
  destination?: number;
};

const deliberate = (run: WheelRun) => run.peak >= WHEEL_PEAK_PX || run.strokes >= 5;

/** Below half a row, require travel plus a distinct pulse or sustained deliberate movement. */
function wheelStop(anchors: number[], now: number, run: WheelRun) {
  const origin = nearest(anchors, run.start);
  const visible = nearest(anchors, now);
  // While regrabbing an in-flight landing, a second stroke is entitled to the disk the
  // first stroke already chose. The physical scroll may not have crossed its midpoint yet.
  const current = (visible - origin) * run.direction < 0 ? origin : visible;
  const adjacent = origin + run.direction;
  if (current !== origin || anchors[adjacent] === undefined) return anchors[current];
  const pitch = Math.abs(anchors[adjacent] - anchors[origin]);
  return run.travel >= Math.max(38, pitch * 0.145) && deliberate(run)
    ? anchors[adjacent] : anchors[current];
}

/** One bounded finish for browser-native touch/key movement and local wheel intent. */
export function createDrumSnap(anchors: number[], reduced: boolean, runtime: Runtime) {
  let idle: number | undefined;
  let animation: number | undefined;
  let ownedTop: number | undefined;
  let held = false;
  let movement = { top: runtime.read(), time: -Infinity, speed: 0 };
  let activity = -Infinity;
  let wheelRun: WheelRun | undefined;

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
    wheelRun = undefined;
    write(top);
  }

  function move(top: number, releaseSpeed?: number) {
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
    const duration = releaseSpeed === undefined ? settleDuration(delta, speed)
      : Math.min(184, 82 + 0.34 * Math.abs(delta));
    // Hermite interpolation: enter at the remaining gesture speed, leave at rest. Cap the
    // normalized tangent so one late or coalesced wheel packet cannot kick a third of a row.
    const tangent = releaseSpeed === undefined ? undefined
      : Math.max(0, Math.min(0.9, releaseSpeed * duration / delta));
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - start) / duration));
      const rest = 1 - progress;
      const fraction = tangent === undefined ? 1 - rest * rest * rest
        : progress * progress * (3 - 2 * progress) + tangent * progress * rest * rest;
      const next = Math.round(progress === 1 ? top : from + delta * fraction);
      write(next);
      animation = next !== top ? runtime.frame(step) : undefined;
    };
    animation = runtime.frame(step);
  }

  function finishWheel() {
    if (!wheelRun || wheelRun.tail) return;
    wheelRun.tail = true;
    const top = runtime.read();
    const target = wheelStop(anchors, top, wheelRun);
    wheelRun.destination = target !== anchors[nearest(anchors, wheelRun.start)] ? target : undefined;
    // A timeout means the wheel has already stopped. During a real decay, hand its last
    // measured speed to the animation; opposite-direction corrections start from rest.
    const stillMoving = runtime.now() - wheelRun.lastAt < WHEEL_QUIET_MS;
    move(target, stillMoving ? wheelRun.speed : 0);
  }

  function wheel(delta: number) {
    if (held || !Number.isFinite(delta) || delta === 0) return;
    const at = runtime.now();
    const amount = Math.abs(delta);
    const direction = delta > 0 ? 1 : -1;
    const previous = wheelRun;
    const gap = previous ? at - previous.lastAt : Infinity;
    const reverse = previous?.direction !== direction;
    // A render delay between moderate packets must not turn a single short stroke into several
    // dead gestures. Continue the partial travel if it had not actually elected another disk.
    const continued = previous?.tail && previous.destination === undefined && !reverse &&
      amount >= 5 && gap < WHEEL_NEW_BURST_MS;
    const restart = previous?.tail &&
      ((amount >= 4 && amount > previous.last + Math.max(3, previous.last * 0.35)) ||
       (gap >= WHEEL_QUIET_MS && (!deliberate(previous) || amount >= 24 && amount >= previous.last * 0.9)));

    // Wheel events have no portable momentum flag. A clear reversal or acceleration starts a new
    // gesture; a continuing decay cannot pull the chosen disk back out of its finish.
    if (previous?.tail && gap < WHEEL_NEW_BURST_MS && !(reverse && amount >= 2.5) && !continued && !restart) {
      if (!reverse) previous.last = amount;
      previous.lastAt = at;
      return;
    }

    let run = previous;
    if (continued && run) {
      run.tail = false;
    } else if (!run || run.tail || gap >= WHEEL_NEW_BURST_MS || reverse) {
      const position = runtime.read();
      const start = !reverse && previous?.tail ? previous.destination ?? position : position;
      wheelRun = run = { direction, start, position, travel: 0, strokes: 0, peak: 0, last: 0, lastAt: at, speed: 0, drops: 0, tail: false };
    }
    run.speed = run === previous && gap > 0 && gap < WHEEL_QUIET_MS ? delta / gap : 0;
    if (amount >= 5) run.strokes += 1;
    if (run.last > 0 && amount <= run.last * 0.9) run.drops += 1;
    else if (amount > run.last * 1.06) run.drops = 0;
    run.peak = Math.max(run.peak, amount);
    run.last = amount;
    run.lastAt = at;
    stop();
    // Keep fractional input even when the browser rounds each individual position write.
    run.position = Math.max(anchors[0], Math.min(anchors[anchors.length - 1], run.position + delta));
    run.travel += amount;
    write(run.position);
    if (deliberate(run) && run.drops >= 2 && amount <= run.peak * 0.61) {
      finishWheel();
      return;
    }
    idle = runtime.delay(WHEEL_QUIET_MS, finishWheel);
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
    if (wheelRun) stop();
    else stopMotion();
    wheelRun = undefined;
    activity = runtime.now();
    queue();
  }

  function onScroll() {
    const top = runtime.read();
    // A scroll event caused by our own position never starts another settle.
    if (ownedTop !== undefined && Math.abs(ownedTop - top) < 0.75) return;
    ownedTop = undefined;
    if (wheelRun) stop();
    else stopMotion();
    wheelRun = undefined;
    const time = runtime.now();
    const elapsed = time - movement.time;
    movement = { top, time, speed: elapsed > 0 && elapsed < 90 ? (top - movement.top) / elapsed : 0 };
    activity = time;
    queue();
  }

  function hold() {
    held = true;
    stop();
    wheelRun = undefined;
  }

  function release() {
    if (!held) return;
    held = false;
    activity = runtime.now();
    queue();
  }

  function pause() {
    stop();
    wheelRun = undefined;
    held = false;
  }

  function select(top: number) {
    if (wheelRun) {
      wheelRun.tail = true;
      wheelRun.destination = top;
    }
    move(top);
  }

  return { place, move: select, input, onScroll, hold, release, pause, wheel };
}

/** Browser-only attachment. Native touch/key scrolling and modified wheel gestures are not replaced. */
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
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey ||
        !Number.isFinite(event.deltaY) || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
    // Leave nested scrolling surfaces alone (for example an in-map control added later).
    for (let el = event.target as Element | null; el && el !== node; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /^(auto|scroll|overlay)$/.test(getComputedStyle(el).overflowY)) return;
    }
    onGesture();
    if (!event.cancelable) { snap.input(); return; }
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientHeight : 1;
    snap.wheel(event.deltaY * unit);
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

  node.addEventListener('wheel', wheel, { passive: false });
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
