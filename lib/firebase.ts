import { initializeApp, getApps } from 'firebase/app';
import { getDatabase, connectDatabaseEmulator } from 'firebase/database';
import { getAuth, connectAuthEmulator } from 'firebase/auth';
import { getStorage, connectStorageEmulator } from 'firebase/storage';
import { getFunctions } from 'firebase/functions';

// This web config is public by design: it only identifies the Firebase project.
// What actually protects user data is database.rules.json and storage.rules,
// so never loosen those rules. Secrets (like the Gemini key) live only in
// Cloud Functions, never in this file or in NEXT_PUBLIC_* variables.
const firebaseConfig = {
  apiKey: "AIzaSyC1gg7v1GxmPPc5ZECTF-Kp7oKlwQ26uUg",
  authDomain: "safety-for-women-762c5.firebaseapp.com",
  projectId: "safety-for-women-762c5",
  storageBucket: "safety-for-women-762c5.firebasestorage.app",
  messagingSenderId: "1062576007462",
  appId: "1:1062576007462:web:4bae11b6b6f7c9a0b479e7",
  databaseURL: "https://safety-for-women-762c5-default-rtdb.asia-southeast1.firebasedatabase.app",
};

// Must match the region the Cloud Functions are deployed to (functions/index.js).
export const FUNCTIONS_REGION = 'asia-south1';

// End-to-end tests only (npm run test:e2e): talk to the local Firebase emulators with a fake
// "demo-" project, so tests never touch real users. Release builds never set this flag.
const useEmulators = process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === '1';
const config = useEmulators
  ? { ...firebaseConfig, projectId: 'demo-raksha', storageBucket: 'demo-raksha.appspot.com', databaseURL: 'https://demo-raksha-default-rtdb.firebaseio.com' }
  : firebaseConfig;

export const app = getApps().length === 0 ? initializeApp(config) : getApps()[0];
export const db = getDatabase(app);
export const auth = getAuth(app);
if (useEmulators && !(globalThis as { __rakshaEmu?: boolean }).__rakshaEmu) {
  (globalThis as { __rakshaEmu?: boolean }).__rakshaEmu = true;
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectDatabaseEmulator(db, '127.0.0.1', 9000);
}
export const storage = getStorage(app);
export const functions = getFunctions(app, FUNCTIONS_REGION);
if (useEmulators) connectStorageEmulator(storage, '127.0.0.1', 9199);
