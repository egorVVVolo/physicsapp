// Reviewed against the WPH11 lesson IDs in the I52 contract. Titles are replaceable copy.
import { lessons } from '../../content/lessons.ts';
import { questionIds } from '../../content/types.ts';
import { readyRefs } from '../progress.ts';
import { itemsOf } from '../logic.ts';
import { isSelfMarked, pairedNumericChecks } from '../self-marking.ts';
import { freshBank } from '../../practice/fresh-bank.ts';
import { checks, type Format, type Pilot } from './graph.ts';

export const catalogueVersion = 1;
export const skillsById = new Map<string, {
  action: string; requires: string[]; related: string[]; specs: number[];
}>();
export const aliases = new Map<string, string>();
export type Anchor = {
  lesson: string; part: string; skill: string; family: string; format: Format;
  revision: number | null; marks: number; source: 'run' | 'fresh'; prompt: string;
};
export const bindings = new Map<string, Anchor>();
const refs = new Map(readyRefs.map(({ r }) => [r.id, r]));
const words = (s: string) => s.split(' ').filter(Boolean);

// A prerequisite explains an operation. Neither kind of edge controls lesson access.
// Each binding names a single observation. A second part of the same card shares its family.
function define(lesson: string, id: string, action: string, parts: string, fresh = '', requires = '', related = '') {
  const skill = lesson + '.' + id;
  const content = lessons[lesson];
  if (!content || skillsById.has(skill)) throw Error(skill);
  skillsById.set(skill, { action, requires: words(requires), related: words(related), specs: [...refs.get(lesson)!.spec] });
  const put = (key: string, data: Omit<Anchor,'lesson'|'skill'|'revision'>) => {
    if (bindings.has(key)) throw Error('Duplicate binding ' + key);
    bindings.set(key, { ...data, skill, lesson, revision: content.progressRevision ?? null });
  };
  for (const part of words(parts)) {
    const screen = content.skillCheck.find(s => questionIds(s).includes(part));
    if (!screen || isSelfMarked(content, part)) throw Error(lesson + '/' + part);
    const item = screen.kind === 'examCard' ? screen.parts.find(p => screen.id + '.' + p.id === part)! : screen;
    const pilot = checks[lesson as Pilot]?.[part];
    if (pilot) aliases.set(pilot[0], skill);
    const format = item.kind === 'response' ? 'apply' : item.kind === 'build' ? 'guided' : 'recognise';
    put(lesson + '/' + part, { part, source: 'run', format: pilot?.[2] ?? format,
      family: pilot?.[1] ?? lesson + '/' + screen.id, marks: 'marks' in item ? Number(item.marks) : pairedNumericChecks.has(lesson + '/' + part) ? 2 : 1,
      prompt: 'text' in item ? String(item.text) : 'prompt' in item ? String(item.prompt) : action });
  }
  for (const part of words(fresh)) {
    const item = freshBank.find(i => i.id === part && !i.starter && i.lessonId === lesson);
    if (!item) throw Error(part);
    put('fresh/' + part, { part, source: 'fresh', family: item.familyId, marks: 1,
      format: item.screen.kind === 'choice' ? 'recognise' : 'apply', prompt: item.screen.prompt });
  }
}

define('average-speed','whole','Divide total distance by elapsed time','photo-speed-si','pace-turn pace-share pace-laps pace-gap pace-switch');
define('average-speed','pause','Include stationary time in the journey clock','','pace-wait','average-speed.whole');
define('distance-direction','path','Add distances along a route','yard-distance');
define('distance-direction','net','Find signed displacement from endpoints','','route-home route-left route-origin');
define('distance-direction','mean','Use signed displacement for average velocity','yard-velocity','route-leg route-pair route-corner','distance-direction.net','average-speed.whole');
define('distance-direction','class','Distinguish vectors from scalars','vector-pair');
define('position-graph','mean','Use the secant gradient for average velocity','','slope-whole','distance-direction.mean');
define('position-graph','gradient','Read velocity from a position gradient','stop-at-seven sled-tangent','slope-basement slope-tangent slope-stop slope-parallel','','distance-direction.mean');
define('position-graph','turn','Distinguish a turning point from crossing zero','turn-or-cross','slope-post','position-graph.gradient');
define('velocity-graph','direction','Read motion direction from velocity','hoist-velocity-trace','area-back','','distance-direction.net');
define('velocity-graph','slope','Find acceleration from a velocity gradient','carriage-acceleration greenhouse-cart.gradient','','','position-graph.gradient');
define('velocity-graph','legs','Compare final position and path length when the legs swap order','','area-order','','distance-direction.net');
define('velocity-graph','area','Combine signed areas for displacement','greenhouse-cart.displacement','area-belt area-duration area-return','velocity-graph.direction');
define('velocity-graph','distance','Combine area magnitudes for distance','greenhouse-cart.distance','area-odometer','velocity-graph.direction','velocity-graph.area');
define('another-seat','relative','Subtract velocities in the same frame','camera-speed overtake','','distance-direction.net');
define('constant-acceleration','sign','Choose signs of velocity and acceleration','','brake-flashes brake-pair brake-equation','','velocity-graph.direction');
define('constant-acceleration','kinematics','Solve for motion with constant acceleration','without-time gate westbound-gate scan-displacement','brake-ferry brake-crossing brake-rewind','','velocity-graph.slope');
define('measuring-g','fit','Infer g from a fitted slope','fit','','','position-graph.gradient');
define('measuring-g','fall','Apply a signed acceleration in free fall','downward','','constant-acceleration.kinematics');
define('adding-vectors','component','Resolve from the stated reference axis','north-ref');
define('adding-vectors','sum','Combine vectors to find a resultant','result scaled-route','','','adding-vectors.component');
define('one-clock','flight','Find flight time from vertical motion','time','','measuring-g.fall');
define('one-clock','range','Use a shared flight time for horizontal motion','range tray-transfer','','one-clock.flight');
define('motion-workout','intersection','Distinguish equal velocities from equal accumulated areas','same-speed-or-place','','velocity-graph.area');
define('motion-workout','timing','Identify the timing event in video frames','cp1-trigger');
define('free-body','system','Identify forces acting on the named body','table ladder-card.a','body-wall body-tray');
define('free-body','resultant','Combine forces along an axis','pole ice ladder-card.b','body-ring','free-body.system');
define('f-ma','inertia','Identify the net force during coasting or braking','book-graph puck','','free-body.system');
define('f-ma','tension','Distinguish an internal force from the driving force','tow.b','','free-body.system');
define('f-ma','acceleration','Relate net force and acceleration','rocket tow.a','mass-race mass-glider mass-supply','free-body.resultant');
define('normal-reaction','reading','Relate support force to vertical acceleration','down-slow free-fall passenger.a passenger.b','normal-gym normal-parcel normal-cat','f-ma.acceleration');
define('normal-reaction','pairs','Distinguish interaction partners from balanced forces','scales-sort','','free-body.system');
define('terminal-velocity','drag','Predict motion as drag changes','cyclist tuck down shuttle.a shuttle.b','drag-ballast drag-pod drag-tunnel','f-ma.acceleration');
define('momentum','signed','Multiply mass in kg by signed velocity','drop-error','mv-meter','','velocity-graph.direction');
define('momentum','change','Subtract signed initial momentum from final momentum','tennis rebound.a','mv-rewind','momentum.signed');
define('momentum','total','Add momenta on a common axis','skaters','mv-cancel','momentum.signed');
define('collisions','system','Conserve total momentum for an isolated system','wagons gliders falling release.a release.b','collision-catch collision-push collision-edge','momentum.total');
define('moments','arm','Use perpendicular distance to a force line','pedal wheel slide bolt.a bolt.b','moment-slide moment-crane moment-hatch','','adding-vectors.component');
define('balance','pivot','Balance moments about one pivot','barrow moment-about any trestles.a','balance-stage balance-clip balance-scales','moments.arm');
define('balance','reaction','Balance support forces vertically','trestles.b','','free-body.resultant','balance.pivot');
define('work','projection','Find work from force along displacement','mower work-sort stairs.a stairs.b','work-tray work-brake work-angle','','adding-vectors.component');
define('work','unit','Express work in base units','joule');
define('ke-gpe','kinetic','Use the square of speed in kinetic energy','cricket braking half-speed serve.a','stores-race stores-mass');
define('ke-gpe','height','Relate height change to potential energy','serve.b','stores-lift');
define('conservation','budget','Account for transfers between energy stores','coaster skater ramps freewheel.a freewheel.b','budget-rough budget-sled budget-ball','','ke-gpe.kinetic ke-gpe.height work.projection');
define('power','rate','Relate power to transfer rate or force and speed','car lift-power crane.a','rate-lift','work.projection');
define('power','efficiency','Compare useful and supplied energy or power','max-eff crane.b','rate-fan rate-winch','','power.rate');
define('density-upthrust','density','Find mass from density and volume','','float-stone');
define('density-upthrust','equilibrium','Balance upthrust against weight and other forces','forces river ice.a ice.b','float-anchor','free-body.resultant');
define('density-upthrust','buoyancy','Use the weight of displaced fluid','balloon','float-twins','','density-upthrust.density');
define('viscosity','speed','Measure steady speed between two marks','','drag-frames','','average-speed.whole');
define('viscosity','steady','Identify steady motion and balance drag','bubble fall-method.a','','terminal-velocity.drag');
define('viscosity','stokes','Check and apply the conditions for Stokes’ law','castor stokes-sort fall-method.b','drag-tow drag-bias','','viscosity.steady');
define('hooke','scale','Find the tension indicated by a spring scale','','spring-duel','','free-body.system');
define('hooke','stiffness','Use force and extension to compare stiffness','launcher pair-error coils side-by-side.a side-by-side.b','spring-parcel spring-chain');
define('young','stress','Calculate stress using original area','steel-wire.a');
define('young','modulus','Relate stress, strain and Young modulus','extension halved steel-wire.b','young-pads young-fibre young-calipers','young.stress','hooke.stiffness');
define('young','limits','Distinguish linearity from elasticity','elastic-why');
define('material-graphs','failure','Read tensile strength and failure behaviour','breaking describe','graph-fracture','young.stress');
define('material-graphs','elastic','Distinguish elastic behaviour from proportionality','','graph-pad','','young.limits');
define('material-graphs','residual','Find recovered or permanent strain on unloading','unloading copper-wire.a copper-wire.b','graph-return','','young.limits');
define('strain-energy','area','Evaluate elastic energy from a force–extension graph','stretch wire-error band ball-up.a','elastic-equal elastic-stretch elastic-lost','work.projection','hooke.stiffness');
define('strain-energy','transfer','Convert stored elastic energy to height','ball-up.b','','strain-energy.area ke-gpe.height');

aliases.set('stop','average-speed.pause');
aliases.set('momentum.change.signed','momentum.change');
aliases.set('v-slope','velocity-graph.slope');
aliases.set('signed-area','velocity-graph.area');
aliases.set('average-speed','average-speed.whole');
aliases.set('displacement','distance-direction.net');

const workout: Record<string,string> = {
  inspection:'average-speed.whole', encoder:'velocity-graph.area', sled:'constant-acceleration.kinematics',
  beacon:'adding-vectors.component', 'drop-data':'measuring-g.fit',
  'runway-clearance':'one-clock.range', 'cp1-raw-g':'measuring-g.fit',
};
for (const [part, skill] of Object.entries(workout)) {
  const screen = lessons['motion-workout'].skillCheck.find(s => s.id === part)!;
  const key = 'motion-workout/' + part;
  bindings.set(key, { lesson:'motion-workout', part, skill, family:key, format:'apply', source:'run',
    revision:null, marks:pairedNumericChecks.has(key) ? 2 : 1, prompt:'prompt' in screen ? String(screen.prompt) : part });
}

export const excluded = new Map([['momentum/rebound.b','Explains the result already shown in part a.']]);
export function registry() {
  return readyRefs.flatMap(({r}, lessonIndex) => {
    const lesson = lessons[r.id];
    return itemsOf(lesson).flatMap((step, index) => {
      const screen = step.kind === 'screen' ? step.screen : undefined;
      const parts = screen?.kind === 'examCard' ? questionIds(screen) : [screen?.id ?? '—'];
      return parts.map(part => {
        const key = r.id + '/' + part;
        const binding = bindings.get(key);
        const kind = screen?.kind ?? 'checkIntro';
        const role = binding ? binding.format : isSelfMarked(lesson,part) ? 'self' : excluded.has(key) ? 'linked'
          : !screen ? 'transition' : kind === 'challenge' ? 'optional' : kind === 'predict' ? 'prediction'
          : ['intro','text','worked'].includes(kind) ? 'explanation' : 'practice';
        return { lessonIndex, lesson:r.id, revision:lesson.progressRevision ?? null, index, screen:screen?.id ?? '—',
          phase:step.kind === 'screen' ? step.phase : '—', kind, part, role, binding };
      });
    });
  });
}
