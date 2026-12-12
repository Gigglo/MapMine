import Gallery from "../components/product/Gallery";
import FeatureBrowser from "../components/product/FeatureBrowser";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ArrowDownToLine, Database, Power, FileDown, Trash2, Fingerprint } from "lucide-react";
import { site } from "../config/site";
import { mediaFor, screenAssets, type Screen } from "../config/assets";
import { androidRelease, downloads } from "../config/downloads";
import { Footer, MapCredits, Navbar } from "../components/Layout";
import Reveal from "../components/Reveal";
import { DownloadChoices } from "../components/DownloadActions";
import SupportCard, { TeaCupIcon } from "../components/SupportCard";
import HeroHighlight from "../components/HeroHighlight";
import { AppScreenshot } from "../components/product/PhonePreview";
import OnlinePreview from "../components/product/OnlinePreview";
import LaunchFilm from "../components/product/LaunchFilm";
import InteractivePreview from "../components/product/InteractivePreview";
import VideoShowcase from "../components/product/VideoShowcase";
import FogDemo from "../components/product/FogDemo";

export const metadata: Metadata = {
  alternates: site.url ? { canonical: site.url } : undefined,
};

const features: { screen: Screen; category: string; title: string; description: string }[] = [
  { screen: "fog-of-war", category: "Territory", title: "Lift the fog.", description: "Go somewhere new. As you move, the fog lifts and the streets you discover stay on your map." },
  { screen: "places", category: "Saved places", title: "Keep your favourite spots.", description: "Save the places you come back to. MapMine can recognise repeat visits while location tracking is on." },
  { screen: "heatmap", category: "Heatmap", title: "Find your usual routes.", description: "See the streets you travel most often and the places where you spend the most time." },
  { screen: "activity", category: "Activity", title: "Look back at your week.", description: "See how far you travelled, how much new ground you covered, and which days took you somewhere new." },
  { screen: "achievements", category: "Milestones", title: "Mark a milestone.", description: "Earn milestones for new territory, landmarks, and streaks. Share an achievement when you want to show it off." },
];

const privacy = [
  { icon: Database, text: "Exploration history stored on your device" },
  { icon: Power, text: "Location tracking you can pause" },
  { icon: FileDown, text: "Personal data export" },
  { icon: Trash2, text: "Location history deletion" },
  { icon: Fingerprint, text: "GPS coordinates and routes excluded from usage analytics" },
];

export default function Home() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: site.name,
    description: site.description,
    applicationCategory: "GameApplication",
    operatingSystem: "Android, iOS",
    softwareVersion: site.version,
    ...(site.url ? { url: site.url } : {}),
  };
  return <>
    <Navbar />
    <div aria-hidden="true" className="scroll-progress" />
    <main id="main">
      <section className="hero" aria-labelledby="hero-heading">
        <div className="hero-media" aria-hidden="true">
          <Image src="/hero-cat.jpg" alt="" fill priority sizes="100vw" className="hero-photo" />
          <div className="hero-scrim" />
        </div>
        <div className="hero-copy shell">
          <h1 id="hero-heading">Where the <HeroHighlight>fuck</HeroHighlight> am i?</h1>
          <p className="hero-description">Walk or run to lift the fog. Watch your own map take shape, one street at a time.</p>
          <div className="hero-actions" id="hero-actions">
            <a className="button button-light" href={androidRelease.url}><ArrowDownToLine size={17} aria-hidden="true" />Get for Android</a>
            <a className="button button-dark" href={site.support} target="_blank" rel="noopener noreferrer"><TeaCupIcon size={17} />Support</a>
          </div>
        </div>
      </section>

      <LaunchFilm />

      <section id="explore" className="shell demo section-space" aria-labelledby="demo-heading">
        <Reveal className="demo-heading"><p className="eyebrow">Interactive demo</p><h2 id="demo-heading">Every step reveals<br />something new.</h2>
          <p>Move the marker and watch the fog lift. Your own map works the same way as you travel.</p>
        </Reveal>
        <Reveal className="demo-card" media delay={0.06}><FogDemo /><div className="demo-credit"><MapCredits /></div></Reveal>
      </section>

      <FeatureBrowser items={features}>
        {features.map(feature => {
          const media = mediaFor(feature.screen);
          const mapBased = feature.screen === "fog-of-war" || feature.screen === "heatmap";
          return (
            <figure key={feature.screen}>
              <div className={`feature-visual feature-${feature.screen}`}>
                {media.video ? <VideoShowcase sources={media.video} title={media.alt}
                  fallback={<AppScreenshot src={media.screenshot} alt={media.alt} screen={feature.screen} />} /> :
                  media.screenshot ? <AppScreenshot src={media.screenshot} alt={media.alt} screen={feature.screen} /> :
                    <InteractivePreview screen={feature.screen} />}
              </div>
              <figcaption className="feature-caption">
                {media.video ? "App recording" : media.screenshot ? "App screenshot" : "Interactive interface preview"}
                {mapBased && <MapCredits />}
              </figcaption>
            </figure>
          );
        })}
      </FeatureBrowser>

      <OnlinePreview />

      <section className="gallery-section section-space shell" aria-labelledby="gallery-heading">
        <Gallery>
          {screenAssets.map(({ id, label, alt }) => {
            const { screenshot } = mediaFor(id);
            return <figure key={id} className="gallery-item">
              <Reveal media><AppScreenshot src={screenshot} alt={alt} screen={id} /></Reveal>
              <figcaption><strong>{label}</strong><span>{screenshot ? "App screenshot" : "Interface preview"}</span></figcaption>
            </figure>;
          })}
        </Gallery>
        <div className="gallery-credit"><MapCredits /></div>
      </section>

      <section id="privacy" className="privacy section-space" aria-labelledby="privacy-heading">
        <div className="shell privacy-layout">
          <Reveal><p className="eyebrow">Privacy</p><h2 id="privacy-heading">Your world.<br />Your data.</h2>
            <p>MapMine keeps your journeys, saved places, and discovered territories on your device. You decide when tracking runs and what to keep.</p>
            <Link className="privacy-link" href="/privacy/" prefetch={false}>Read the privacy policy</Link>
          </Reveal>
          <Reveal delay={0.09}><ul>{privacy.map(({ icon: Icon, text }) => <li key={text}><Icon size={19} strokeWidth={1.7} aria-hidden="true" /><span>{text}</span></li>)}</ul></Reveal>
        </div>
      </section>

      <section id="download" className="download shell section-space" aria-labelledby="download-heading">
        <Reveal><h2 id="download-heading">Go outside.<br />Discover something.</h2><p>A familiar street can become a new adventure.</p></Reveal>
        <Reveal delay={0.08}>
          <DownloadChoices links={downloads} />
          <div className="project-links">
            <a href={site.github} className="button button-quiet">Open source on GitHub <ArrowUpRight size={15} aria-hidden="true" /></a>
          </div>
        </Reveal>
      </section>

      <Reveal><SupportCard href={site.support} /></Reveal>
    </main>
    <Reveal><Footer /></Reveal>
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
  </>;
}
