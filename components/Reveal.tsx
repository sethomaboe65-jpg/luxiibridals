"use client";

import { motion, MotionConfig } from "motion/react";
import type { ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  /** Seconds to wait. Give items in a row 0, 0.1, 0.2 so they arrive one after another. */
  delay?: number;
  className?: string;
};

/** Eases its contents in the first time they scroll into view. */
export function Reveal({ children, delay = 0, className }: RevealProps) {
  return (
    // "user" drops the movement for people whose device asks for less motion.
    <MotionConfig reducedMotion="user">
      <motion.div
        data-reveal
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "0px 0px -10% 0px" }}
        transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
        className={className}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
