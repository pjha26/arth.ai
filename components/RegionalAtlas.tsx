"use client";

import { useEffect, useRef, useState } from "react";
import type { AtlasScene } from "./regional-atlas-scene";
import styles from "@/app/landing.module.css";

const entries = [
  { city: "Pune", region: "Maharashtra", name: "Northwind, Demo Studio", industry: "Design", poster: "/atlas-pune.webp" },
  { city: "Bengaluru", region: "Karnataka", name: "Example Ledger", industry: "Accounting", poster: "/atlas-bengaluru.webp" },
];

export function RegionalAtlas() {
  const [selected, setSelected] = useState(0);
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
      <div ref={stage} aria-hidden="true" className={styles.atlasStage}
        style={{ backgroundImage: `url("${entry.poster}")` }} />
      <div id="catalogue-entry" aria-live="polite" aria-atomic="true" className={styles.atlasEntry}>
        <div><small>Fictional company</small><strong>{entry.name}</strong></div>
        <p>{entry.city}, {entry.region}<span>{entry.industry}</span></p>
      </div>
    </section>
  );
}
