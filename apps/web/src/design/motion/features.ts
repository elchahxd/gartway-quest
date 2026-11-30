import { domAnimation } from 'motion/react';

/**
 * Merkmale für Einblenden, Federn und Austritt, ohne Layout-Animation. Sie laden erst, wenn
 * eine Bewegung sie braucht (useMotionFeatures in Motion.tsx). Die Galeriewand braucht
 * Layout-Animation und lädt dafür `motion` selbst.
 */
export default domAnimation;
