import { motionCases } from './motion.ts';
import { mechanicsCases } from './mechanics.ts';
import { matterCases } from './matter.ts';
import { keepUnitsIn } from '../units.ts';
import type { MixCase } from './types.ts';

export const mixedCases = keepUnitsIn<readonly MixCase[]>([...motionCases, ...mechanicsCases, ...matterCases]);
