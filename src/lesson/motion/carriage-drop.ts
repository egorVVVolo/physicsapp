import { sampleShelf, shelfExperiment } from '../../physics/projectile-lesson.ts';
import { frameSample, type MotionFrame } from '../../physics/relative-motion.ts';

const train = {
  trainVelocity: shelfExperiment.horizontalSpeed,
  passengerRelativeVelocity: 0,
  passengerStart: 0,
  lampStart: 0,
};

// The ball is released from rest in the carriage. Switch cameras at one
// instant, moving the platform post as well as the marker on the train.
export function carriageDrop(camera: MotionFrame, fraction: number) {
  'worklet';
  const { launched } = sampleShelf(shelfExperiment.landingTime * fraction);
  const scene = frameSample(launched.time, camera, train);
  return {
    ballX: launched.x + scene.lamp.position,
    markX: scene.train.position,
    drop: -launched.y,
    postX: scene.lamp.position,
  };
}
