"use client";

import { useState } from "react";
import type { PortfolioItem } from "@/content/portfolio";
import WorkPreview, { WorkImage } from "./WorkPreview";
import styles from "./work.module.css";

export default function WorkShowcase({ items }: { items: PortfolioItem[] }) {
  const [selection, setSelection] = useState(0);
  const active = items[selection] ?? items[0];
  return (
    <div className={styles.showcase}>
      <div className={styles.choices} role="group" aria-label="Choose a project preview">
        {items.map((item, index) => (
          <button type="button" key={item.website ?? item.details}
            aria-pressed={active === item} aria-controls="project-preview"
            onClick={() => setSelection(index)}>
            <WorkImage item={item} />
            <span>{item.title}<small>{item.type}</small></span>
          </button>
        ))}
      </div>
      <div id="project-preview" aria-live="polite" className={styles.stage}>
        <WorkPreview key={active.website ?? active.details} item={active} />
      </div>
    </div>
  );
}
