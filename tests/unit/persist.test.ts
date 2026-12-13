import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isDurableKey } from '../../lib/persist.ts';

describe('durable settings', () => {
  // The WebView's localStorage can lose recent writes when Android kills the app, so a switch
  // turned on just before (e.g. Shake to alert) could quietly turn itself off again.
  it('keeps the alert settings (shake, voice) in durable storage', () => {
    assert.equal(isDurableKey('settings'), true);
  });
  it('keeps the chosen language too', () => {
    assert.equal(isDurableKey('language'), true);
  });
  it('still keeps the theme and per-account PINs, and nothing unrelated', () => {
    assert.equal(isDurableKey('raksha-theme'), true);
    assert.equal(isDurableKey('pins:abcDEF123'), true);
    assert.equal(isDurableKey('customSmsMessage'), false);
  });
});

describe('start-up sync between durable storage and the cache', () => {
  const settings = JSON.stringify({ shakeToAlert: true, voiceDetection: false });
  it('first run copies every durable value from the cache', async () => {
    const { planSync } = await import('../../lib/persist.ts');
    const plan = planSync({}, { 'raksha-theme': 'dark', settings, language: 'kn' });
    assert.deepEqual(plan.copy, { 'raksha-theme': 'dark', settings, language: 'kn', 'persist:migrated': '3' });
    assert.deepEqual(plan.remove, []);
  });
  it('an update that makes settings durable keeps the saved value instead of wiping it', async () => {
    const { planSync } = await import('../../lib/persist.ts');
    const plan = planSync({ 'persist:migrated': '1', 'raksha-theme': 'dark' }, { 'raksha-theme': 'dark', settings });
    assert.equal(plan.copy.settings, settings);
    assert.equal(plan.copy['persist:migrated'], '3');
    assert.ok(!plan.remove.includes('settings'));
  });
  it('after that, durable storage wins: a cleared PIN does not come back from the cache', async () => {
    const { planSync } = await import('../../lib/persist.ts');
    const plan = planSync({ 'persist:migrated': '3' }, { 'pins:abc123': 'stale', settings });
    assert.deepEqual(plan.copy, {});
    assert.deepEqual(plan.remove.sort(), ['pins:abc123', 'settings']);
  });
  it('refreshes the cache from durable storage', async () => {
    const { planSync } = await import('../../lib/persist.ts');
    const plan = planSync({ 'persist:migrated': '3', settings }, { settings: '{}' });
    assert.deepEqual(plan.cache, { settings });
  });
});
