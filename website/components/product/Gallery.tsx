"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export default function Gallery({ children }: { children: ReactNode }) {
  const rail = useRef<HTMLDivElement>(null);
  const [atStart, setStart] = useState(true);
  const [atEnd, setEnd] = useState(false);

  useEffect(() => {
    const node = rail.current!;
    const update = () => {
      setStart(node.scrollLeft <= 1);
      setEnd(node.scrollLeft + node.clientWidth >= node.scrollWidth - 1);
    };
    const observer = new ResizeObserver(update);
    observer.observe(node);
    node.addEventListener("scroll", update);
    return () => {
      observer.disconnect();
      node.removeEventListener("scroll", update);
    };
  }, []);

  function move(direction: number) {
    const node = rail.current!;
    const [first, second] = node.children;
    if (!second) return;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    node.scrollBy({ left: direction * step });
  }

  return <>
    <div className="gallery-heading">
      <h2 id="gallery-heading">A closer look.</h2>
      <button type="button" disabled={atStart} aria-label="Previous screen" onClick={() => move(-1)}><ArrowLeft size={19} /></button>
      <button type="button" disabled={atEnd} aria-label="Next screen" onClick={() => move(1)}><ArrowRight size={19} /></button>
    </div>
    <div ref={rail} className="gallery" role="region" aria-label="MapMine interface gallery" tabIndex={0}>{children}</div>
  </>;
}
