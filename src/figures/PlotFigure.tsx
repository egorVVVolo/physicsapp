// FIG: one curve on plain axes, alone (for "which graph?"). The points come from the lesson, computed with src/physics;
// the three graphs of one question share their axes, so only the shape tells them apart.
import { useContext } from 'react';
import { G as Group, Path } from 'react-native-svg';
import type { PlotFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { STILL, type DrawClock } from './anim';
import { DrawnPath, SheetScale } from './draw';
import { isMaterialPlot, MaterialPlot } from './MaterialPlot';
import { Axes } from './kit';

export const PLOT_VB = { w: 340, h: 234 };

// Leave one full line below the measured tick labels at the phone text minimum.
export const MEASURED_PLOT_VB = { w: 340, h: 176 };

export function PlotFigure({ fig, clock = STILL }: { fig: PlotFig; clock?: DrawClock }) {
  const { palette: p, soft } = useTheme();
  const fullPlot = useContext(SheetScale) > 0;
  if (isMaterialPlot(fig)) return <MaterialPlot fig={fig} clock={clock} />;
  const BOX = fig.measured ? {x: 48, top: 23, w: 260, h: 105} : { x: 52, top: 26, w: 258, h: 164 };
  const X = (v: number) => BOX.x + (v / fig.x.max) * BOX.w;
  const Y = (v: number) => BOX.top + BOX.h - (v / fig.y.max) * BOX.h;
  const d = `M${fig.points.map((r) => `${X(r.x).toFixed(1)},${Y(r.y).toFixed(1)}`).join(' L')}`;
  const xTicks: { x: number; label: string }[] = [];
  for (let k = fig.x.tick; !fig.sketch && k <= fig.x.max + 1e-9; k += fig.x.tick) xTicks.push({ x: X(k), label: `${+k.toFixed(6)}` });
  const yTicks: { y: number; label: string }[] = [];
  for (let k = fig.y.tick; !fig.sketch && k <= fig.y.max + 1e-9; k += fig.y.tick) yTicks.push({ y: Y(k), label: `${+k.toFixed(6)}` });
  const grid = fig.measured
    ? [...xTicks.map(t => `M${t.x},${Y(0)}V${Y(fig.y.max)}`), ...yTicks.map(t => `M${X(0)},${t.y}H${X(fig.x.max)}`)].join(' ')
    : undefined;
  if (fig.measured) xTicks.unshift({x:X(0),label:'0'});
  return (
    <Group>
      {grid && <Path d={grid} stroke={p.paperLine} strokeWidth={stroke.hair} fill="none" />}
      <Axes
        titleSize={fullPlot ? 19 : undefined}
        x0={BOX.x}
        y0={BOX.top + BOX.h}
        xEnd={BOX.x + BOX.w + 10}
        yTop={BOX.top - 8}
        xTicks={xTicks}
        yTicks={yTicks}
        xTitle={{ x: BOX.x + BOX.w + 10, y: BOX.top + BOX.h + (fig.measured ? 42 : 35), text: fig.x.label, anchor: 'end' }}
        yTitle={{ x: BOX.x + 6, y: BOX.top - 6, text: fig.y.label, anchor: 'start' }}
        clock={clock}
        pen={[0, 0.3]}
      />
      <DrawnPath clock={clock} len={900} from={0.4} to={0.9} d={d} fill="none" stroke={fig.traceInk ?? soft.A.edge} strokeWidth={fullPlot ? (fig.traceInk ? 4.6 : 4.1) : (fig.traceInk ? 3.5 : stroke.force)} strokeLinejoin="round" strokeLinecap="round" />
    </Group>
  );
}
