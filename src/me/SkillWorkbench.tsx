import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { lessonArt } from '@/art/lessons';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { firstSkill, type SkillRow } from './skillTrail';

const statusText = (r: SkillRow) => r.locked ? 'Locked' : r.status === 'retry' ? 'Try again' : r.status === 'practised' ? 'Practised' : 'No result yet';

export function SkillWorkbench({ rows, title, levelId, unlockBy, started }: {
  rows: SkillRow[]; title: string; levelId: string; unlockBy: string; started: ReadonlySet<string>;
}) {
  const { palette: p, level, dark } = useTheme();
  const color = level(levelColors[levelId]);
  const [picked, setPicked] = useState<{ level: string; title: string }>();
  const [expandedFor, setExpandedFor] = useState('');
  const current = (picked?.level === levelId && rows.find(r => r.title === picked.title)) || firstSkill(rows);
  if (!current) return null;
  const long = expandedFor === levelId;
  // Keep the row already in view rather than replacing it with three unrelated rows on selection.
  const defaultSkill = firstSkill(rows)!;
  const shortlist = [...new Set([defaultSkill, ...rows])].slice(0, 3);
  const visible = long || !shortlist.includes(current) ? rows : rows.filter(row => shortlist.includes(row));
  const art = lessonArt(current.lesson, dark);
  const next = current.locked ? `Finish ${unlockBy || 'the previous level'} to unlock this experiment.`
    : current.status === 'retry' ? (current.outcome === 'revealed' ? 'Last check: solution shown or no answer saved.' : 'Last check: help or partial credit.')
    : current.status === 'practised' ? 'Your latest recorded check was independent. You can try it again after a break.'
    : 'No result for this skill yet. Start with the experiment.';
  const label = current.locked ? 'See the course map' : current.variant ? 'Try one question' : current.status === 'retry' || current.status === 'practised' ? 'Revisit the lesson' : started.has(current.lesson) ? 'Continue the experiment' : 'Open the experiment';
  const go = () => current.locked ? router.push(`/learn?level=${levelId}` as Href)
    : current.variant ? router.push(`/practice/transfer-${current.variant}` as Href)
    : router.push(`/lesson/${current.lesson}` as Href);
  return (
    <View style={styles.workbench}>
      <View style={[styles.hero,{ backgroundColor: color.soft }]}>
        <View style={styles.top}>
          <View style={{flex:1,minWidth:0,gap:3}}>
            <Text style={[styles.eyeline,{color:color.text}]}>{title} · {current.status === 'retry' && !current.locked ? 'Try again' : 'Skill trail'}</Text>
          </View>
          {art && <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.art}>
            <Art xml={art.xml} width={Math.min(83, Math.round(50*art.width/art.height))} />
          </View>}
        </View>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.focusTitle,{color:p.ink}]}>{current.title}</Text>
        <Text style={[styles.note,{color:p.muted}]}>{next}</Text>
        <Pressable onPress={go} accessibilityRole="button" accessibilityLabel={`${label}: ${current.title}`}
          style={({pressed})=>[styles.go,{backgroundColor:color.main,opacity:pressed?0.82:1}]}>
          <Text style={styles.goText}>{label}</Text><Art xml={uiIcon('forward')} width={18} color="#FFFFFF" />
        </Pressable>
      </View>
      <View style={styles.lane}>
        {visible.map((row,i)=>{
          const selected=row===current;
          return <Pressable key={row.title} accessibilityRole="button" accessibilityState={{selected}} aria-pressed={selected}
            accessibilityLabel={`${row.title}, ${statusText(row)}`} onPress={()=>setPicked({level:levelId,title:row.title})}
            style={({pressed})=>[styles.stop,{opacity:pressed ? 0.72 : 1}]}>
            <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.spine}>
              {i>0&&<View style={[styles.upper,{backgroundColor:p.lineStrong}]}/>}
              {i<visible.length-1&&<View style={[styles.lower,{backgroundColor:p.lineStrong}]}/>}
              <View style={[styles.node,{borderColor:selected?color.text:p.muted,backgroundColor:selected?color.text:p.page}]} />
            </View>
            <View style={{flex:1,minWidth:0,gap:1}}>
              <Text style={[styles.skill,{color:p.ink,fontFamily:selected?font.bodyBold:font.bodyMedium}]}>{row.title}</Text>
              <Text style={[styles.status,{color:selected?color.text:p.muted}]}>{statusText(row)}</Text>
            </View>
          </Pressable>;
        })}
        {rows.length>3&&<Pressable accessibilityRole="button" accessibilityState={{expanded:long}} aria-expanded={long} onPress={()=>{if(long && !shortlist.includes(current)) setPicked(undefined);setExpandedFor(long?'':levelId)}} style={styles.more}>
          <Text style={[styles.moreText,{color:color.text}]}>{long?'Show fewer skills':`Explore all ${rows.length} skills`}</Text>
        </Pressable>}
      </View>
    </View>
  );
}


const styles=StyleSheet.create({
  workbench:{gap:10},
  hero:{paddingHorizontal:16,paddingTop:10,paddingBottom:15,borderRadius:20,gap:5},
  top:{flexDirection:'row',alignItems:'center',gap:9,minHeight:44},
  art:{width:85,height:50,alignItems:'center',justifyContent:'center'},
  eyeline:{fontFamily:font.bodySemi,fontSize:15,lineHeight:20},
  focusTitle:{fontFamily:font.display,fontSize:29,lineHeight:34},
  note:{fontFamily:font.body,fontSize:15,lineHeight:21,marginTop:1},
  go:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,paddingHorizontal:13,paddingVertical:10,minHeight:44,borderRadius:13,marginTop:5},
  goText:{fontFamily:font.displaySemi,fontSize:16,lineHeight:22,color:'#FFFFFF',flexShrink:1},
  lane:{paddingHorizontal:6}, stop:{minHeight:45,flexDirection:'row',alignItems:'center',gap:10,paddingRight:4},
  spine:{width:20,alignItems:'center',justifyContent:'center',alignSelf:'stretch'},
  upper:{position:'absolute',top:0,bottom:'50%',width:1.5},lower:{position:'absolute',top:'50%',bottom:0,width:1.5},
  node:{width:11,height:11,borderWidth:2,borderRadius:8},
  skill:{fontSize:15,lineHeight:20},status:{fontFamily:font.bodyMedium,fontSize:13,lineHeight:17},
  more:{minHeight:44,justifyContent:'center',paddingLeft:30},moreText:{fontFamily:font.bodySemi,fontSize:15,lineHeight:21}
});
