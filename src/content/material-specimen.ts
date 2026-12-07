import { bandForce } from '../physics/elastic.ts';
import type { MaterialSpecimen } from './types.ts';

export function specimenCaption(fig: MaterialSpecimen): string {
  switch (fig.view) {
    case 'common-load': return 'One load, two spring halves';
    case 'cut-wire': return 'Wire lengths before loading';
    case 'wire-end': return 'Copper wire · end view';
  }
}

export function specimenDescription(fig: MaterialSpecimen): string {
  switch (fig.view) {
    case 'common-load': return `Two identical vertical spring halves support opposite ends of one light horizontal bar. Each half has stiffness ${Number(fig.halfStiffness.toPrecision(3))} newtons per metre. A single ${fig.totalLoad.toFixed(1)} newton weight hangs from the middle of the bar.`;
    case 'cut-wire': return `Unloaded samples from the same wire: the intact piece has length L. One piece after cutting has length L over 2, with the same diameter. The load applied in each separate test is ${fig.load} newtons.`;
    case 'wire-end': return `End-on view of a circular copper wire. Its diameter, measured from edge to edge through the centre, is ${(fig.diameter * 1000).toFixed(2)} millimetres.`;
  }
}

export function rubberBandDescription(shaded: boolean): string {
  const endCm = 20;
  const raw = `Rubber-band loading graph: force in newtons against extension in centimetres. The line is curved, rising from zero force at zero extension to ${bandForce(endCm / 100)} newtons at ${endCm} centimetres.`;
  return shaded ? raw + ' The area between the loading curve and the extension axis is shaded.' : raw;
}
