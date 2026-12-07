import { View } from 'react-native';
import { router } from 'expo-router';
import { courses } from '@/content/courses';
import { UpcomingUnit } from '@/map/CoursePicker';
import { Folio } from '@/ui/Folio';

export default function UpcomingUnits() {
  return (
    <Folio title="Upcoming units" back={() => (router.canGoBack() ? router.back() : router.replace('/learn'))}>
      <View>
        {courses
          .filter((c) => !c.ready)
          .map((c) => (
            <UpcomingUnit key={c.id} course={c} />
          ))}
      </View>
    </Folio>
  );
}
