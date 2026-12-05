import { dive, force, handle, wrench } from './scene.mjs';

const select = query => document.querySelector(query);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const prefersDark = matchMedia('(prefers-color-scheme: dark)');

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  select('#theme').setAttribute('aria-label', theme === 'dark' ? 'Use light appearance' : 'Use dark appearance');
}
setTheme(prefersDark.matches ? 'dark' : 'light');
select('#theme').addEventListener('click', () => {
  setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

const svgNS = 'http://www.w3.org/2000/svg';
function svg(parent, name, attributes, text) {
  const shape = document.createElementNS(svgNS, name);
  for (const [key, value] of Object.entries(attributes)) shape.setAttribute(key, value);
  if (text !== undefined) shape.textContent = text;
  parent.append(shape);
  return shape;
}

const recording = select('#recording');
const x = time => 44 + time * 35.5;
const y = velocity => 104 - velocity * 22;
const point = (a, b) => a + ',' + b;
const trace = times => times.map(time => point(x(time), y(dive.velocityAt(time)))).join(' ');
const end = dive.positionAt(dive.endTime);
const outward = dive.positionAt(dive.turnTime);
const positionOnWater = metres => (50 + metres * 6.7) + '%';
const metresLabel = metres => (metres < 0 ? '−' : '+') + Math.abs(metres) + ' m';
const transport = select('#transport');
const turnMark = select('.turn-position');
const stopMark = select('.finish');
const sub = select('.sub');
const water = select('.water');

for (const time of dive.times) {
  svg(recording, 'line', { class: 'plot-grid', x1: x(time), x2: x(time), y1: 54, y2: y(-4) });
  svg(recording, 'text', { class: 'plot-label', x: x(time), y: 208, 'text-anchor': 'middle' }, String(time));
}
for (const velocity of [2, 0, -2, -4]) {
  svg(recording, 'line', { class: 'plot-grid', x1: x(0), x2: x(dive.endTime), y1: y(velocity), y2: y(velocity) });
  svg(recording, 'text', { class: 'plot-label', x: 34, y: y(velocity) + 4, 'text-anchor': 'end' }, String(velocity).replace('-', '−'));
}
const clip = svg(svg(recording, 'defs', {}), 'clipPath', { id: 'elapsed-area' });
const clipRect = svg(clip, 'rect', { x: x(0), y: 54, width: 0, height: y(-4) - 54 });
const area = svg(recording, 'g', { 'clip-path': 'url(#elapsed-area)' });
svg(area, 'polygon', { class: 'plot-out', points: trace(dive.times.filter(time => time <= dive.turnTime)) });
svg(area, 'polygon', { class: 'plot-return', points: trace(dive.times.filter(time => time >= dive.turnTime)) });
svg(recording, 'path', { class: 'plot-axis', d: 'M44 54 V192 M44 104 H' + x(dive.endTime) });
svg(recording, 'polyline', { class: 'plot-trace', points: trace(dive.times) });
svg(recording, 'text', { class: 'plot-label', x: 44, y: 28 }, 'Velocity (m/s)');
svg(recording, 'text', { class: 'plot-label', x: x(dive.endTime), y: 228, 'text-anchor': 'end' }, 'Time (s)');
const outLabel = svg(recording, 'text', { class: 'area-label', x: x(2.5), y: y(.55), 'text-anchor': 'middle' }, metresLabel(outward));
const returnLabel = svg(recording, 'text', { class: 'area-label', x: x(7.5), y: y(-1.6), 'text-anchor': 'middle' }, metresLabel(-dive.returnDistance));
const dot = svg(recording, 'circle', { class: 'plot-dot', r: 5 });

turnMark.style.left = positionOnWater(outward);
stopMark.style.left = positionOnWater(end);
let playhead = 0;
let playing = false;
let frame;
let previous;

function drawDive() {
  sub.style.left = positionOnWater(dive.positionAt(playhead));
  sub.classList.toggle('returning', playhead > dive.turnTime);
  const turned = playhead >= dive.turnTime;
  const finished = playhead >= dive.endTime;
  turnMark.hidden = !turned;
  stopMark.hidden = !finished;
  clipRect.setAttribute('width', x(playhead) - x(0));
  outLabel.setAttribute('visibility', turned ? 'visible' : 'hidden');
  returnLabel.setAttribute('visibility', finished ? 'visible' : 'hidden');
  dot.setAttribute('cx', x(playhead));
  dot.setAttribute('cy', y(dive.velocityAt(playhead)));
}

function stopDive() {
  playing = false;
  cancelAnimationFrame(frame);
  previous = undefined;
  transport.textContent = playhead === 0 ? 'Play' : playhead < dive.endTime ? 'Resume' : 'Replay';
}

function finishDive() {
  playhead = dive.endTime;
  drawDive();
  stopDive();
  water.setAttribute('aria-label', 'The sub has stopped 5 metres to the left of the dock.');
}

function tick(timestamp) {
  if (previous !== undefined) playhead = Math.min(dive.endTime, playhead + (timestamp - previous) / 680);
  previous = timestamp;
  if (playhead >= dive.endTime) {
    finishDive();
    return;
  }
  drawDive();
  frame = requestAnimationFrame(tick);
}

function playDive() {
  if (reduceMotion.matches) {
    finishDive();
    return;
  }
  if (playhead >= dive.endTime) playhead = 0;
  water.setAttribute('aria-label', 'The sub is moving relative to the dock.');
  drawDive();
  playing = true;
  transport.textContent = 'Pause';
  frame = requestAnimationFrame(tick);
}

transport.addEventListener('click', () => playing ? stopDive() : playDive());
reduceMotion.addEventListener('change', () => {
  if (reduceMotion.matches && playing) finishDive();
});
drawDive();

const spanner = select('#spanner');
const grip = select('#force-hit');
const visibleGrip = select('#force-grip');
const turnPreview = select('#turn-preview');
const armLabel = select('#arm-label');
const forceLabel = select('#force-label');
const momentValue = select('#moment-value');
const momentDirection = select('#moment-direction');
const wrenchSummary = select('#wrench-summary');
const showTurn = select('#show-turn');
const presets = [...document.querySelectorAll('[data-angle]')];
const pivot = [74, 118.5];
const joint = [282, 118.5];
const scale = (joint[0] - pivot[0]) / handle;
const offset = (origin, vector, length) => [origin[0] + vector[0] * length, origin[1] + vector[1] * length];
const line = (shape, points) => shape.setAttribute('d', points.map(([a, b], i) => (i ? 'L' : 'M') + point(a, b)).join(' '));
const updateText = (node, value) => { if (node.textContent !== value) node.textContent = value; };

const forceLine = select('#force-line');
const leverArm = select('#lever-arm');
const angleMark = select('#right-angle');
const turnArc = select('#turn-arc');
const arrow = select('#force-arrow');
let activeAngle = 30;
let activePointer;
let turn;

function drawWrench(angle, announce = false) {
  activeAngle = angle;
  const model = wrench(angle);
  const tip = offset(joint, model.vector, 73);
  const foot = offset(pivot, model.foot, scale);
  const clockwise = model.moment < 0;
  const direction = model.moment === 0 ? 'No turning effect' : clockwise ? 'Clockwise' : 'Anticlockwise';
  line(forceLine, [offset(joint, model.vector, -254), offset(joint, model.vector, 122)]);
  line(arrow, [joint, tip]);
  for (const circle of [grip, visibleGrip]) {
    circle.setAttribute('cx', tip[0]);
    circle.setAttribute('cy', tip[1]);
  }

  if (model.arm > 0) {
    line(leverArm, [pivot, foot]);
    const towardPivot = [(pivot[0] - foot[0]) / (model.arm * scale), (pivot[1] - foot[1]) / (model.arm * scale)];
    const markA = offset(foot, towardPivot, 9);
    const markB = offset(markA, model.vector, -9);
    line(angleMark, [markA, markB, offset(foot, model.vector, -9)]);
    const arcStart = [pivot[0] - 42, pivot[1]];
    const sweep = (0.32 + Math.abs(model.moment) / 12) * (clockwise ? -1 : 1);
    const arcEnd = [pivot[0] - 42 * Math.cos(sweep), pivot[1] + 42 * Math.sin(sweep)];
    turnArc.setAttribute('d', 'M' + arcStart.join(',') + ' A42 42 0 0 ' + (clockwise ? 1 : 0) + ' ' + arcEnd.join(','));
  }
  leverArm.style.visibility = model.arm > 0 ? 'visible' : 'hidden';
  angleMark.style.visibility = model.arm * scale >= 12 ? 'visible' : 'hidden';
  turnArc.style.visibility = model.arm > 0 ? 'visible' : 'hidden';

  const armText = model.arm.toFixed(2) + ' m';
  armLabel.setAttribute('visibility', model.arm * scale >= 18 ? 'visible' : 'hidden');
  armLabel.setAttribute('x', (pivot[0] + foot[0]) / 2);
  armLabel.setAttribute('y', (pivot[1] + foot[1]) / 2 - 13);
  updateText(armLabel, armText);
  forceLabel.setAttribute('x', Math.min(402, Math.max(26, tip[0])));
  forceLabel.setAttribute('y', tip[1] < joint[1] ? tip[1] - 22 : tip[1] + 30);
  updateText(forceLabel, force + ' N');
  updateText(momentValue, model.moment === 0 ? '0 N m' : Math.abs(model.moment).toFixed(1) + ' N m');
  updateText(momentDirection, direction);
  showTurn.disabled = model.moment === 0;
  for (const preset of presets) {
    preset.setAttribute('aria-pressed', Number(preset.dataset.angle) === angle);
  }
  if (announce) updateText(wrenchSummary, model.arm === 0
    ? 'The line of action passes through the pivot. The moment is zero.'
    : 'Lever arm: ' + armText + '. ' + momentValue.textContent + ' ' + direction.toLowerCase() + '.');
}

function clearTurn() {
  turn?.cancel();
  turnPreview.setAttribute('visibility', 'hidden');
}

for (const preset of presets) {
  preset.addEventListener('click', () => {
    clearTurn();
    drawWrench(Number(preset.dataset.angle), true);
  });
}

grip.addEventListener('pointerdown', event => {
  if (activePointer !== undefined || event.button !== 0) return;
  activePointer = event.pointerId;
  grip.setPointerCapture(event.pointerId);
  clearTurn();
});
grip.addEventListener('pointermove', event => {
  if (event.pointerId !== activePointer) return;
  const inverse = spanner.getScreenCTM()?.inverse();
  if (!inverse) return;
  const finger = new DOMPoint(event.clientX, event.clientY).matrixTransform(inverse);
  const dx = finger.x - joint[0], dy = finger.y - joint[1];
  if (Math.hypot(dx, dy) >= 12) drawWrench(Math.atan2(dy, dx) * 180 / Math.PI);
});
grip.addEventListener('lostpointercapture', event => {
  if (event.pointerId === activePointer) {
    activePointer = undefined;
    drawWrench(activeAngle, true);
  }
});

showTurn.addEventListener('click', () => {
  clearTurn();
  const model = wrench(activeAngle);
  if (model.moment === 0) return;
  const angle = -Math.sign(model.moment) * 10;
  const rotation = 'rotate(' + angle + 'deg)';
  turnPreview.style.transform = rotation;
  turnPreview.setAttribute('visibility', 'visible');
  if (!reduceMotion.matches) {
    turn = turnPreview.animate([{ transform: 'rotate(0deg)' }, { transform: rotation }],
      { duration: 370, easing: 'cubic-bezier(.2,.72,.24,1)' });
  }
});
drawWrench(activeAngle);

function showEpisode() {
  const isWrench = location.hash === '#wrench';
  if (isWrench && playing) stopDive();
  select('#dive').hidden = isWrench;
  select('#wrench').hidden = !isWrench;
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === (isWrench ? '#wrench' : '#dive')) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', showEpisode);
for (const link of document.querySelectorAll('nav a')) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.hash === location.hash) return;
    event.preventDefault();
    history.pushState(null, '', link.hash);
    showEpisode();
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) stopDive();
});
showEpisode();
