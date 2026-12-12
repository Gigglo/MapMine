"use client";

import { useState, type ReactNode } from "react";
import { Map, MapPin, Flame, ChartNoAxesColumn, Trophy } from "lucide-react";

const icons = [Map, MapPin, Flame, ChartNoAxesColumn, Trophy];

export default function FeatureBrowser({ items, children }: {
  items: { category: string; title: string; description: string }[];
  children: ReactNode[];
}) {
  const [index, select] = useState(0);
  const current = items[index];
  return <section className="features section-space shell" id="features" aria-label="Features">
    <div className="feature-options" role="group" aria-label="Choose a feature">
      {items.map(({ category }, i) => {
        const Icon = icons[i];
        return <button type="button" key={category} aria-pressed={i === index} onClick={event => {
          select(i);
          event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
        }}><Icon size={18} strokeWidth={1.6} aria-hidden="true" />{category}</button>;
      })}
    </div>
    <article className="feature">
      <div className="feature-copy" aria-live="polite">
        <h2>{current.title}</h2><p>{current.description}</p>
      </div>
      <div className="feature-card" key={index}>{children[index]}</div>
    </article>
  </section>;
}
