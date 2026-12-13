"use client";
import { motion } from 'motion/react';

/**
 * Screen transition: each screen fades in as it opens (about a fifth of a second).
 * Opacity only. A transform or filter here would become the containing block for every fixed
 * header, tab bar and sheet on the screen and make them jump. Movement lives inside the
 * screens instead (headers, lists). Emergency overlays sit above this and never wait on it.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}>
      {children}
    </motion.div>
  );
}
