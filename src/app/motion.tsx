import { Redirect } from 'expo-router';

/** Old preview links open the app's home screen. */
export default function MotionRoute() {
  return <Redirect href="/" />;
}
