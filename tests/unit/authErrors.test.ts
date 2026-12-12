import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { friendlyAuthError, passwordProblem, indianMobile } from '../../lib/authErrors.ts';

describe('indianMobile', () => {
  it('normalises common formats', () => {
    for (const ok of ['9876543210', '+91 98765 43210', '09876543210', '919876543210', '98765-43210']) {
      assert.equal(indianMobile(ok), '9876543210', ok);
    }
  });
  it('rejects invalid numbers', () => {
    for (const bad of ['', '12345', '5876543210', '98765432101', 'abcdefghij', '+1 202 555 0100', '٩٨٧٦٥٤٣٢١٠']) {
      assert.equal(indianMobile(bad), null, bad);
    }
  });
});

describe('passwordProblem', () => {
  it('requires 8+ chars with letters and digits', () => {
    assert.ok(passwordProblem('short1'));
    assert.ok(passwordProblem('lettersonly'));
    assert.ok(passwordProblem('12345678'));
    assert.equal(passwordProblem('abcd1234'), null);
    assert.equal(passwordProblem('पासवर्ड1234abc'), null);
  });
});

describe('friendlyAuthError does not leak account existence', () => {
  it('maps wrong password and unknown user to the same text', () => {
    const a = friendlyAuthError({ code: 'auth/wrong-password' });
    assert.equal(a, friendlyAuthError({ code: 'auth/user-not-found' }));
    assert.equal(a, friendlyAuthError({ code: 'auth/invalid-credential' }));
  });
  it('never echoes raw error messages', () => {
    assert.equal(friendlyAuthError({ code: 'weird', message: 'internal stack trace' }), 'Something went wrong. Please try again.');
    assert.equal(friendlyAuthError(null), 'Something went wrong. Please try again.');
  });
});
