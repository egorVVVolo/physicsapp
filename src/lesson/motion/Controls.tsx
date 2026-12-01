import { Pressable, Text } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export function ToolButton({ label, onPress, selected = false, disabled = false }: { label: string; onPress: () => void; selected?: boolean; disabled?: boolean }) {
  const { palette: p }=useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>({minHeight:44, paddingHorizontal:13, alignItems:'center', justifyContent:'center',borderRadius:12,
      borderWidth:1,borderColor:selected?p.ink:p.lineStrong,backgroundColor:selected?p.ink:p.page,opacity:disabled?.48:pressed?.75:1})}>
    <Text style={{fontFamily:font.bodyMedium,fontSize:15,color:selected?p.page:p.ink}}>{label}</Text></Pressable>;
}
