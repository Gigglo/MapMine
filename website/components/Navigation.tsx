"use client";

import Link from "next/link";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export default function Navigation() {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!nav.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  return <div ref={nav} className="navigation" onBlur={event => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === "Escape" && open) {
      setOpen(false);
      toggle.current?.focus();
    }
  }}>
    <button type="button" className="menu-toggle" ref={toggle} aria-label="Menu"
      aria-expanded={open} aria-controls="site-links" onClick={() => setOpen(!open)}>
      {open ? <X size={21} /> : <Menu size={21} />}
    </button>
    <div id="site-links" className="nav-links" data-open={open}>
      {["Explore", "Features", "Upcoming", "Privacy"].map(label =>
        <Link key={label} href={`/#${label.toLowerCase()}`} prefetch={false} onClick={() => setOpen(false)}>{label}</Link>
      )}
    </div>
  </div>;
}
