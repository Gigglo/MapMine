import { ArrowUpRight } from "lucide-react";

export function TeaCupIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10 2v2.5" />
      <path d="M14 2v2.5" />
      <path d="M4 9h12v5a6 6 0 0 1-12 0V9Z" />
      <path d="M16 10.5h1.8a2.2 2.2 0 0 1 0 4.4H16" />
      <path d="M3 21h14" />
    </svg>
  );
}

export default function SupportCard({ href }: { href: string }) {
  return (
    <section id="support" className="support shell" aria-labelledby="support-heading">
      <div className="support-copy">
        <p className="eyebrow">Delulu fund</p>
        <h2 id="support-heading">Send chai. Manifest the Porsche.</h2>
        <p>App’s free, my rent isn’t. Drop a chai — <span>Porsche is the goal.</span></p>
      </div>
      <a
        className="button button-light support-button"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
      >
        <TeaCupIcon size={16} /> Send chai <ArrowUpRight size={15} aria-hidden="true" />
      </a>
    </section>
  );
}
