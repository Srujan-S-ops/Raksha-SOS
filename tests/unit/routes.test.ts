import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isPublicPath, isOpenBeforeVerification } from '../../lib/routes.ts';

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
