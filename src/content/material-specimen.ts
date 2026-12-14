import { bandForce } from '../physics/elastic.ts';
import type { MaterialSpecimen, PlotFig } from './types.ts';

// Only givens. The original, tagged question is also a saved Practice key;
// attach these lab plates to its visible copy, never to the stored object.
const plates: Record<string, MaterialSpecimen | PlotFig> = {
  'hooke/transfer': { kind: 'materialSpecimen', view: 'span', item: 'cord', start: 'L', end: '2L' },
  'hooke/launcher': { kind: 'materialSpecimen', view: 'lengths', unit: 'cm', samples: [
    { length: 8, force: 0 }, { length: 5, force: null },
  ] },
  'hooke/pair-error': { kind: 'materialSpecimen', view: 'lengths', unit: 'cm', samples: [
    { length: 15, force: 2 }, { length: 22.5, force: 5 },
  ] },
  'hooke/coils': { kind: 'materialSpecimen', view: 'coils', whole: 30, short: 10 },
  'young/long-thin': { kind: 'materialSpecimen', view: 'span', item: 'wire', start: 'Test length L', end: 'Extension Δx' },
  'young/extension': { kind: 'materialSpecimen', view: 'span', item: 'wire', start: '150 cm', end: 'Extension?', force: '400 N' },
  'young/elastic-why': {
    kind: 'plot', header: 'Wire under load', sketch: true, x: { label: 'Extension', max: 1, tick: 0.2 },
    y: { label: 'Force', max: 1, tick: 0.2 },
    points: [{ x: 0, y: 0 }, { x: 0.46, y: 0.68 }, { x: 0.7, y: 0.83 }, { x: 0.96, y: 0.89 }],
    description: 'Sketch of force against extension. The line rises steeply, then bends and rises more gradually.',
  },
  'young/steel-wire': { kind: 'materialSpecimen', view: 'span', item: 'wire', start: '2.0 m', end: '+3.9 mm' },
  'material-graphs/elastic-sort': { kind: 'materialSpecimen', view: 'recovery' },
  'material-graphs/load': { kind: 'materialSpecimen', view: 'wire-end', diameter: 0.0008 },
  'material-graphs/describe': { kind: 'materialSpecimen', view: 'span', item: 'tensile', start: '100 mm', end: 'After test?' },
  'material-graphs/copper-wire': { kind: 'materialSpecimen', view: 'span', item: 'wire', start: '2.0 m', end: 'ε = 0.0040', copper: true },
  'strain-energy/stretch': { kind: 'materialSpecimen', view: 'span', item: 'spring', start: 'Unloaded', end: '+6.0 cm' },
  'strain-energy/wire-error': { kind: 'materialSpecimen', view: 'span', item: 'wire', start: 'Original length', end: '+2.2 mm', force: '60 N' },
  'strain-energy/ball-up': { kind: 'materialSpecimen', view: 'rise' },
};
export const specimenFor = (key: string) => plates[key];

export function specimenCaption(fig: MaterialSpecimen): string {
  switch (fig.view) {
    case 'common-load': return 'One load, two spring halves';
    case 'cut-wire': return 'Wire lengths before loading';
    case 'wire-end': return 'Copper wire · original diameter';
    case 'lengths': return 'Two readings on one spring';
    case 'coils': return 'Same wire, same coil diameter';
    case 'micrometer': return 'Diameter at three positions';
    case 'span': return fig.item === 'cord' ? 'Before stretching' : fig.item === 'tensile' ? 'Original gauge length' : 'Test span · change enlarged';
    case 'fracture': return 'Two samples after fracture';
    case 'rise': return 'Measure from the held position';
    case 'recovery': return 'After unloading';
  }
}

export function specimenDescription(fig: MaterialSpecimen): string {
  switch (fig.view) {
    case 'common-load': return `Two identical vertical spring halves support opposite ends of one light horizontal bar. Each half has stiffness ${Number(fig.halfStiffness.toPrecision(3))} newtons per metre. A single ${fig.totalLoad.toFixed(1)} newton weight hangs from the middle of the bar.`;
    case 'cut-wire': return `Unloaded samples from the same wire: the intact piece has length L. One piece after cutting has length L over 2, with the same diameter. The load applied in each separate test is ${fig.load} newtons.`;
    case 'wire-end': return `End-on view of a circular copper wire. Its diameter, measured from edge to edge through the centre, is ${(fig.diameter * 1000).toFixed(2)} millimetres.`;
    case 'lengths': return fig.samples.map(s => 'Spring length ' + s.length + ' ' + fig.unit +
      ' with ' + (s.force === null ? 'an unknown force.' : s.force + ' newtons.')).join(' ');
    case 'coils': return 'Identical coils. P has ' + fig.whole + ' active coils. Q has ' + fig.short + '.';
    case 'micrometer': return 'Original diameters in millimetres: ' + fig.readings.map(n => n.toFixed(2)).join(', ') + '.';
    case 'span': return fig.item === 'cord' ? 'Two pieces of the same cord. The second is twice as long before stretching.'
      : fig.item === 'tensile' ? 'Two marks on the wire start 100 millimetres apart. Their final separation is unknown.'
      : 'Test ' + fig.item + ', change enlarged. ' + fig.start + ', ' + fig.end + (fig.force ? ' at ' + fig.force : '') + '.';
    case 'fracture': return 'Two samples with the same original gauge length. One has a long narrowed neck at fracture, the other shows very little change in length.';
    case 'rise': return 'The ball is held on the compressed spring. The vertical rise starts at the centre of the held ball and ends at the centre at its highest point.';
    case 'recovery': return 'Two unloaded strips compared with their starting marks. One returns to the start, the other keeps some extension.';
  }
}

export function rubberBandDescription(shaded: boolean): string {
  const endCm = 20;
  const raw = `Rubber-band loading graph: force in newtons against extension in centimetres. The line is curved, rising from zero force at zero extension to ${bandForce(endCm / 100)} newtons at ${endCm} centimetres.`;
  return shaded ? raw + ' The area between the loading curve and the extension axis is shaded.' : raw;
}
