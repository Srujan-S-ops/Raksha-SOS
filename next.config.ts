import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  // Always inline the emulator switch ("0" unless a test build sets it), so release bundles don't
  // carry the test-only emulator wiring at all (the minifier drops the dead branch).
  env: {
    NEXT_PUBLIC_FIREBASE_EMULATORS: process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === "1" ? "1" : "0",
  },
};

export default nextConfig;
