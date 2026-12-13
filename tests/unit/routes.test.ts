import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPublicPath, isOpenBeforeVerification, mayShowScreen } from '../../lib/routes.ts';

describe('isPublicPath', () => {
  it('opens sign-in, sign-up and every legal document without an account', () => {
    for (const path of ['/login', '/signup', '/forgot-password', '/about', '/privacy', '/terms', '/delete-account',
      '/legal', '/legal/', '/legal/terms', '/legal/privacy', '/legal/security']) {
      assert.equal(isPublicPath(path), true, path);
    }
  });
  it('keeps the rest of the app behind sign-in, including look-alike paths', () => {
    for (const path of ['/', '/contacts', '/profile', '/verify', '/walk', '/settings/pin',
      '/legalese', '/legal-notes', '/login/x', '/privacy/x']) {
      assert.equal(isPublicPath(path), false, path);
    }
  });
});

describe('isOpenBeforeVerification', () => {
  it('allows the verify screen and every public page, legal documents included', () => {
    for (const path of ['/verify', '/login', '/about', '/privacy', '/legal', '/legal/terms', '/legal/security']) {
      assert.equal(isOpenBeforeVerification(path), true, path);
    }
  });
  it('keeps the app itself closed until the email and phone are confirmed', () => {
    for (const path of ['/', '/contacts', '/walk', '/profile', '/legalese']) {
      assert.equal(isOpenBeforeVerification(path), false, path);
    }
  });
});

describe('mayShowScreen', () => {
  const base = { authReady: true, signedIn: false, verified: false, likelySignedIn: false };
  it('never draws the app for someone signed out, before or after the session has loaded', () => {
    for (const path of ['/', '/contacts', '/walk', '/verify']) {
      assert.equal(mayShowScreen({ ...base, authReady: false, path }), false, `loading ${path}`);
      assert.equal(mayShowScreen({ ...base, path }), false, `signed out ${path}`);
    }
  });
  it('always draws the public pages, so sign-in appears at once', () => {
    for (const path of ['/login', '/signup', '/legal/terms']) {
      assert.equal(mayShowScreen({ ...base, authReady: false, path }), true, path);
      assert.equal(mayShowScreen({ ...base, path }), true, path);
    }
  });
  it('draws the app at once for an account that was signed in and verified on this phone last time', () => {
    assert.equal(mayShowScreen({ ...base, authReady: false, likelySignedIn: true, path: '/' }), true);
  });
  it('trusts the real session over the hint once it has loaded', () => {
    assert.equal(mayShowScreen({ ...base, likelySignedIn: true, path: '/' }), false);
  });
  it('keeps the app closed for an unverified account, but opens the verify screen', () => {
    const unverified = { ...base, signedIn: true };
    assert.equal(mayShowScreen({ ...unverified, path: '/' }), false);
    assert.equal(mayShowScreen({ ...unverified, path: '/verify' }), true);
    assert.equal(mayShowScreen({ ...unverified, verified: true, path: '/' }), true);
  });
});
