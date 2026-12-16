import { test } from 'node:test';
import assert from 'node:assert/strict';
import { webRouteMatches } from './web-route.ts';

test('web route comparisons recognize the same root and hosted page forms', () => {
  for (const base of ['', '/physicsapp', '/physicsapp/']) {
    const prefix = base.replace(/\/$/, '');
    for (const route of ['/me', '/practice/fresh', '/practice/quick-check']) {
      for (const suffix of ['', '/', '.html', '/index.html']) {
        assert.equal(webRouteMatches(prefix + route + suffix, route, base), true);
      }
    }
  }
});

test('web route comparisons exclude routes in another mount and other practice modes', () => {
  assert.equal(webRouteMatches('/me', '/me', '/physicsapp'), false);
  assert.equal(webRouteMatches('/physicsapp-old/me', '/me', '/physicsapp'), false);
  assert.equal(webRouteMatches('/physicsapp/lesson/me', '/me', '/physicsapp'), false);
  assert.equal(webRouteMatches('/physicsapp/practice/quick-check', '/practice/fresh', '/physicsapp'), false);
});
