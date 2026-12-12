// Existing 3-hour web tab checkpoints may be the only copy of checked work.
// Exact pre-/post-edit fingerprints (bc48fe6 → 3d356b9 lesson text). Same ids,
// marks, answer slots and misconception pick ids. Only feedback-only edits can
// continue. Any changed prompt closes the set; the learner decides when to end it.
type Recovery = 'feedback' | 'finish';
const changes = new Map<string, [string, string, Recovery]>([
  ['momentum/heavy-fast', ['755:1nnpm26', '769:gvxv1t', 'finish']],
  ['momentum/dropped-sign', ['824:bupcw1', '863:sqpnt0', 'finish']],
  ['momentum/drop-error', ['643:1yw3mr6', '709:nhuemk', 'finish']],
  ['momentum/tennis', ['540:1c44k4x', '569:tlj4x9', 'feedback']],
  ['collisions/bounce', ['934:yopsys', '957:1l8jh3y', 'finish']],
  ['collisions/head-on', ['1400:v3qnoe', '1438:vrrpcj', 'finish']],
  ['collisions/wagons', ['767:1epu9b4', '832:drl2ze', 'finish']],
  ['collisions/gliders', ['877:14clyxo', '875:1eyarn7', 'finish']],
  ['moments/tom', ['781:qwa5bz', '767:pgdae8', 'finish']],
  ['moments/pole-error', ['831:1pj5hgf', '882:tmupw7', 'finish']],
  ['moments/transfer', ['935:dap4mg', '967:hvxl3n', 'finish']],
  ['moments/pedal', ['859:vznt49', '897:19ofjfr', 'finish']],
  ['moments/wheel', ['736:uvlfey', '725:oksyu1', 'finish']],
  ['moments/slide', ['604:1jdnz0n', '648:1jrumo0', 'finish']],
  ['balance/sense', ['1012:6ywc5', '1013:5d7kd5', 'feedback']],
  ['balance/box', ['1636:16dak88', '1668:1m5qrvl', 'finish']],
  ['balance/beam-cg', ['892:1h3vxab', '885:1qyw94e', 'finish']],
  ['balance/beam', ['1057:1yt2pg', '1093:3067d4', 'finish']],
  ['balance/painter-left', ['820:zm1s9b', '858:ohspxt', 'finish']],
  ['balance/barrow', ['798:1mm0qxm', '799:zobbj9', 'finish']],
  ['momentum/rebound', ['1503:mm7z8q', '1539:11fvz3o', 'finish']],
  ['collisions/release', ['1385:5l503x', '1468:q4urbb', 'finish']],
  ['moments/bolt', ['1501:106eo3f', '1623:jj0h4t', 'finish']],
  ['balance/trestles', ['1751:1i739rr', '1741:1tstwnv', 'feedback']],
]);

export function momentumRecovery(key: string, previous: unknown, current: string): Recovery | undefined {
  const change = changes.get(key);
  if (!change) return;
  const [before, after, recovery] = change;
  // The suffix includes the entire memory-card snapshot, not just its date.
  const split = current.indexOf('|');
  if (current.slice(0, split) === after && previous === before + current.slice(split)) return recovery;
}
