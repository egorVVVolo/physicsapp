import { Circle, G, Path, Rect } from 'react-native-svg';
import type { MaterialSpecimen } from '@/content/types';
import { Ball, Bracket, EndFace, Helix, LabText, Mass, Rail, useBench } from './MaterialsBench';

export const SPECIMEN_VB = { w: 340, h: 142 };

function Piece({ x, y, length, warm = false }: { x: number; y: number; length: number; warm?: boolean }) {
  const { steel, copper } = useBench();
  const hue = warm ? copper : steel;
  return <G>
    <Rect x={x} y={y-6} width={length} height={14} rx={4} fill={hue.side} />
    <Rect x={x} y={y-6} width={length-2} height={11} rx={4} fill={hue.face} />
    <Rect x={x+2} y={y-5} width={length-6} height={3} rx={1.5} fill={hue.highlight} />
  </G>;
}

// Compact, non-interactive exam plates show givens only. In particular a
// cut wire is unloaded and the load on a pair of springs is never duplicated.
export function MaterialSpecimenFigure({ fig }: { fig: MaterialSpecimen }) {
  const { p, guide, detail, steel, copper, trace, bronze } = useBench();
  switch (fig.view) {
    case 'common-load':
      return <G>
        <Helix x={46} y={17} length={64} turns={5} />
        <Helix x={166} y={17} length={64} turns={5} />
        <Rail x={9} y={4} w={194} />
        <Rail x={32} y={80} w={148} h={10} />
        <Path d="M106 90v10" stroke={steel.edge} strokeWidth={3} />
        <Mass x={106} y={106} w={72} h={30} text={fig.totalLoad.toFixed(1)+' N'} />
        <LabText x={268} y={55} text="Each half" quiet />
        <LabText x={268} y={82} text={Number(fig.halfStiffness.toPrecision(3))+' N m⁻¹'} size={19} />
      </G>;
    case 'cut-wire':
    case 'span': {
      if (fig.view === 'cut-wire' || fig.item === 'cord') {
        const cut = fig.view === 'cut-wire';
        return <G>
          {[0, 1].map(i => {
            const long = i === (cut ? 0 : 1);
            const length = long ? 206 : 103;
            const y = 27 + i*50;
            return <G key={i}>
              <Piece x={16} y={y} length={length} warm={!cut} />
              <Bracket start={16} end={16+length} at={y+17} />
              <LabText x={length+32} y={y+6} anchor="start" text={cut ? long ? 'L' : 'L / 2' : long ? '2L' : 'L'} size={19} />
            </G>;
          })}
          <LabText x={16} y={130} anchor="start" text={cut ? 'Each test: '+fig.load+' N' : 'Same pull'} />
          <LabText x={324} y={130} anchor="end" text="Same diameter" quiet />
        </G>;
      }
      const tensile = fig.item === 'tensile';
      const spring = fig.item === 'spring';
      const x = 26;
      const end = tensile ? 287 : 183;
      const extended = tensile ? end : 265;
      return <G>
        <Bracket start={x} end={end} at={39} />
        <LabText x={(x+end)/2} y={25} text={fig.start} size={19} />
        {spring ? <Helix x={x} y={72} length={extended-x} turns={13} horizontal />
          : <Piece x={x} y={71} length={extended-x} warm={fig.copper} />}
        <Rail x={7} y={51} w={22} h={42} />
        <Path d={'M'+end+',43V106'} stroke={detail} strokeDasharray="4 4" strokeWidth={1.8} />
        {tensile ? <Rect x={end-3} y={59} width={6} height={26} rx={3} fill={p.ink} />
          : <G>
            <Rect x={extended-3} y={59} width={6} height={26} rx={3} fill={trace} />
            <Path d={'M'+(extended+8)+',71H325m-12,-9l12 9 -12 9'} stroke={p.force} strokeWidth={4}
              strokeLinejoin="round" fill="none" strokeLinecap="round" />
            {fig.force && <LabText x={297} y={47} text={fig.force} ink={p.forceText} size={18} />}
            <Bracket start={end} end={extended} at={101} ink={trace} />
          </G>}
        <LabText x={(end+extended)/2} y={128} anchor={tensile?'end':'middle'} text={fig.end} ink={trace} size={18} />
      </G>;
    }
    case 'wire-end':
      return <G>
        <EndFace x={95} y={68} radius={57} warm />
        <LabText x={236} y={57} text="Diameter" quiet />
        <LabText x={236} y={88} size={23} text={(fig.diameter*1000).toFixed(2)+' mm'} />
      </G>;
    case 'micrometer':
      return <G>
        <Piece x={19} y={16} length={302} />
        {fig.readings.map((d, i) => <G key={i}>
          <Path d={'M'+(56+i*113)+',15V53'} stroke={detail} strokeDasharray="4 3" strokeWidth={2} />
          <Circle cx={56+i*113} cy={16} r={5} fill={p.ink} />
          <EndFace x={56+i*113} y={76} radius={d*60} />
          <LabText x={56+i*113} y={132} text={d.toFixed(2)+' mm'} size={18} />
        </G>)}
      </G>;
    case 'coils':
      return <G>
        {[fig.whole, fig.short].map((turns, i) => <G key={i}>
          <Helix x={8} y={31+i*75} length={turns*6.8} turns={turns} horizontal radius={19} />
          <LabText x={325} y={37+i*75} anchor="end" text={(i ? 'Q: ' : 'P: ')+turns+' coils'} size={17} />
        </G>)}
      </G>;
    case 'lengths': {
      const scale = 200 / Math.max(...fig.samples.map(s => s.length));
      return <G>
        {fig.samples.map((s, i) => {
          const y = 34+i*67;
          const end = 15 + s.length*scale;
          return <G key={i}>
            <Helix x={15} y={y+7} length={end-15} turns={11} horizontal radius={14} />
            <Rect x={10} y={y-10} width={7} height={36} rx={3} fill={steel.edge} />
            <Rect x={end-2} y={y-10} width={7} height={36} rx={3} fill={steel.edge} />
            <LabText x={(15+end)/2} y={y-14} text={s.length.toFixed(fig.unit==='cm'?1:0)+' '+fig.unit} />
            <LabText x={322} y={y+12} text={(s.force ?? '?')+' N'} anchor="end" size={18} ink={s.force===null?bronze:trace} />
          </G>;
        })}
      </G>;
    }
    case 'rise':
      return <G>
        <Helix x={94} y={97} length={32} turns={5} radius={20} />
        <Rail x={48} y={127} w={92} h={12} />
        <Ball x={94} y={79} r={18} />
        <Circle cx={94} cy={22} r={17} stroke={detail} strokeWidth={2.2} strokeDasharray="5 4" fill="none" />
        <Path d="M94 22H167M94 79H167" stroke={detail} strokeDasharray="4 4" strokeWidth={1.8} />
        <Bracket start={22} end={79} at={168} vertical ink={trace} />
        <LabText x={188} y={27} anchor="start" quiet text="Highest point" />
        <LabText x={188} y={84} anchor="start" text="Held" />
        <LabText x={188} y={56} anchor="start" text="Δh" ink={trace} size={18} />
      </G>;
    case 'fracture':
      return <G>
        <Path d="M14 23H98Q133 23 153 38L148 45Q121 51 98 51H14Z M164 46L169 38Q189 23 225 23H322V51H225Q188 51 164 46Z"
          fill={copper.face} stroke={copper.edge} strokeWidth={2} />
        <Path d="M20 28H98Q128 28 142 37 M185 35Q207 28 225 28H316" stroke={copper.highlight} fill="none" strokeWidth={4} />
        <Path d="M14 88H103L97 98 104 106 98 116H14Z M116 88H204V116H110L116 106 109 98Z"
          fill={steel.face} stroke={steel.edge} strokeWidth={2} />
        <Path d="M20 93H94 M120 93H198" stroke={steel.highlight} strokeWidth={4} />
        <LabText x={219} y={108} anchor="start" text="Little change" quiet />
      </G>;
    case 'recovery':
      return <G>
        <LabText x={215} y={22} text="Original end" quiet />
        <Path d="M215 30V134" stroke={detail} strokeDasharray="4 4" strokeWidth={2} />
        <Piece x={18} y={55} length={197} />
        <Piece x={18} y={105} length={283} warm />
        <Bracket start={215} end={301} at={127} ink={bronze} />
        <Rect x={11} y={38} width={14} height={85} rx={4} fill={steel.side} />
        <Path d="M14 42V118" stroke={guide} strokeWidth={2} />
      </G>;
  }
}
