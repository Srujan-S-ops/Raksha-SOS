import type { NextConfig } from "next";

// Anything named NEXT_PUBLIC_* is copied into the app that every visitor downloads. Secret keys
// (Gemini, payment, service-account) must never be named that way: keep them server-side
// (Cloud Functions secrets). Firebase's web config is public by design and is not read from env.
const exposed = Object.keys(process.env).filter(k => k.startsWith("NEXT_PUBLIC_") && /KEY|SECRET|TOKEN|PASSWORD/i.test(k));
if (exposed.length) {
  console.warn(`\n⚠  ${exposed.join(", ")}: NEXT_PUBLIC_ variables are shipped to every user. Do not put secrets in them; remove them from .env files.\n`);
}

const nextConfig: NextConfig = {
  output: "export",
  // Always inline the emulator switch ("0" unless a test build sets it), so release bundles don't
  // carry the test-only emulator wiring at all (the minifier drops the dead branch).
  env: {
    NEXT_PUBLIC_FIREBASE_EMULATORS: process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "1" ? "1" : "0",
  },
};

export default nextConfig;
