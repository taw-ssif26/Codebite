'use client';
import { motion } from 'framer-motion';

// Route-level page transition: a plain fade. (No transform or filter here: those would turn this wrapper into the
// containing block for position:fixed children and shrink each section's full-screen loading screen.)
// The Dock's active pill uses a shared layoutId, so it glides between routes as the shared-element transition.
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5, ease: 'easeOut' }}>
      {children}
    </motion.div>
  );
}
