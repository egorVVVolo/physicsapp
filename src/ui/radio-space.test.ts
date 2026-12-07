import assert from 'node:assert/strict';
import test from 'node:test';
import { activateFromSpace, type RadioKeyEvent } from './radio-space.ts';

test('Space activates once while a held key does not repeat the action or scroll', () => {
  let calls = 0;
  const activate = () => { calls++; };
  const first = fake();
  const repeat = fake({ repeat: true });
  activateFromSpace(first.event, false, activate);
  activateFromSpace(repeat.event, false, activate);
  assert.equal(calls, 1);
  assert.deepEqual(first.effects, ['prevent', 'stop']);
  assert.deepEqual(repeat.effects, ['prevent', 'stop']);
  activateFromSpace(fake().event, false, activate);
  assert.equal(calls, 2, 'a new press is a new selection');
});

test('Space preserves disabled and already-handled radios as well as native Enter and shortcuts', () => {
  const illegal = () => assert.fail('radio should not activate');
  const disabled = fake();
  activateFromSpace(disabled.event, true, illegal);
  assert.deepEqual(disabled.effects, ['prevent', 'stop']);
  for (const f of [fake({ key: 'Enter' }), fake({ altKey: true }), fake({ isComposing: true }),
    fake({}, { target: 2 }), fake({}, { isDefaultPrevented: () => true }), fake({}, { isPropagationStopped: () => true })]) {
    activateFromSpace(f.event, false, illegal);
    assert.deepEqual(f.effects, []);
  }
});

function fake(keys: Partial<RadioKeyEvent['nativeEvent']> = {}, outer: Partial<RadioKeyEvent> = {}) {
  const effects: string[] = [];
  const event: RadioKeyEvent = {
    nativeEvent: { key: ' ', code: 'Space', ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, ...keys },
    target: 1, currentTarget: 1,
    preventDefault: () => { effects.push('prevent'); }, stopPropagation: () => { effects.push('stop'); },
    isDefaultPrevented: () => false, isPropagationStopped: () => false, ...outer,
  };
  return { event, effects };
}
