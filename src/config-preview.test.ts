import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { APP_NAME, APP_SLUG } from './config.ts';

function expoConfig(build: string) {
  const result = spawnSync(process.execPath, ['node_modules/expo/bin/cli', 'config', '--type', 'public', '--json'], {
    env: { ...process.env, CI: '1', EXPO_NO_TELEMETRY: '1', PHYSICSAPP_EXPO_PREVIEW_BUILD: build },
    encoding: 'utf8',
    timeout: 10000,
  });
  assert.equal(result.status, 0, String(result.error ?? result.stderr));
  return JSON.parse(result.stdout);
}

test('the Expo Go preview label distinguishes a checked-out build without changing the app identity', () => {
  const config = expoConfig('bfaa8ed');
  assert.equal(config.name, APP_NAME + ' Preview · bfaa8ed');
  assert.equal(config.slug, APP_SLUG);
  assert.equal(config.scheme, APP_SLUG);
  assert.equal(config.version, '0.1.0');
});

test('standard app names do not change unless a valid preview build is supplied', () => {
  for (const build of ['', 'older release']) assert.equal(expoConfig(build).name, APP_NAME);
});
