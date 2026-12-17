import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { assessPanel, directions, model, names, parsePanelDraft, siteNames, sites, type Arrow, type Direction, type Draft, type Drawing, type Kind, type Site } from '@/physics/panel-forces';
import { useRig, Wheel } from '@/figures/forces/Studio';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { Body, Prompt } from '../text';

const coordinates: Record<Site, [number, number]> = { A: [50,79], M: [150,72], G: [198,72], B: [250,79] };
const offsets: Record<Direction, [number, number]> = { up: [0,-41], down: [0,41], left: [-35,0], right: [35,0] };
const outward: Record<Direction, string> = {up:'Up',down:'Down',left:'Left',right:'Right'};

type SheetProps = {
  drawing: Drawing; active: Site | null; balanced: boolean; modelVisible: boolean;
  onSelect?: (point: Site) => void;
};

function PanelSheet({ drawing, active, balanced, modelVisible, onSelect }: SheetProps) {
  const { p, enamel, shade, rim, gold, brass, light, black } = useRig();
  const [width, setWidth] = useState(0);
  const label = (modelVisible ? 'Model: ' : 'Your diagram: ') + (summary(drawing) || 'no arrows yet') + '.';
  // The closest pins are 48 units apart. Keep all four touch targets distinct
  // even when a split-screen window leaves less space than a 320 pt phone.
  const aligned = width * (coordinates.G[0] - coordinates.M[0]) / 300 >= touch;
  const showBalance = balanced && onSelect === undefined;
  return <View style={[s.sheet, { backgroundColor: p.paper }]} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    <View accessible accessibilityRole="image" accessibilityLabel={label} aria-label={label} style={s.svg}>
      <Svg aria-hidden width="100%" height="100%" viewBox="0 0 300 130">
        <Path d="M18 65 L28 57 H292 L282 65Z" fill={rim} />
        <Path d="M282 65 L292 57 V70 L282 79Z" fill={shade} />
        <Rect x={18} y={65} width={264} height={14} rx={2} fill={shade} />
        <Rect x={18} y={64} width={264} height={12} rx={2} fill={enamel} />
        <Path d="M21 65 H280" stroke={light} strokeWidth={1.6} opacity={0.75} />
        {/* A denser insert on the right explains why G is offset from M. */}
        <Path d="M220 64 L229 57 H269 L260 64Z" fill={gold} />
        <Rect x={220} y={64} width={40} height={15} rx={1} fill={brass} />
        {[225, 233, 241, 249, 257].map(x => <Rect key={x} x={x - 2} y={65} width={5} height={11} rx={1} fill={gold} />)}
        {(['A','B'] as const).map(site => {
          const [x,y]=coordinates[site];
          return <G key={site}>
            <Path d={`M${x-13} ${y} h26 l-7 12 h-12Z`} fill={rim} stroke={shade} strokeWidth={2} />
            <Path d={`M${x-17} ${y+22} h34`} stroke={p.draw} strokeWidth={3} strokeLinecap="round" />
            <Wheel x={x-6} y={y+16} r={5} />
            <Wheel x={x+6} y={y+16} r={5} />
          </G>;
        })}
        {sites.map(site => {
          const [x,y]=coordinates[site];
          const a=drawing[site];
          // A finished model balances both force and moment for the printed G location.
          const span=coordinates.B[0]-coordinates.A[0], right=(coordinates.G[0]-coordinates.A[0])/span;
          const [dx,dy]=a ? showBalance ? [0,site==='G'?51:-51*(site==='A'?1-right:right)] : offsets[a.direction] : [0,0];
          const x2=x+dx, y2=y+dy, len=Math.hypot(dx,dy)||1, ux=dx/len, uy=dy/len;
          return <G key={site}>
            {active===site && <Circle cx={x} cy={y} r={9} fill="none" stroke={p.draw} strokeDasharray="3 2" />}
            {site==='G' ? <G><Circle cx={x} cy={y} r={5} fill={p.paper} stroke={p.draw} strokeWidth={1.5} />
              <Path d={`M${x-5} ${y}h10 M${x} ${y-5}v10`} stroke={p.draw} /></G>
              : <Circle cx={x} cy={y} r={3.5} fill={black} stroke={light} strokeWidth={1.2} />}
            {a && <G>
              <Line x1={x} y1={y} x2={x2} y2={y2} stroke={p.force} strokeWidth={4.5}/>
              <Path d={`M${x2-ux*12-uy*6} ${y2-uy*12+ux*6} L${x2} ${y2} L${x2-ux*12+uy*6} ${y2-uy*12-ux*6}`} stroke={p.force} strokeWidth={4.5} fill="none" />
              <SvgText x={x2+(ux>0?-4:4)} y={y2+(dy===0?-5:dy<0?-4:-1)} textAnchor={ux>0?'end':'start'} fontFamily={font.bodyBold} fontSize={20} fill={p.forceText}>{a.kind==='weight'?'W':a.kind==='normal'?'N':'P'}</SvgText>
            </G>}
          </G>;
        })}
      </Svg>
    </View>
    <View style={[s.pins, !onSelect && s.staticPins]}>
      {sites.map(site => {
        const picked = active === site;
        const arrow = drawing[site];
        const position = aligned ? { position: 'absolute' as const, left: (coordinates[site][0] / 3 + '%') as `${number}%`, marginLeft: -touch / 2 } : null;
        const symbol = <Text style={[s.letter, { color: picked ? p.page : arrow ? p.forceText : p.ink }]}>{site}</Text>;
        if (!onSelect) return <View key={site} style={[s.staticPin, position]}>{symbol}</View>;
        return (
          <Pressable key={site} accessibilityRole="button" accessibilityLabel={siteNames[site]}
            accessibilityHint={arrow ? `Edit ${names[arrow.kind]} ${arrow.direction}` : 'Place a force here'}
            accessibilityState={{ selected: picked }} onPress={() => onSelect(site)}
            style={({ pressed }) => [s.pin, position, { opacity: pressed ? .7 : 1,
              backgroundColor: picked ? p.ink : p.page,
              borderColor: picked ? p.ink : arrow ? p.force : p.lineStrong }]}>
            {symbol}
          </Pressable>
        );
      })}
    </View>
  </View>;
}

const summary = (arrows: Drawing) => sites.flatMap(site => {
  const a = arrows[site];
  return a ? [`${site}: ${names[a.kind]} ${a.direction}`] : [];
}).join('; ');

export function PanelChallenge({ screen, saved, onDraft, onNext }: { screen: ChallengeScreen; saved?: string; onDraft: (s: string) => void; onNext: () => void }) {
  const { palette:p } = useTheme();
  const [draft,setDraft] = useState(() => parsePanelDraft(saved));
  const [setup, setSetup] = useState(false);
  const [compare, setCompare] = useState(false);
  const [site,select] = useState<Site|null>(null), [kind,choose] = useState<Kind|null>(null);
  const assessment=assessPanel(draft.drawing), solved=draft.checked && assessment.correct;
  const decided=solved || draft.model, displayed=draft.model ? model : draft.drawing;
  function save(d: Draft) { setDraft(d); onDraft(JSON.stringify({v:1,...d})); }
  function cancel() { select(null); choose(null); }
  function place(arrow?: Arrow) {
    if (!site) return;
    const drawing={...draft.drawing};
    if (arrow) drawing[site]=arrow; else delete drawing[site];
    save({drawing,checked:false,model:false}); cancel();
  }
  const modelVisible = draft.model && !compare;
  const hasArrows = Object.keys(draft.drawing).length > 0;
  const checking = !site && draft.checked && !decided;
  const action = setup ? 'Back to sketch' : decided ? 'Finish challenge' : checking ? 'Edit diagram' : 'Check diagram';
  const step = setup ? 1 : compare ? 2 : modelVisible ? 3 : solved ? 4 : checking ? 5 : site ? kind ? 6 : 7 : 0;
  function submit() {
    if (setup) setSetup(false);
    else if (decided) onNext();
    else save({ ...draft, checked: !checking });
  }
  function selectPin(point: Site) {
    select(point);
    choose(null);
  }
  const header = setup ? 'The setup' : compare ? 'Your sketch' : draft.model ? 'Model diagram'
    : solved ? 'All forces accounted for' : checking ? 'Check your sketch'
    : site ? kind ? `Direction at ${site}?` : siteNames[site] : 'Forces on the panel';
  return (
    <Frame scrollToTop={step} footer={<MainButton label={action}
      resultStatus={setup || site ? undefined : draft.model ? 'shown' : solved ? 'correct' : checking ? 'incorrect' : undefined}
      disabled={!setup && !decided && (!hasArrows || !!site)} onPress={submit} />}>
      <View style={s.editor}>
        <Prompt>{header}</Prompt>
        {!setup && !site && !decided && !checking && !hasArrows &&
          <Body style={s.review}>A non-uniform panel rests on two smooth supports.</Body>}
      </View>
      {setup && <Body>{screen.prompt}</Body>}
      <PanelSheet drawing={compare ? draft.drawing : displayed} active={site}
        balanced={!compare && decided} modelVisible={modelVisible}
        onSelect={setup || decided ? undefined : selectPin} />
      {setup ? <Body>{screen.hint}</Body> : site ? <>
        <View style={s.editor}>
          {kind && <Text style={[s.note,{ color: p.muted }]}>{names[kind]}</Text>}
          <View style={s.tools}>
            {!kind && (Object.keys(names) as Kind[]).map(k=><ToolButton key={k} label={names[k]} onPress={()=>choose(k)}/>)}
            {kind && directions.map(d=><ToolButton key={d} label={outward[d]} onPress={()=>place({kind,direction:d})}/>)}
          </View>
        </View>
        <View style={s.tools}>
          <ToolButton label="Cancel edit" onPress={cancel}/>
          {draft.drawing[site] && <ToolButton label={`Remove arrow at ${site}`} onPress={()=>place()}/>}
        </View>
      </> : decided ? <>
        <Body style={s.review} accessibilityLiveRegion="polite">{compare ? summary(draft.drawing) + '.'
          : modelVisible ? screen.solution : assessment.feedback}</Body>
        {solved && <Body style={[s.note,{ color: p.muted }]}>G is closer to B, so B carries more of the weight.</Body>}
        {draft.model && <ToolButton label={compare ? 'Back to model' : 'Show my sketch'} onPress={()=>setCompare(!compare)} />}
      </> : <>
        {checking ? <Body style={s.review} accessibilityLiveRegion="polite">{assessment.feedback}</Body>
          : <Body style={[s.note,{ color: p.muted }]} accessibilityLiveRegion="polite">{hasArrows
            ? summary(draft.drawing) + '.' : 'Tap a letter to add a force. M marks the middle. G marks the centre of gravity.'}</Body>}
        {checking && <ToolButton label="Compare with model" onPress={()=>save({...draft,model:true})} />}
        {!checking && <View style={s.links}>
          <Pressable accessibilityRole="button" onPress={() => setSetup(true)} style={s.link}>
            <Text style={[s.linkText,{color:p.muted}]}>Setup</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Skip optional challenge" onPress={onNext} style={s.link}>
            <Text style={[s.linkText,{color:p.muted}]}>Skip challenge</Text>
          </Pressable>
        </View>}
      </>}
    </Frame>
  );
}

const s=StyleSheet.create({
  sheet: { alignSelf: 'center', width: '100%', maxWidth: 380, borderRadius: 20, paddingBottom: 8 },
  svg: { width: '100%', aspectRatio: 300/130 },
  pins: { height: touch, flexDirection: 'row', justifyContent: 'space-evenly' },
  staticPins: { height: 24 },
  staticPin: { width: touch, alignItems: 'center' },
  pin: { width: touch, height: touch, borderWidth: 1, borderRadius: touch / 2, alignItems: 'center', justifyContent: 'center' },
  letter: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 24 },
  note: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  editor: { gap: 6 },
  review: { fontSize: 17, lineHeight: 24 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  link: { minWidth: touch, minHeight: touch, justifyContent: 'center' },
  linkText: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, textDecorationLine: 'underline' },
});
