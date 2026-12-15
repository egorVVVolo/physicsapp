import { keepUnitsIn } from '../units.ts';

// These describe the solved experiment, not the learner’s score or last slider setting.
export const postMotionRecall: Record<string, { lead: string; evidence: string }> = keepUnitsIn({
  'free-body': {
    lead: 'Shared support',
    evidence: 'The rope pulls up with 60 N, so the floor supports about 332 N of the crate’s weight.',
  },
  'f-ma': {
    lead: 'Net force ×4',
    evidence: 'With fixed friction, doubling the pull raised net force from 50 N to 200 N.',
  },
  'normal-reaction': {
    lead: 'A higher reading',
    evidence: 'Bo’s mass was 60 kg, but the scale read 69.2 kg as the lift accelerated up.',
  },
  'terminal-velocity': {
    lead: 'A heavier stack',
    evidence: 'Drag rose with speed squared, so four nested cases fell twice as fast at 2.40 m s⁻¹.',
  },
  momentum: {
    lead: 'Rebound vs stop',
    evidence: 'With right positive, A’s rebound gave Δp = −2.00 kg m s⁻¹ and B’s stop −1.20 kg m s⁻¹.',
  },
  collisions: {
    lead: 'No net momentum',
    evidence: 'With +1.20 and −1.20 kg m s⁻¹, the trolleys stuck and stopped.',
  },
  moments: {
    lead: 'A right-angle pull',
    evidence: 'Tom pulled nearer the nut but had a longer perpendicular lever arm: 20 cm versus 15 cm.',
  },
  balance: {
    lead: 'Equal moments',
    evidence: 'A 6 N brush on a 15 cm arm balanced a 2 N handle on a 45 cm arm.',
  },
  work: {
    lead: 'A level path',
    evidence: 'Omar’s pull did 600 J over 30 m while Nadia’s upward force did none.',
  },
  'ke-gpe': {
    lead: 'Equal speed gains',
    evidence: 'The car gained 60 kJ reaching 10 m s⁻¹, then another 180 kJ reaching 20 m s⁻¹.',
  },
  conservation: {
    lead: 'Same impact speed',
    evidence: 'Without drag, C arrived first but all three stones hit the water at 23.2 m s⁻¹.',
  },
  power: {
    lead: 'Power ×8',
    evidence: 'Doubling Kira’s speed quadrupled drag, so power rose from 54 W to 432 W.',
  },
  'density-upthrust': {
    lead: 'The waterline drops',
    evidence: 'Once the block sank, it displaced 680 cm³ less water and the level fell by 1.36 cm.',
  },
  viscosity: {
    lead: 'Faster in glycerol',
    evidence: 'In Stokes’ model, doubling the diameter quadrupled terminal speed to 4.04 cm s⁻¹.',
  },
  hooke: {
    lead: 'Twice as stiff',
    evidence: 'Under a 3 N load, half the spring stretched just 3 cm because it was twice as stiff.',
  },
  young: {
    lead: 'Less stretch in B',
    evidence: 'With twice the length but four times the area, B stretched half as far: 1.091 mm.',
  },
  'material-graphs': {
    lead: 'A permanent stretch',
    evidence: 'At zero stress the wire still had a permanent strain of 3.0 × 10⁻³.',
  },
  'strain-energy': {
    lead: 'Four times the area',
    evidence: 'Doubling compression to 6 cm raised the stored energy from 0.18 J to 0.72 J.',
  },
});
