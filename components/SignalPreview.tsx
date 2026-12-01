"use client";

import { useState } from "react";
import styles from "@/app/landing.module.css";

const stages = [
  { label: "Source", text: "“Every new account starts with a scheduled training call.”", note: "Sample onboarding guide" },
  { label: "Finding", text: "New customers depend on a live call to get started.", note: "Supported by the onboarding guide" },
  { label: "Follow-up", text: "Ask which setup steps customers could complete on their own.", note: "Suggested question for the next call" },
];

export function SignalPreview() {
  const [active, setActive] = useState(0);
  return (
    <div className={styles.signal}>
      <div className={styles.switches} role="group" aria-label="Explore the sample brief">
        {stages.map((stage, index) => (
          <button key={stage.label} type="button" aria-controls="signal-content" aria-pressed={index === active}
            onClick={() => setActive(index)}>{stage.label}</button>
        ))}
      </div>
      <div id="signal-content" aria-live="polite" className={styles.signalText}>
        <p>{stages[active].text}</p><small>{stages[active].note}</small>
      </div>
    </div>
  );
}
