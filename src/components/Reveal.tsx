import type { CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { fadeUp } from "@/lib/animations";

const tags = {
  div: motion.div,
  article: motion.article,
  section: motion.section,
  details: motion.details,
  li: motion.li,
} as const;

type RevealProps = {
  as?: keyof typeof tags;
  /** Stagger position: each step delays the reveal by 0.1s (same as the About and Contact pages). */
  index?: number;
  /** Animate on page load (hero content) instead of when scrolled into view. */
  onLoad?: boolean;
  className?: string;
  id?: string;
  style?: CSSProperties;
  "aria-label"?: string;
  children: ReactNode;
};

/**
 * Shared page animation: content fades up as it enters the viewport, once, staggered by `index`.
 * It is the same fadeUp motion used on the About and Contact pages, and is skipped entirely
 * for visitors who prefer reduced motion.
 */
const Reveal = ({ as = "div", index = 0, onLoad = false, children, ...rest }: RevealProps) => {
  const reduce = useReducedMotion();
  const Tag = tags[as];

  if (reduce) {
    const Plain = as as "div";
    return <Plain {...rest}>{children}</Plain>;
  }

  return (
    <Tag
      {...rest}
      variants={fadeUp}
      custom={index}
      initial="hidden"
      {...(onLoad ? { animate: "visible" } : { whileInView: "visible", viewport: { once: true, amount: 0.15 } })}
    >
      {children}
    </Tag>
  );
};

export default Reveal;
