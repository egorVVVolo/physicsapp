import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { EnergyTaskFig } from '@/content/types';
import { Car, Datum, Deck, Freight, Gauge, Label, useCopper, Vector, Wheel } from './energy-kit';
import { brakeGeometry, coasterGeometry, describeEnergyTask, stairsGeometry } from './energy-task';

// A field note keeps the data visible without a computed answer, a moving
// target or a scale that would tell the learner the missing quantity.
function Observation({ fig: f }: { fig: EnergyTaskFig }) {
  const { p, m, c } = useCopper();
  switch (f.scene) {
    case 'stairs': {
      const { left, base, right, top, points } = stairsGeometry(f.rise, f.run);
      const flight = points.map(pt => `L${pt.x} ${pt.y}`).join('');
      return <>
        <Path d={`M11 ${base}H${left}${flight}H${right + 41}V${base + 3}H11Z`} fill={p.drawFill} />
        <Path d={`M11 ${base}H${left}${flight}H${right + 41}`} fill="none" stroke={m.metalSide} strokeWidth={3} />
        <G transform={`translate(${left + (right - left) / 2 - 9} ${(base + top) / 2})`}>
          <Path d="M-5 -3H3L7 -25H19L21 -15H29" fill="none" stroke={p.trousers} strokeWidth={7} strokeLinejoin="round" />
          <Path d="M4 -24L10 -49" stroke={c.face} strokeWidth={16} strokeLinecap="round" />
          <Path d="M8 -46L15 -33L26 -38" fill="none" stroke={c.side} strokeWidth={7} strokeLinecap="round" />
          <Circle cx={14} cy={-62} r={8} fill={m.skinA} />
          <Path d="M5 -57Q-1 -76 18 -71L23 -66L9 -63L8 -57Z" fill={m.hairA} />
        </G>
        <Datum x={48} y={45} size={22}>{`${f.mass} kg`}</Datum>
        <Gauge x={left} y={134} length={right - left} />
        <Datum x={(left + right) / 2} y={153} size={22}>{`${f.run.toFixed(1)} m`}</Datum>
        <Gauge x={right + 51} y={top} length={base - top} vertical />
        <Datum x={right + 63} y={(base + top) / 2 + 5} anchor="start" size={22}>{`${f.rise.toFixed(1)} m`}</Datum>
      </>;
    }
    case 'orbit':
      return <>
        <Path d="M61 108A76 76 0 0 1 213 108" stroke={p.drawFillDark} strokeWidth={2} fill="none" strokeDasharray="5 5" />
        <Path d="M137 32A76 76 0 0 1 213 108" stroke={c.text} strokeWidth={3} fill="none" />
        <G transform="translate(0 -22)"><Circle cx={137} cy={130} r={24} fill={m.water} />
        <Path d="M114 126Q127 101 145 109L139 118L128 121L142 128L129 143Z" fill={m.clothB} />
        <Path d="M142 152Q154 130 158 120Q168 143 142 152Z" fill={m.waterLine} />
        </G>
        <Vector x={137} y={32} dy={44} force />
        <Vector x={213} y={108} dx={-44} force />
        <Vector x={137} y={32} dx={39} />
        <Vector x={213} y={108} dy={39} />
        <Circle cx={137} cy={32} r={8} fill={c.face} />
        <Circle cx={213} cy={108} r={8} fill={c.face} />
        <Label x={117} y={24}>A</Label>
        <Label x={232} y={114}>B</Label>
        <Datum x={126} y={71} anchor="end" color={p.forceText} size={22}>Gravity</Datum>
        <Datum x={190} y={30} anchor="start" size={22}>Velocity</Datum>
      </>;
    case 'mower': {
      const a = f.angle * Math.PI / 180;
      return <>
        <Deck y={115} x={12} width={296} />
        <Path d="M74 23L173 106" stroke={m.metalSide} strokeWidth={6} />
        <Path d="M73 23H205" stroke={p.label} strokeDasharray="4 4" strokeWidth={1.4} />
        <Path d="M119 23A45 45 0 0 1 108.5 52" stroke={p.label} strokeWidth={1.5} fill="none" />
        <Vector x={74} y={23} dx={92 * Math.cos(a)} dy={92 * Math.sin(a)} force />
        <Datum x={64} y={30} anchor="end" color={p.forceText} size={22}>{`${f.force} N`}</Datum>
        <Datum x={146} y={50} size={22}>{`${f.angle}°`}</Datum>
        <Path d="M148 101V86H177L185 68H221L236 98Z" fill={c.face} />
        <Rect x={142} y={92} width={107} height={15} rx={6} fill={c.side} />
        <Path d="M184 78H216" stroke={c.inner} strokeWidth={4} />
        <Wheel x={162} y={101} r={14} /><Wheel x={231} y={104} r={11} />
        <Vector x={213} y={141} dx={78} /><Datum x={199} y={147} anchor="end" size={22}>{`${f.distance} m`}</Datum>
      </>;
    }
    case 'return-tug': {
      const a = f.angle * Math.PI / 180;
      return <>
        <Deck y={121} x={8} width={304} />
        <Freight x={131} y={108} scale={1.18} />
        <Path d="M83 106H184Q192 106 192 99M96 117H178Q186 117 186 106M109 117V106"
          fill="none" stroke={m.metalSide} strokeWidth={6} strokeLinecap="round" />
        <Path d="M163 99H299M197 99A34 34 0 0 0 180 69.55" stroke={p.label} strokeDasharray="4 3" fill="none" />
        <Vector x={163} y={99} dx={96 * Math.cos(a)} dy={-96 * Math.sin(a)} force />
        <Vector x={109} y={117} dx={-96 * f.drag / f.force} force />
        <Datum x={219} y={24} color={p.forceText} anchor="start" size={22}>{`${f.force} N`}</Datum>
        <Datum x={214} y={82} size={22}>{`${f.angle}°`}</Datum>
        <Datum x={62} y={105} color={p.forceText} size={22}>{`${f.drag} N`}</Datum>
        <Vector x={166} y={144} dx={92} /><Datum x={150} y={150} anchor="end" size={22}>{`${f.distance} m`}</Datum>
      </>;
    }
    case 'braking':
    case 'vehicles':
      return <>
        {brakeGeometry.map(({ x, speed, force }, i) => {
          const velocity = f.scene === 'braking' ? speed : 60 * (i ? f.speedRatio : 1);
          const title = f.scene === 'braking' ? (i ? 'Twice the speed' : 'First run') : (i ? `Van   ${f.massRatio}m` : 'Car   m');
          const v = f.scene === 'braking' ? (i ? '2v' : 'v') : (i && f.speedRatio === 0.5 ? '½v' : 'v');
          return <G key={i}>
            {f.scene === 'vehicles' ? <Datum x={x + 8} y={22} size={22}>{title}</Datum> :
              <Label x={x + 8} y={23}>{title}</Label>}
            <Vector x={x - 12} y={49} dx={velocity} />
            <Datum x={x - 22} y={55} anchor="end" size={22}>{v}</Datum>
            <Deck x={x - 62} y={118} width={139} />
            <Car x={x + 6} y={118} scale={0.88} van={f.scene === 'vehicles' && i === 1} />
            {f.scene === 'braking' && <><Vector x={x + 2} y={140} dx={force} force /><Datum x={x + 19} y={146} color={p.forceText} size={22}>F</Datum></>}
          </G>;
        })}
      </>;
    case 'parking':
      return <>
        <Path d="M8 121H91L229 44H309V130H8Z" fill={p.drawFill} />
        <Path d="M8 121H91L229 44H309" stroke={m.metalSide} strokeWidth={4} fill="none" />
        <Car x={50} y={121} scale={0.55} />
        <G opacity={0.46}><Car x={269} y={43} scale={0.55} /></G>
        <G transform="translate(143 74) rotate(-29.16)"><Datum x={0} y={-3} size={22}>{`${f.route} m`}</Datum></G>
        <Gauge x={235} y={48} length={73} vertical />
        <Datum x={249} y={90} anchor="start" size={22}>{`${f.rise.toFixed(1)} m`}</Datum>
        <Label x={308} y={151} anchor="end" color={p.label} size={15}>Not to scale</Label>
      </>;
    case 'motor-boost':
      return <>
        <Deck y={115} x={10} width={300} />
        <Freight x={65} y={99} scale={0.93} />
        <Wheel x={46} y={105} r={10} /><Wheel x={84} y={105} r={10} />
        <Path d="M32 94H98" stroke={m.metalSide} strokeWidth={6} />
        <Vector x={29} y={43} dx={56} />
        <Datum x={59} y={28} size={25}>{`${f.speed} m s⁻¹`}</Datum>
        <Rect x={131} y={57} width={48} height={48} rx={12} fill={m.metalSide} />
        <Wheel x={155} y={81} r={17} />
        <Path d="M155 81H214L225 93H250" stroke={c.face} strokeWidth={6} strokeLinejoin="round" fill="none" />
        <Datum x={165} y={45} color={c.text} size={22}>{`+${f.work} J`}</Datum>
        <Path d="M272 114V43H285" stroke={p.label} strokeWidth={4} fill="none" />
        <Datum x={269} y={28} size={22}>v = ?</Datum>
        <Datum x={66} y={149} size={22}>{`${f.mass} kg`}</Datum>
        <Label x={159} y={149} color={p.label}>Motor</Label>
      </>;
    case 'serve':
    case 'bowl': {
      const serve = f.scene === 'serve';
      return <>
        {serve ? <>
          <Path d="M28 129H139M78 40V86" stroke={p.label} strokeWidth={1.6} strokeDasharray="4 4" />
          <Vector x={78} y={82} dy={-55} />
          <Circle cx={78} cy={22} r={16} stroke={p.label} strokeDasharray="3 4" strokeWidth={2} fill="none" />
          <Label x={161} y={61} anchor="start">At release</Label>
          <Datum x={161} y={126} anchor="start" color={c.text} size={27}>{`Ek = ${f.kinetic} J`}</Datum>
        </> : <>
          <Path d="M20 93H43M11 108H37M16 123H51" stroke={c.text} opacity={0.6} strokeWidth={3} strokeLinecap="round" />
          <Path d="M128 123V65M116 132H140" stroke={m.metalSide} strokeWidth={7} strokeLinecap="round" />
          <Rect x={116} y={75} width={24} height={31} rx={5} fill={m.rubber} />
          <Circle cx={128} cy={89} r={6} fill={m.metal} />
          <Vector x={62} y={54} dx={82} />
          <Datum x={162} y={60} anchor="start" color={c.text} size={28}>{`${f.speed} m s⁻¹`}</Datum>
        </>}
        <Circle cx={78} cy={107} r={28} fill={c.side} />
        <Circle cx={75} cy={104} r={24} fill={c.face} />
        <Path d="M58 90Q95 86 95 124M54 95Q90 90 90 129" stroke={m.ball} fill="none" strokeWidth={2.2} />
        <Datum x={161} y={serve ? 92 : 108} anchor="start" size={22}>{`${f.mass} kg`}</Datum>
      </>;
    }
    case 'coaster': {
      const { base, startY, crestY } = coasterGeometry(f.start, f.crest);
      const path = `M13 ${startY}H64C122 ${startY} 108 116 156 116S201 ${crestY} 239 ${crestY}H304`;
      return <>
        <Path d={path + `V${base}H13Z`} fill={p.drawFill} />
        <Path d={path} fill="none" stroke={m.metalSide} strokeWidth={4} />
        <Car x={48} y={startY} scale={0.58} />
        <Path d={`M8 ${base}H310`} stroke={p.label} strokeDasharray="4 4" />
        <Label x={99} y={35}>A</Label>
        <Circle cx={239} cy={crestY} r={5} fill={c.face} />
        <Label x={239} y={crestY - 12}>B</Label>
        <Gauge x={34} y={startY + 5} length={base - startY - 5} vertical />
        <Datum x={46} y={89} anchor="start" size={22}>{`${f.start} m`}</Datum>
        <Gauge x={292} y={crestY + 4} length={base - crestY - 4} vertical />
        <Datum x={282} y={114} anchor="end" size={22}>{`${f.crest} m`}</Datum>
        <Label x={160} y={149} color={p.label} size={15}>Reference level</Label>
      </>;
    }
    case 'skater':
      return <>
        <Path d="M12 126H117Q209 126 222 39H262V131H12Z" fill={p.drawFill} />
        <Path d="M12 126H117Q209 126 222 39H262" stroke={m.metalSide} strokeWidth={4} fill="none" />
        <Gauge x={272} y={39} length={87} vertical />
        <Datum x={284} y={90} anchor="start" size={22}>h?</Datum>
        <Label x={265} y={24}>At rest</Label>
        <Path d="M36 115H87" stroke={c.face} strokeWidth={6} strokeLinecap="round" />
        <Wheel x={44} y={121} r={5} /><Wheel x={79} y={121} r={5} />
        <Path d="M46 109L62 91L52 76L79 92L76 109" stroke={m.trousers} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d="M50 76L69 56" stroke={c.face} strokeWidth={16} strokeLinecap="round" />
        <Path d="M72 57L88 71L99 61M65 57L46 58L34 71" stroke={c.side} strokeWidth={6} strokeLinecap="round" fill="none" />
        <Circle cx={77} cy={41} r={10} fill={m.skinB} />
        <Path d="M65 43Q63 27 77 28Q88 28 89 37Z" fill={m.rubber} />
        <Vector x={112} y={49} dx={77} />
        <Datum x={157} y={31} size={25}>{`${f.speed.toFixed(1)} m s⁻¹`}</Datum>
      </>;
    case 'ramps':
      return <>
        <Path d="M12 57H309M12 132H309" stroke={p.label} strokeDasharray="5 5" />
        {[{ x: 30, run: 55, id: 'A' }, { x: 169, run: 131, id: 'B' }].map(({ x, run, id }) =>
          <G key={id} transform={`translate(${x} 57)`}>
            <Path d={`M0 0L${run} 75H0Z`} fill={p.drawFill} />
            <Path d={`M0 0L${run} 75`} fill="none" stroke={m.metalSide} strokeWidth={4} />
            <G transform={`rotate(${Math.atan2(75, run) * 180 / Math.PI})`}><Freight x={0} y={-2} scale={0.55} /></G>
            <Label x={run * 0.26} y={63}>{id}</Label>
          </G>)}
        <Gauge x={131} y={57} length={75} vertical /><Datum x={132} y={45} size={22}>H</Datum>
      </>;
    case 'coasting':
      return <>
        <Path d="M14 54L302 130V138L14 62Z" fill={m.metalSide} />
        <Path d="M14 54H302" stroke={p.label} strokeDasharray="4 4" />
        <Gauge x={289} y={54} length={72} vertical />
        <Datum x={303} y={122} anchor="end" size={22}>{`${f.drop} m`}</Datum>
        <G transform="translate(49 63) rotate(14.78)">
          <Circle cx={-16} cy={-11} r={10} fill="none" stroke={p.draw} strokeWidth={3} />
          <Circle cx={16} cy={-11} r={10} fill="none" stroke={p.draw} strokeWidth={3} />
          <Path d="M-16 -11L-8 -25L-1 -11L10 -25H-8L-1 -11H-16M16 -11L8 -31H15" stroke={c.face} strokeWidth={3} fill="none" />
          <Path d="M-1 -12L-11 -26L1 -40L9 -31" stroke={m.trousers} strokeWidth={6} fill="none" />
          <Circle cx={6} cy={-47} r={5} fill={c.side} />
        </G>
        <Vector x={94} y={44} dx={24} dy={6.33} />
        <Vector x={193} y={87} dx={78} dy={20.58} />
        <Datum x={86} y={30} anchor="start" size={25}>{`${f.start.toFixed(1)} m s⁻¹`}</Datum>
        <Datum x={215} y={79} size={25}>{`${f.end} m s⁻¹`}</Datum>
        <Datum x={265} y={30} size={22}>{`${f.mass} kg`}</Datum>
        <G transform="translate(123 107) rotate(14.78)"><Datum x={0} y={0} size={22}>{`${f.path} m`}</Datum></G>
        <Label x={17} y={147} anchor="start" color={p.label} size={15}>Not to scale</Label>
      </>;
    case 'buffer-strip':
      return <>
        <Path d="M16 53H68L176 115H303V123H16Z" fill={p.drawFill} />
        <Path d="M16 53H68L176 115" stroke={m.metalSide} strokeWidth={4} fill="none" />
        <Freight x={42} y={51} scale={0.82} />
        <Vector x={76} y={46} dx={57} />
        <Datum x={119} y={32} size={25}>{`${f.speed} m s⁻¹`}</Datum>
        <Datum x={54} y={145} size={22}>{`${f.mass} kg`}</Datum>
        <Gauge x={30} y={57} length={58} vertical />
        <Datum x={42} y={96} anchor="start" size={22}>{`${f.rise} m`}</Datum>
        <Path d="M176 115H303" stroke={c.side} strokeWidth={7} strokeDasharray="6 3" />
        <Gauge x={176} y={127} length={127} />
        <Datum x={239} y={150} size={22}>{`${f.distance} m`}</Datum>
        <G opacity={0.55}><Freight x={254} y={111} scale={0.85} /></G>
        <Vector x={240} y={110} dx={-54} force />
        <Datum x={203} y={91} color={p.forceText} size={22}>{`${f.drag} N`}</Datum>
        <Label x={244} y={47} color={c.text}>Rough strip</Label>
      </>;
    case 'engine':
      return <>
        <Car x={166} y={119} scale={1.41} />
        <Deck y={119} x={12} width={296} />
        <Vector x={242} y={58} dx={60} />
        <Datum x={307} y={39} anchor="end" size={25}>{`${f.speed} m s⁻¹`}</Datum>
        <Path d="M47 54V84H79M217 103L250 141H268" stroke={p.label} fill="none" strokeWidth={1.6} />
        <Label x={23} y={17} anchor="start" color={p.label}>Input</Label>
        <Datum x={23} y={46} anchor="start" size={22}>{`${f.input / 1000} kW`}</Datum>
        <Label x={14} y={155} anchor="start" color={p.label}>At the wheels</Label>
        <Datum x={135} y={155} anchor="start" color={c.text} size={25}>{`${f.output / 1000} kW`}</Datum>
      </>;
    case 'lift':
    case 'crane': {
      const crane = f.scene === 'crane';
      return <>
        <Path d="M13 18H160M23 18V134" stroke={m.metalSide} strokeWidth={10} strokeLinecap="round" fill="none" />
        <Path d="M27 67L77 23M134 18V47L111 64M134 47L158 64" stroke={p.label} strokeWidth={2} fill="none" />
        <Wheel x={134} y={18} r={12} />
        <Deck x={9} y={133} width={208} />
        <Freight x={134} y={94} scale={0.98} />
        <Gauge x={183} y={94} length={39} vertical />
        <Datum x={196} y={119} anchor="start" size={22}>{crane ? `${f.rise.toFixed(1)} m` : 'h'}</Datum>
        <Label x={205} y={36} anchor="start" color={p.label} size={17}>{crane ? 'Input' : 'Lift time'}</Label>
        <Datum x={205} y={75} anchor="start" size={22}>{crane ? `${f.inputW / 1000} kW` : 't'}</Datum>
        <Datum x={134} y={118} size={22}>{crane ? `${f.mass} kg` : 'm'}</Datum>
        {crane ? <Datum x={34} y={102} anchor="start" size={22}>{`${f.time.toFixed(1)} s`}</Datum> :
          <><Vector x={83} y={96} dy={-43} /><Label x={66} y={80}>v</Label></>}
      </>;
    }
    case 'pump-audit':
      return <>
        <Path d="M16 106H102V31H183" stroke={m.metalSide} strokeWidth={18} fill="none" strokeLinejoin="round" />
        <Path d="M16 104H100V29H183" stroke={m.water} strokeWidth={9} fill="none" strokeLinejoin="round" />
        <Path d="M14 46H65V119H14Z" fill={m.water} />
        <Path d="M13 46H66" stroke={m.waterLine} strokeWidth={4} />
        <Circle cx={101} cy={79} r={35} fill={c.side} />
        <Circle cx={98} cy={76} r={32} fill={c.face} />
        <Wheel x={98} y={76} r={21} />
        <Vector x={149} y={32} dx={32} />
        <Datum x={192} y={36} anchor="start" size={22}>Useful ?</Datum>
        <Datum x={15} y={144} anchor="start" size={22}>{`In  ${f.input} J`}</Datum>
        <Datum x={167} y={76} anchor="start" color={c.text} size={22}>{`Heat  ${f.heating} J`}</Datum>
        <Datum x={167} y={108} anchor="start" color={p.label} size={22}>{`Sound  ${f.sound} J`}</Datum>
        <Path d="M136 75L157 70M129 97L157 104" stroke={p.label} strokeWidth={1.6} strokeDasharray="4 3" />
      </>;
  }
}

export function EnergyTaskFigure({ fig, compact = false }: { fig: EnergyTaskFig; compact?: boolean }) {
  const { p } = useCopper();
  return <View style={{ alignSelf: 'center', width: '100%', maxWidth: compact ? 340 : 480,
    backgroundColor: p.paper, borderRadius: 16, overflow: 'hidden' }}
    accessible accessibilityRole="image" accessibilityLabel={describeEnergyTask(fig)} testID={'energy-task-' + fig.scene}>
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={{ width: '100%', aspectRatio: 320 / 168 }}>
      <Svg viewBox="0 0 320 168" width="100%" height="100%"><Observation fig={fig} /></Svg>
    </View>
  </View>;
}
