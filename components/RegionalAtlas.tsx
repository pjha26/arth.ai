"use client";

import { useEffect, useRef, useState } from "react";
import type { AtlasScene } from "./regional-atlas-scene";
import styles from "@/app/landing.module.css";

const entries = [
  {
    city: "Pune", region: "Maharashtra", name: "Northwind, Demo Studio", poster: "/atlas-pune.webp",
    finding: "New projects start with a live discovery call.",
    quote: "Every project starts with a one-hour discovery call before we send a proposal.",
    source: "Example services page",
    question: "Which questions could prospects answer before the first call?",
  },
  {
    city: "Bengaluru", region: "Karnataka", name: "Example Ledger", poster: "/atlas-bengaluru.webp",
    finding: "New clients upload their records before onboarding.",
    quote: "Please upload your last three monthly statements before the kickoff.",
    source: "Example onboarding guide",
    question: "Which records most often delay kickoff?",
  },
];

export function RegionalAtlas() {
  const [selected, setSelected] = useState(0);
  const [briefOpen, setBriefOpen] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<AtlasScene | null>(null);
  const selection = useRef(0);
  const entry = entries[selected];

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let version = 0;
    async function configure() {
      const token = ++version;
      scene.current?.dispose();
      scene.current = null;
      if (preference.matches || !host) return;
      try {
        const { createAtlas } = await import("./regional-atlas-scene");
        if (token === version) scene.current = createAtlas(host, selection.current);
      } catch {
        // The illustrated view also works on devices without WebGL.
      }
    }
    void configure();
    preference.addEventListener("change", configure);
    return () => {
      version++;
      preference.removeEventListener("change", configure);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  function selectCity(index: number) {
    selection.current = index;
    setSelected(index);
    scene.current?.select(index);
  }

  return (
    <section className={styles.atlas} aria-label="Regional catalogue preview">
      <div className={styles.atlasHead}>
        <h2>Regional catalogue</h2>
        <div role="group" aria-label="Choose a sample city" className={styles.citySwitch}>
          {entries.map((item, index) => <button key={item.city} type="button" aria-pressed={selected === index}
            aria-controls="catalogue-entry" onClick={() => selectCity(index)}>{item.city}</button>)}
        </div>
      </div>
      <div className={styles.atlasEntry}>
        <div id="catalogue-entry" aria-live="polite" aria-atomic="true">
          <small>Fictional company · {entry.city}, {entry.region}</small>
          <strong>{entry.name}</strong>
        </div>
        <button type="button" className={styles.briefToggle} aria-expanded={briefOpen} aria-controls="regional-brief"
          onClick={() => setBriefOpen(!briefOpen)}>{briefOpen ? "Back to map" : "View sample brief"}</button>
      </div>
      <div ref={stage} hidden={briefOpen} aria-hidden="true" className={styles.atlasStage}
        style={{ backgroundImage: `url("${entry.poster}")` }} />
      <div id="regional-brief" hidden={!briefOpen} className={styles.regionalBrief}>
        <dl>
          <div><dt>Finding</dt><dd>{entry.finding}</dd></div>
          <div><dt>Sample source excerpt</dt><dd><q>{entry.quote}</q><cite>{entry.source}</cite></dd></div>
          <div><dt>Ask on the next call</dt><dd>{entry.question}</dd></div>
        </dl>
      </div>
    </section>
  );
}
