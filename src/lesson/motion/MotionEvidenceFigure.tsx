import { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { EvidenceLabel, EvidencePanel } from './EvidencePaper';
import { BeaconBearing, DropTriggerFrames, RunwaySideView } from './WorkoutEvidenceFigures';
import { CarriageStrobe, TrainSnapshots } from './CameraEvidenceFigures';
import { DropFitPoints, WestboundGates } from './ModellingEvidenceFigures';
import { CurvedBrakeEvidence } from './CurvedBrakeEvidence';
import { inspectionClock, type MotionEvidenceId } from '@/content/motion/evidence';
import { recallTrip } from '@/physics/displacement';
import { useTheme } from '@/theme/ThemeContext';
import { motionTrace } from '@/theme/tokens';

/** The widths encode elapsed time. The stopped stretch has its own pattern, not only a hue. */
function InspectionClock() {
  const { dark, palette: p } = useTheme();
  const blue = motionTrace[dark ? 'dark' : 'light'].blue;
  const total = inspectionClock[inspectionClock.length - 1].to;
  const observation = inspectionClock.map(({ phase, from, to }) => `${phase} from ${from} to ${to} seconds`).join('; ');
  const x = (t: number) => 12 + t / total * 288;
  return <EvidencePanel title="Inspection clock" height={66}
    description={'Inspection clock. ' + observation + '.'}>
    {inspectionClock.map(({ phase, from, to }) => {
      const left = x(from), right = x(to), stop = phase === 'Stopped';
      return <G key={from}>
        <EvidenceLabel x={(left + right) / 2} y={17}>{phase}</EvidenceLabel>
        <Rect x={left} y={25} width={right - left} height={16} rx={2} fill={stop ? p.paper : blue.fill} stroke={stop ? p.ink : blue.edge} strokeWidth={1.5} />
        {stop && [1,2,3,4,5].map(n => <Line key={n} x1={left + n*(right-left)/6 - 4} x2={left + n*(right-left)/6 + 4}
          y1={38} y2={28} stroke={p.muted} strokeWidth={1.25} />)}
        <EvidenceLabel x={left} y={60}>{from} s</EvidenceLabel>
      </G>;
    })}
    <EvidenceLabel x={x(total) + 8} y={60} align="end">{total} s</EvidenceLabel>
  </EvidencePanel>;
}

function SurveyTurn() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const { start, turn, finish } = recallTrip;
  const x = (metres: number) => 24 + (metres - start) / (turn - start) * 262;
  const steps = [{ m:start, role:'Start' }, { m:finish, role:'Finish' }, { m:turn, role:'Turn' }];
  const reading = (m: number) => m < 0 ? '−' + -m : '+' + m;
  return <EvidencePanel title="Survey cart · east →" height={102}
    description={`East is positive. The cart starts at ${Math.abs(start)} metres west of zero, turns at ${turn} metres east and finishes at ${finish} metres east.`}>
    <Line x1={x(start)} y1={39} x2={x(turn)} y2={39} stroke={blue.edge} strokeWidth={3} />
    <Path d={`M${x(turn)-8} 34l8 5-8 5`} fill="none" stroke={blue.edge} strokeWidth={2.5} />
    <Line x1={x(turn)} y1={53} x2={x(finish)} y2={53} stroke={teal.edge} strokeWidth={3} strokeDasharray="5 4" />
    <Path d={`M${x(finish)+8} 48l-8 5 8 5`} fill="none" stroke={teal.edge} strokeWidth={2.5} />
    <Line x1={x(start)} y1={70} x2={x(turn)} y2={70} stroke={p.lineStrong} strokeWidth={1.25} />
    <Line x1={x(0)} y1={64} x2={x(0)} y2={77} stroke={p.ink} strokeWidth={1.3} />
    <EvidenceLabel x={x(0)} y={94}>0</EvidenceLabel>
    {steps.map(({ m, role }) => <G key={role}>
      <EvidenceLabel x={x(m)} y={19}>{role}</EvidenceLabel>
      <Circle cx={x(m)} cy={70} r={3.5} fill={p.ink} />
      <EvidenceLabel x={x(m)} y={94}>{reading(m)} m</EvidenceLabel>
    </G>)}
  </EvidencePanel>;
}

export function MotionEvidenceFigure({ id }: { id: MotionEvidenceId }) {
  switch (id) {
    case 'runway-side-view': return <RunwaySideView />;
    case 'drop-frames': return <DropTriggerFrames />;
    case 'beacon-bearing': return <BeaconBearing />;
    case 'carriage-strobe': return <CarriageStrobe />;
    case 'station-frames': return <TrainSnapshots />;
    case 'inspection-clock': return <InspectionClock />;
    case 'survey-turn': return <SurveyTurn />;
    case 'westbound-gates': return <WestboundGates />;
    case 'drop-fit-points': return <DropFitPoints />;
    case 'curved-brake-evidence': return <CurvedBrakeEvidence />;
  }
}
