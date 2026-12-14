'use strict';
// Loads the real index.js with the real firebase-admin, not fakes. On 12 Dec 2026 the deployed functions
// failed on every run with "admin.database is not a function" (firebase-admin 14 removed that API),
// which the logic tests could not see because they pass in fakes. Run with: npm run test:functions
const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.GCLOUD_PROJECT ??= 'demo-raksha';
process.env.FIREBASE_CONFIG ??= JSON.stringify({ projectId: 'demo-raksha', databaseURL: 'https://demo-raksha-default-rtdb.firebaseio.com' });

describe('Cloud Functions wiring (real firebase-admin)', () => {
  // The real database client keeps a connection open; close the app so the test process can exit.
  after(async () => {
    const { getApps, deleteApp } = require('firebase-admin/app');
    await Promise.all(getApps().map((a) => deleteApp(a)));
  });
  it('index.js loads and exports both functions', () => {
    const index = require('../index.js');
    assert.equal(typeof index.notifyIncomingAlert, 'function');
    assert.equal(typeof index.checkSafeWalks, 'function');
  });
  it('the database, messaging and auth clients the functions use really exist', () => {
    const { services } = require('../index.js');
    const { db, messaging, auth } = services();
    assert.equal(typeof db.ref, 'function');
    assert.equal(typeof db.ref('safeWalks').orderByChild('deadline').startAfter, 'function');
    assert.equal(typeof messaging.sendEachForMulticast, 'function');
    assert.equal(typeof auth.getUser, 'function');
    assert.equal(typeof auth.listUsers, 'function');
    assert.equal(typeof db.ref('users/x/messages').orderByChild('timestamp').startAt(0).endAt(1).limitToFirst(1).get, 'function');
  });
});
