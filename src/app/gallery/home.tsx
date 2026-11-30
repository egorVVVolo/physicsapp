// A hidden check page: the middle of Home for every lesson of the course, one under another, to see each lesson's
// drawing as it stands there. Open /gallery/home in the web version. Nothing in the app links here, and nothing is saved.
import { ScrollView, Text, View } from 'react-native';
import { NextLesson } from '@/home/NextLesson';
import { CONTENT_MAX } from '@/lesson/Frame';
import { readyRefs } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export default function HomeGallery() {
  const { palette: p } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: p.page }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 16 }}>
      <View style={{ width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 20 }}>
        {readyRefs.map(({ r }, i) => (
          <View key={r.id} testID={`home-${i}`} style={{ gap: 6 }}>
            <Text style={{ fontFamily: font.mono, fontSize: 11, color: p.muted }}>
              {i + 1} · {r.id}
            </Text>
            {/* about the room Home leaves it on a 844 pt phone */}
            <View style={{ height: 520 }}>
              <NextLesson lessonId={r.id} saved={undefined} onStart={() => {}} />
            </View>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
