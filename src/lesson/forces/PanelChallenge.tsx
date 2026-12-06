import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { assessPanel, directions, model, names, parsePanelDraft, siteNames, sites, type Arrow, type Direction, type Draft, type Drawing, type Kind, type Site } from '@/physics/panel-forces';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { Body, Title } from '../text';

const coordinates: Record<Site, [number, number]> = { A: [50,79], M: [150,72], G: [198,72], B: [250,79] };
const offsets: Record<Direction, [number, number]> = { up: [0,-41], down: [0,41], left: [-35,0], right: [35,0] };
const outward: Record<Direction, string> = {up:'Up',down:'Down',left:'Left',right:'Right'};

function PanelSheet({ drawing, active, showBalance }: { drawing: Drawing; active: Site | null; showBalance: boolean }) {
  const { palette: p } = useTheme();
  return <View style={[s.sheet,{backgroundColor:p.paper,borderColor:p.paperLine}]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.svg}>
      <Svg width="100%" height="100%" viewBox="0 0 300 145">
        <Rect x={18} y={65} width={264} height={14} rx={2} fill={p.drawFill} stroke={p.draw} strokeWidth={2} />
        {(['A','B'] as const).map(site => {
          const [x,y]=coordinates[site];
          return <G key={site}>
            <Path d={`M${x-12} ${y} h24 M${x-10} ${y+2} l10 12 10 -12 M${x-15} ${y+19} h30`} stroke={p.draw} strokeWidth={1.6} fill="none" />
            <Circle cx={x-5} cy={y+16} r={2.2} stroke={p.draw} fill={p.paper} />
            <Circle cx={x+5} cy={y+16} r={2.2} stroke={p.draw} fill={p.paper} />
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
              : <Circle cx={x} cy={y} r={2.6} fill={p.draw} />}
            {a && <G>
              <Line x1={x} y1={y} x2={x2} y2={y2} stroke={p.force} strokeWidth={2.8}/>
              <Path d={`M${x2-ux*8-uy*4} ${y2-uy*8+ux*4} L${x2} ${y2} L${x2-ux*8+uy*4} ${y2-uy*8-ux*4}`} stroke={p.force} strokeWidth={2.8} fill="none" />
              <SvgText x={x2+(ux>0?-4:4)} y={y2+(dy===0?-5:dy<0?-4:-1)} textAnchor={ux>0?'end':'start'} fontFamily={font.bodyBold} fontSize={15} fill={p.forceText}>{a.kind==='weight'?'W':a.kind==='normal'?'N':'P'}</SvgText>
            </G>}
            <SvgText x={x} y={141} textAnchor="middle" fill={p.ink} fontFamily={font.mono} fontSize={15}>{site}</SvgText>
          </G>;
        })}
      </Svg>
    </View>
    <Text style={[s.caption,{color:p.muted}]}>{showBalance ? 'In the balanced diagram the right support carries more of the weight.' : 'Sketch, not to scale · G is right of the midpoint.'}</Text>
  </View>;
}

const summary = (arrows: Drawing) => sites.flatMap(site => {
  const a = arrows[site];
  return a ? [`${site}: ${names[a.kind]} ${a.direction}`] : [];
}).join('; ');

export function PanelChallenge({ screen, saved, onDraft, onNext }: { screen: ChallengeScreen; saved?: string; onDraft: (s: string) => void; onNext: () => void }) {
  const { palette:p } = useTheme();
  const [draft,setDraft] = useState(() => parsePanelDraft(saved));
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
  return <Frame footer={<MainButton label={decided?'Finish challenge':'Check diagram'} disabled={!decided && (!Object.keys(draft.drawing).length || !!site)}
    onPress={decided ? onNext : () => save({...draft,checked:true})} />}>
    <Title>{draft.model?'Model diagram':'Isolate the panel'}</Title>
    <Body>{screen.prompt}</Body>
    <PanelSheet drawing={displayed} active={site} showBalance={decided} />
    {!decided && <Body>{screen.hint}</Body>}
    {draft.checked && <Body accessibilityLiveRegion="polite">{draft.model?screen.solution:assessment.feedback}</Body>}
    {decided && <Body>This optional sketch does not change your lesson mark.</Body>}
    {!decided && <View style={s.editor}>
      <Text accessibilityRole="header" style={[s.editorTitle,{color:p.ink}]}>{site ? (kind ? `At ${site} · which direction?` : `At ${site} · which force?`) : 'Choose where an arrow starts'}</Text>
      <View style={s.tools}>
        {!site && sites.map(a=><ToolButton key={a} label={siteNames[a]} onPress={()=>select(a)}/>)}
        {site && !kind && (Object.keys(names) as Kind[]).map(k=><ToolButton key={k} label={names[k]} onPress={()=>choose(k)}/>)}
        {site && kind && directions.map(d=><ToolButton key={d} label={outward[d]} onPress={()=>place({kind,direction:d})}/>)}
      </View>
      {site && <View style={s.tools}>
        <ToolButton label="Cancel edit" onPress={cancel}/>
        {draft.drawing[site] && <ToolButton label={`Remove arrow at ${site}`} onPress={()=>place()}/>}
      </View>}
    </View>}
    <Body accessibilityLiveRegion="polite">{`Your diagram: ${summary(draft.drawing)||'no arrows yet'}.`}</Body>
    {draft.checked && !decided && <ToolButton label="Compare with model" onPress={()=>{cancel(); save({...draft,model:true});}} />}
    {draft.model && <Body>{`Model: ${summary(model)}.`}</Body>}
    {!decided && <ToolButton label="Skip optional challenge" onPress={onNext}/>}
  </Frame>;
}

const s=StyleSheet.create({
  sheet:{alignSelf:'stretch',borderWidth:1,borderRadius:radius.m,paddingHorizontal:8,paddingVertical:8,gap:5},
  svg:{width:'100%',maxWidth:420,aspectRatio:300/145,alignSelf:'center'},
  caption:{fontFamily:font.bodyMedium,fontSize:14,lineHeight:20},
  editor:{gap:10},editorTitle:{fontFamily:font.bodyBold,fontSize:18,lineHeight:24},
  tools:{flexDirection:'row',flexWrap:'wrap',gap:7},
});
