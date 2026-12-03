"use client";

import { useRef, type ReactNode } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import styles from "@/app/landing.module.css";

export function ReportTraceRow({ id, label, children, className }: {
  id: string;
  label: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 86%", "center 52%"] });

  return (
    <div ref={ref} id={id} tabIndex={-1} className={`${styles.traceRow} ${className ?? ""}`}>
      <dt>
        <motion.span aria-hidden="true" className={styles.traceLine} style={{ scaleX: scrollYProgress }} />
        {label}
      </dt>
      {children}
    </div>
  );
}

export function HeroDossier({ children, className }: { children: ReactNode; className: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], ["0%", "3%"]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ position: "absolute", inset: 0, y }}>
        {children}
      </motion.div>
    </div>
  );
}
