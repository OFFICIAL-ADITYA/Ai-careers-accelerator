import { motion, useReducedMotion } from 'framer-motion';

/**
 * Viewport-triggered subtle reveal wrapper built on Framer Motion.
 * Respects `prefers-reduced-motion` and reveals immediately when reduced.
 */
export function RevealSection({ children, className = '', delay = 0, y = 14, once = true }) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 'some' }}
      transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export default RevealSection;
