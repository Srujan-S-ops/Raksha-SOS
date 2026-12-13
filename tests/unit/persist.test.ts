import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isDurableKey } from '../../lib/persist.ts';

describe('durable settings', () => {
  // The WebView's localStorage can lose recent writes when Android kills the app, so a switch
  // turned on just before (e.g. Shake to alert) could quietly turn itself off again.
  it('keeps the alert settings (shake, voice) in durable storage', () => {
    assert.equal(isDurableKey('settings'), true);
  });
  it('still keeps the theme and per-account PINs, and nothing unrelated', () => {
    assert.equal(isDurableKey('raksha-theme'), true);
    assert.equal(isDurableKey('pins:abcDEF123'), true);
    assert.equal(isDurableKey('customSmsMessage'), false);
  });
});
