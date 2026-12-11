// Face-on illustrations for Motion. The thin projected edges belong to the
// instruments, never to the plotted quantities: a pause must stay horizontal.
import { Scene, type Drawing } from '../scene.ts';

const face = (tone: string, d: string) => `<path fill="var(--${tone})" d="${d}"/>`;
const ink = (tone: string, width: number, d: string) =>
  `<path fill="none" stroke="var(--${tone})" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round" d="${d}"/>`;
const dot = (tone: string, x: number, y: number, r: number) =>
  `<circle fill="var(--${tone})" cx="${x}" cy="${y}" r="${r}"/>`;

function panel(width: number, height: number, label: string, ...layers: string[]): Drawing {
  const s = Scene();
  s.raw(layers.join(''), [[0, 0], [width, height]]);
  return s.svg(label, 3);
}

/** One camera for the drum; Home extends the same rails past a second light gate. */
export function timingCart(wide = false): Drawing {
  const extra = wide ? 92 : 0;
  const length = 176 + extra;
  const rise = length / 4;
  const wheels = (r: number, xOffset = 0, yOffset = 0) => [65, 125].map(x =>
    `M${x - r + xOffset} ${67 + x / 4 + yOffset}a${r} ${r + 1} 0 1 0 ${r * 2} 0a${r} ${r + 1} 0 1 0 ${-r * 2} 0`).join('');
  // Both gates share a path per material, even in the wider composition.
  const offsets = wide ? [0, extra] : [0];
  const gates = (tone: string, ...parts: [number, number, string][]) =>
    face(tone, offsets.map(dx => parts.map(([x, y, d]) => `M${x + dx} ${y + dx / 4}${d}`).join('')).join(''));
  return panel(244 + extra, 150 + extra / 4,
    wide ? 'A blue cart with a yellow flag on a track with two light gates' : 'A blue cart with a yellow flag approaching a light gate on a short rail',
    // Rounded guide, two rails, and a finish mark across the rails.
    face('shadow', `M8 104l53-30 ${length} ${rise}q8 2 0 7l-43 24q-5 3-13 1L11 112q-9-3-3-8`),
    face('lip', `M0 85L${243 + extra} ${102 + extra / 4}v10q0 3-4 5l-44 24q-5 3-14 1L8 102q-8-2-8-8z`),
    face('rim', `M${186 + extra} ${132 + extra / 4}l57-30v10q0 3-4 5l-44 24q-4 2-9 2z`),
    face('rail', `M0 85q0-3 5-5l45-25q5-3 14-1l${length} ${rise}q8 3-1 8l-44 24q-5 3-14 1L7 91q-7-2-7-6z`),
    ink('lip', 4, `M13 85l${length} ${rise}M51 66l${length} ${rise}`),
    ink('paper', 3, `M13 83l${length} ${rise}M51 64l${length} ${rise}M${180 + extra} ${124 + extra / 4}l13-7m8-4 13-7`),
    gates('iron', [164, 14, 'l11-6 12 3v88l-11 6-12-3z']),
    // Cart body and wide wheel hubs, with paired marks grouped per material.
    face('cobalt', 'M39 62l48-25 98 25v17q0 6-7 9l-37 20q-5 2-12 0L45 86q-6-2-6-9z'),
    face('enamel', 'M39 62l98 24v21l-91-23q-7-2-7-8z'),
    face('sky', 'M39 60l43-23q6-3 12-1l87 22q8 2 1 7l-39 21q-5 3-12 1L42 65q-8-2-3-5'),
    face('cobalt', 'M61 56l28-15 72 18-28 15z'),
    face('iron', 'M68 55l20-11 65 16-21 11z'),
    ink('rim', 2.6, 'M47 64l80 20M145 91l33-18M87 82l15 4'),
    face('tyre-side', wheels(14, 4, -2)),
    face('iron', wheels(14)), face('rim', wheels(9)), face('paper', wheels(7)), face('cobalt', wheels(3)),
    // The amber interrupter belongs to the cart, not to the gate.
    face('lip', 'M75 41l12-7 47 12v11l-12 7-47-12z'),
    face('paper', 'M75 41l12-7 47 12-12 7v11L75 52z'),
    face('y-side', 'M82 3l4-3 37 9v32l-4 3-37-10z'),
    face('y', 'M82 3l37 9v32l-37-10z'),
    face('cream', 'M82 3l4-3 37 9-4 3z'),
    ink('cream', 3, 'M91 15l16 4M91 22l10 2.5'),
    gates('iron', [134, 39, 'l43-24 10-4v12l-43 24v68l-10 5z'], [132, 113, 'l13-7 12 3v14l-13 7-12-3z']),
    gates('steel', [134, 39, 'l10 3v74l-10-3z'], [132, 113, 'l12 3v14l-12-3z'], [176, 29, 'l11-6v37l-11 6z']),
    gates('rim', [134, 39, 'l42-24-12-3 11-6 12 5-43 31z'], [132, 113, 'l12 3 13-7-5-1-8 5-10-2z']),
    gates('y', [145, 58, 'l10-6v12l-10 6z'], [164, 42, 'v6l7 2v-8z'],
      [159, 56, 'l3-1.6v2l-3 1.6z'], [166, 52, 'l3-1.6v2l-3 1.6z'], [173, 48, 'l3-1.6v2l-3 1.6z']));
}

export function positionRecorder(): Drawing {
  return panel(225, 160, 'A recorder pen on a position graph that rises, stays level, then returns partway',
    face('shadow', 'M9 145l18-9h192q11 0 0 8l-20 13H12q-13 0-3-12'),
    face('cobalt', 'M2 23l14-10h186q17 0 17 18v100q0 9-9 13l-12 6H14q-12 0-12-13z'),
    face('sky', 'M2 24l12-11q4-3 10-3h181q8 0 12 7l-13 11z'),
    face('enamel', 'M0 34q0-12 12-12h182q12 0 12 12v106q0 12-12 12H12q-12 0-12-12z'),
    face('iron', 'M7 39q0-10 10-10h171q10 0 10 10v94q0 10-10 10H17q-10 0-10-10z'),
    '<g transform="translate(14 18)">',
    face('p-left', 'M0 0h176v119H0z'),
    face('p-top', 'M0 0q1-16 12-16h157q9 0 9 16z'),
    dot('rim', 176, -6, 12), dot('iron', 176, -6, 5),
    ink('p-top', 1.8, 'M24 37H163M24 73H163M53 18V106M91 18V106M129 18V106'),
    ink('axis-ink', 4, 'M22 18V109H164'),
    ink('plot', 6, 'M28 92L64 54H118L157 85'),
    // The stylus meets the horizontal interval, not the descending branch.
    face('iron', 'M84 -6h18v39l-9 21-9-21z'),
    face('y-side', 'M85 -7h16v37l-8 9-8-9z'),
    face('y', 'M85 -7h11v40l-3 6-8-9z'),
    ink('cream', 3, 'M89 0v19'),
    dot('plot', 93, 54, 4.5),
    '</g>');
}

export function signedAreas(): Drawing {
  return panel(235, 155, 'A velocity graph with a positive blue area above zero and a negative amber area below it',
    face('shadow', 'M4 141l18-13h192l20 7-50 19H13q-13 0-9-13'),
    face('rim', 'M6 132h191l16-10v12l-16 9H6z'),
    face('lip', 'M6 132l16-10h191l-16 10z'),
    // The falling line crosses zero at (148, 94), shared by both faces.
    face('cobalt', 'M120 24l10-6 30 76h-12z'),
    face('sky', 'M73 24l10-6h47l-10 6z'),
    face('enamel', 'M21 94L73 24H120L148 94z'),
    face('y-side', 'M194 124l12-7V94h-12z'),
    face('y', 'M148 94h46v30h-34z'),
    ink('plot', 6, 'M21 94L73 24H120L160 124H194'),
    ink('paper', 5, 'M76 58h20M86 48v20'),
    ink('bronze', 4.5, 'M171 110h14'),
    ink('graph-axis', 5, 'M12 131V11M11 94H210'),
    face('graph-axis', 'M5 14l7-13 7 13zM207 87l13 7-13 7z'),
    ink('graph-axis', 3, 'M42 94v6M72 94v6M102 94v6M132 94v6M162 94v6M192 94v6'));
}

export function trainWindow(): Drawing {
  return panel(230, 166, 'From a train seat, the window frames a platform clock fixed beside the platform edge',
    // A seat inside, a clock post outside. Only the outside scene is visible through the window.
    face('shadow', 'M4 149l18-9h191q16 0 5 6l-28 14H12q-10 0-8-11'),
    face('cobalt', 'M16 24Q16 1 41 1h162q25 0 25 25v91q0 19-16 25l-14 6H16z'),
    face('sky', 'M14 24Q19 1 41 1h162q17 0 23 14L210 25z'),
    face('enamel', 'M9 37Q9 11 35 11h154q26 0 26 26v88q0 26-26 26H35q-26 0-26-26z'),
    face('iron', 'M23 45q0-21 21-21h136q21 0 21 21v71q0 21-21 21H44q-21 0-21-21z'),
    face('sky-pane', 'M31 49q0-18 18-18h126q18 0 18 18v48H31z'),
    face('lip', 'M31 74h22V52h21v24h13V60h12v17h53V66h17v11h24v29H31z'),
    face('steel', 'M31 87h162v20H31z'),
    face('paper', 'M31 96h162v16H31z'),
    face('y', 'M31 104h162v5H31z'),
    face('iron', 'M130 68h7v32h-7z'),
    dot('steel', 136, 65, 26), dot('iron', 133, 63, 26), dot('paper', 133, 63, 21),
    ink('iron', 2.8, 'M133 45v3M151 63h-3M133 81v-3M115 63h3M123 56l10 7 7-12'),
    dot('y-side', 133, 63, 2.8),
    // Upholstery overlaps the sill, so the clock cannot read as a dashboard gauge.
    face('iron', 'M1 166V94q0-18 18-18h25q17 0 24 20l22 70z'),
    face('cobalt', 'M3 166V97q0-17 17-17h21q16 0 22 17l20 69z'),
    face('sky', 'M3 116V96q0-16 16-16h19q16 0 21 18l6 18z'),
    face('rim', 'M8 94q0-10 11-10h17q9 0 13 10l5 13H8z'),
    ink('enamel', 4, 'M12 128h47M12 138h51M12 148h54'));
}
