import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { CLAIM_CASES, CLAIM_CASE_IDS, TRIAL_IDS, CONCLUSIONS, trialFactors, trialFromFactors,
  getTrial, pairKind, checkClaim, checkClaimTransfer, validTrialId, validConclusion, validTransferValue } from './claimModel.ts';

test('four settings per case are reachable, independent and physically distinct', () => {
  for (const id of CLAIM_CASE_IDS) {
    const cards = TRIAL_IDS.map(k=>getTrial(id,k));
    assert.equal(new Set(cards.map(t=>t.label)).size,4);
    for(const [i,t] of cards.entries()) {
      assert.equal(t.id,trialFromFactors(i%2===1,i>=2));
      assert.ok(t.group && t.setting && t.readings.length===2);
    }
    assert.ok(CLAIM_CASES[id].claim && CLAIM_CASES[id].transfer);
  }
  assert.ok(!validTrialId('E')&&!validTrialId(null)&&!validConclusion('proves'));
});
test('all four sealed capsules have positive tension and all force readings follow buoyancy in water', () => {
  for(const key of TRIAL_IDS) {
    const f=trialFactors('floating-force',key), trial=getTrial('floating-force',key);
    assert.ok([150,250].includes(f.target)); assert.ok([100,80].includes(f.nuisance));
    const W=f.target/100, U=f.nuisance/100,T=W-U, read=trial.readings.map(r=>parseFloat(r.value));
    assert.ok(T>0);
    assert.ok(Math.abs(read[0]-W)<1e-10 && Math.abs(read[1]-T)<1e-10);
    assert.ok(Math.abs(read[0]-read[1]-U)<1e-10);
  }
});
test('each extension, reading and same-area strain are consistent with one alloy in its linear range', () => {
  for(const key of TRIAL_IDS) {
    const f=trialFactors('stretch-test',key), trial=getTrial('stretch-test',key);
    const ext=20*f.target/(f.nuisance*1e-6*1e11)*1e3;
    assert.equal(trial.readings[0].value,'20 N');
    assert.ok(Math.abs(parseFloat(trial.readings[1].value)-ext)<1e-10);
    assert.ok(Math.abs(ext/(1000*f.target)-(f.nuisance===1?0.0002:0.0001))<1e-12);
  }
});
test('both 4×4 pair matrices are symmetric: only changing the target at fixed control tests the claim', () => {
  const oracle = [
    ['repeat','controlled','no-target','confounded'],['controlled','repeat','confounded','no-target'],
    ['no-target','confounded','repeat','controlled'],['confounded','no-target','controlled','repeat']
  ] as const;
  for(const id of CLAIM_CASE_IDS) for(const [i,a] of TRIAL_IDS.entries()) for(const [j,b] of TRIAL_IDS.entries()) {
    const kind=oracle[i][j]; assert.equal(pairKind(id,a,b),kind);
    const expected=kind==='controlled'?(id==='floating-force'?'challenges':'supports'):'inconclusive';
    for(const c of CONCLUSIONS) {
      const result=checkClaim(id,a,b,c);
      assert.equal(result.correct,c===expected);
      assert.equal(result.matched,kind==='controlled');
      assert.ok(result.feedback);
    }
  }
});
test('feedback on unmatched runs distinguishes repeating, changing the wrong factor and changing both', () => {
  for (const id of CLAIM_CASE_IDS) {
    const reasons=new Set(['A','C','D'].map(b=>checkClaim(id,'A',b as 'A'|'C'|'D','inconclusive').feedback));
    assert.equal(reasons.size,3);
  }
  assert.match(checkClaim('floating-force','C','D','challenges').feedback,/0.8 N/);
  assert.match(checkClaim('stretch-test','C','D','supports').feedback,/0.1.*0.2/);
});
test('unknowns on a different specimen and fresh calibration are derived, not replayed measurements', () => {
  assert.match(CLAIM_CASES['floating-force'].transfer,/1 g\/cm³|1,?000 kg\/m³/);
  assert.match(CLAIM_CASES['floating-force'].transfer,/10 N\/kg|10 m\/s²/);
  const targetCm3=(2.5-1.3)/(1000*10)*1e6;
  for(let n=20;n<=180;n+=10) assert.equal(checkClaimTransfer('floating-force',n).correct,Math.abs(n-targetCm3)<1e-7);
  const targetLength=0.8*0.60/0.24;
  for(let tick=2;tick<=16;tick++) {
    const n=tick/5;
    assert.equal(checkClaimTransfer('stretch-test',n).correct,Math.abs(n-targetLength)<1e-7);
  }
  assert.ok(validTransferValue('stretch-test',0.2+0.4));
  for (const id of CLAIM_CASE_IDS) {
    assert.ok(validTransferValue(id,CLAIM_CASES[id].transferStart));
    for (const x of [NaN,Infinity,-5,0.41,181]) assert.ok(!validTransferValue(id,x)&&!checkClaimTransfer(id,x).correct);
  }
  assert.equal(checkClaimTransfer('floating-force',80).correct,false);
  assert.equal(checkClaimTransfer('stretch-test',0.8).correct,false);
});
