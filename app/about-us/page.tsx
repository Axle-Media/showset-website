import type { Metadata } from "next";
import { parseHTML } from "linkedom";
import { conceptDocument } from "@/lib/concept-12/document";
import { defaultPages, defaultGlobals } from "@/lib/data";
import { siteOrigin, organisation, pageMetadata, jsonLd } from "@/lib/concept-12/metadata";
import LegalMobileMenu from "@/components/LegalMobileMenu";
import AboutFeaturedCarousel from "@/components/AboutFeaturedCarousel";
import AboutScrollMotion from "@/components/AboutScrollMotion";

const aboutRoute = "/about-us/";
const aboutTitle = "About Showset | Events & Creative Agency South Africa";
const aboutDescription = "Meet the founders of Showset, a Cape Town events and creative agency delivering events, design, digital and production across South Africa and internationally.";
const aboutMeta = pageMetadata(aboutTitle, aboutDescription, aboutRoute);
export const metadata: Metadata = {
  ...aboutMeta,
  // The direct-link preview stays out of Search until its proof and imagery are approved.
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

type Founder = { id: string; name: string; role: string; copy: string; portrait?: string; gif?: string };
const founders: Founder[] = [
  { id: "sammy-gorman", name: "Sammy Gorman", role: "Events & experiences", copy: "The organiser. Making the big picture happen without losing sight of the little things." },
  { id: "wayne-van-schalkwyk", name: "Wayne van Schalkwyk", role: "Live & production", copy: "The problem solver. Keeping the show moving, even when the unexpected happens." },
  { id: "james-geldenhuys", name: "James Geldenhuys", role: "Creative & digital", copy: "The ideas person. Turning a good brief into something people actually remember.", gif: "https://media1.tenor.com/m/8thjMy0CfgkAAAAd/jim-carrey-bruce-almighty.gif" },
];
const serviceDescriptions: Record<string, string> = {
  "/events-experiences/": "Conferences, launches and celebrations.",
  "/creative-design/": "Brand identities, design and creative campaigns.",
  "/digital-marketing/": "Websites, content and digital marketing.",
  "/content-production/": "Live shows, staging, film and photography.",
};
const services = defaultGlobals.header.services.map(({ label, href }) => ({
  title: label,
  href,
  body: serviceDescriptions[href] ?? "",
}));

const aboutUrl = aboutMeta.alternates.canonical;
const founderRef = (person: Founder) => ({ "@id": aboutUrl + "#" + person.id });
const aboutSchema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "AboutPage", "@id": aboutUrl + "#webpage", url: aboutUrl, name: aboutTitle,
      description: aboutDescription, isPartOf: { "@id": siteOrigin + "/#website" }, inLanguage: "en-GB",
      about: { "@id": organisation }, mainEntity: { "@id": organisation },
      breadcrumb: { "@id": aboutUrl + "#breadcrumbs" },
      mentions: [...founders.map(founderRef), ...services.map(service => ({ "@id": siteOrigin + service.href + "#service" }))] },
    { "@type": "Organization", "@id": organisation, founder: founders.map(founderRef) },
    ...founders.map(person => ({ "@type": "Person", ...founderRef(person), name: person.name,
      jobTitle: "Co-founder", description: person.role + ". " + person.copy,
      worksFor: { "@id": organisation }, url: aboutUrl + "#" + person.id })),
    { "@type": "BreadcrumbList", "@id": aboutUrl + "#breadcrumbs", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: siteOrigin + "/" },
      { "@type": "ListItem", position: 2, name: "About Us", item: aboutUrl },
    ] },
  ],
};

function FounderCard({ person, index }: { person: Founder; index: number }) {
  return <article className="about-founder" id={person.id}>
    <label className="about-portrait">
      <input className="about-motion-toggle" type="checkbox" aria-label={`Toggle personality preview for ${person.name}`} />
      <span className="about-portrait-front">
        {person.portrait ? <img src={person.portrait} alt={person.name} width={600} height={720} /> :
          <span className="about-image-placeholder" data-nosnippet=""><svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="16" r="8" stroke="currentColor" strokeWidth="1.5"/><path d="M9 40c0-8 6-13 15-13s15 5 15 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg><span>Founder portrait {index + 1}</span></span>}
      </span>
      <span className="about-portrait-motion" aria-hidden="true">
        {person.gif ? <img src={person.gif} alt="" width={600} height={720} loading="lazy" referrerPolicy="no-referrer" /> :
          <span className="about-gif-placeholder"><span className="about-play">▶</span></span>}
      </span>
    </label>
    <div className="about-founder-body"><span className="about-role">{person.role}</span><h3>{person.name}</h3><p>{person.copy}</p></div>
  </article>;
}

export default function AboutUsPage() {
  const { document } = parseHTML("<!doctype html><html><body><div id='about-source'></div></body></html>");
  const source = document.getElementById("about-source")!;
  source.innerHTML = conceptDocument(defaultPages.home, defaultGlobals);
  for (const el of source.querySelectorAll(".site-header .active, .mobile-panel .active, .site-header [aria-current], .mobile-panel [aria-current]")) {
    el.classList.remove("active"); el.removeAttribute("aria-current");
  }
  const header = source.querySelector(".site-header")?.outerHTML || "";
  const mobile = source.querySelector(".mobile-panel")?.outerHTML || "";
  const footer = source.querySelector(".footer")?.outerHTML || "";
  const carousel = source.querySelector("#case-carousel")?.outerHTML || "";
  const closing = source.querySelector("#ending")?.outerHTML || "";

  return <div className="concept-12-root legal-page about-preview">
    <style>{styles}</style>
    <script id="showset-about-schema" type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(aboutSchema) }} />
    <a className="skip-link" href="#main">Skip to content</a>
    <div dangerouslySetInnerHTML={{ __html: header + mobile }} />
    <LegalMobileMenu />
    <AboutScrollMotion enabled={defaultGlobals.motion.enabled} />
    <main id="main" className="about-main">
      <section className="about-hero">
        <div className="about-inner">
          <h1>Events run by the<br className="about-desktop-break" /> <em>people who plan them<span className="headline-period" data-period-tone="light">.</span></em></h1>
          <p>We are a founder-led events and creative agency based in Cape Town, working across South Africa and internationally. Three founders. One hands-on team. From the first conversation to the last guest leaving, we are right there with you.</p>
          <div className="about-actions"><a className="solid-link" href="/contact/#contact-form">Start a conversation <span aria-hidden="true"><svg className="showset-arrow-up-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M7 7h10v10 M7 17 17 7" /></svg></span></a><a className="text-arrow-link" href="#about-work">See our work <span aria-hidden="true"><svg className="showset-arrow-up-right" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" focusable="false"><path d="M7 7h10v10 M7 17 17 7" /></svg></span></a></div>
        </div>
      </section>
      <section className="about-section about-team" id="about-team">
        <div className="about-inner">
          <h2>Three founders. <em>Every event<span className="headline-period" data-period-tone="light">.</span></em></h2>
          <div className="about-founders">{founders.map((person, index) => <FounderCard key={person.role} person={person} index={index} />)}</div>
          <p className="about-team-note"><strong>No handovers to strangers.</strong> No layers between you and the people making it happen. Just us, doing what we love.</p>
        </div>
      </section>
      <section className="about-section about-band">
        <div className="about-inner">
          <h2>Serious about the work. <em>Not ourselves<span className="headline-period" data-period-tone="light">.</span></em></h2>
          <div className="about-values">
            <div><h3>We show up<span>.</span></h3><p>We are there when it matters, not just when it is easy.</p></div>
            <div><h3>We care<span>.</span></h3><p>Good people, good work and the details that make a difference.</p></div>
            <div><h3>We keep it human<span>.</span></h3><p>Big ideas, honest conversations and a good laugh along the way.</p></div>
          </div>
        </div>
      </section>
      <section className="about-section" id="about-work">
        <div className="about-inner">
          <div className="about-section-heading"><h2>Our work<span>.</span></h2><a className="understated-link about-text-link" href="/our-work/">All work <span aria-hidden="true">↗</span></a></div>
          <AboutFeaturedCarousel markup={carousel} motionEnabled={defaultGlobals.motion.enabled} />
          <div className="about-proof">
            <h3>Before Showset<span>.</span></h3><p>Our founders bring experience from across the industry.</p>
            <div className="about-proof-grid" data-nosnippet="">{["Previous project", "Previous project", "Previous project", "Previous project"].map((item, i) => <div className="about-proof-placeholder" key={i}><span>{item} {i+1}</span><small>Project / client to confirm</small></div>)}</div>
            <div className="about-metrics" data-nosnippet="">{["Combined years of experience", "Events delivered", "Largest audience"].map(label => <div key={label}><strong>[To confirm]</strong><small>{label}</small></div>)}</div>
          </div>
        </div>
      </section>
      <section className="about-section about-band">
        <div className="about-inner"><h2>What we do<span>.</span></h2>
          <div className="about-services">{services.map(s => <a key={s.href} className="about-service" href={s.href}><h3>{s.title}<span>.</span></h3><p>{s.body}</p><span className="about-text-link">Find out more <span aria-hidden="true">↗</span></span></a>)}</div>
        </div>
      </section>
      <section className="about-section about-testimonial"><div className="about-inner"><blockquote data-nosnippet=""><p>“[A real client quote about working with the Showset founders.]”</p><cite>Client name and company to confirm</cite></blockquote></div></section>
      <div dangerouslySetInnerHTML={{ __html: closing }} />
    </main>
    <div dangerouslySetInnerHTML={{ __html: footer }} />
  </div>;
}

const styles = `
.about-preview{background:var(--deep);color:var(--ice);--about-section-space:clamp(78px,7vw,110px);--about-heading-gap:clamp(28px,3.4vw,44px);--about-copy-gap:var(--v12-para-gap);--about-grid-gap:clamp(16px,1.65vw,24px);--about-card-padding:clamp(21px,2.55vw,36px)}
.about-preview .about-main{overflow:clip}
.about-preview .about-inner{width:100%;max-width:none;margin-inline:auto;padding-inline:var(--gutter)}
.about-preview .about-hero{position:relative;isolation:isolate;overflow:hidden;padding:calc(var(--header-height) + clamp(58px,6vw,96px)) 0 clamp(36px,4vw,58px);background:radial-gradient(ellipse at 12% 0%,var(--navy) 0%,transparent 80%)}
.about-preview .about-hero::before{content:"";position:absolute;inset:0;z-index:-1;pointer-events:none;background:url('/concept-12/1b616f1453439459e46f.svg') no-repeat center center / cover;opacity:.28;mask-image:linear-gradient(to bottom,#000 0%,#000 58%,transparent 100%)}
.about-preview #main h1{font-size:var(--showset-photo-size)!important;max-width:1130px;margin:0 0 clamp(24px,2.8vw,40px)}
.about-preview #main h2:not(#ending h2){margin:0 0 var(--about-heading-gap)}
.about-preview #main h3:not(.case-story h3){margin:0 0 var(--about-copy-gap)}
.about-preview #main h2:not(#ending h2) span,.about-preview #main h3:not(.case-story h3) span{color:var(--teal)}
.about-preview #main :is(h1,h2,h3) em > .headline-period[data-period-tone="light"]{color:var(--ice)!important}
.about-preview #main #ending .accent-text .service-period{color:var(--ice)!important}
.about-preview #main p:not(.case-story p):not(#ending p){color:rgba(250,249,253,.78);margin:0}
.about-preview .about-hero p{max-width:600px}
.about-preview .about-actions{display:flex;align-items:center;flex-wrap:wrap;gap:28px;margin-top:clamp(21px,2.5vw,31px)}
.about-preview .about-section{padding:var(--about-section-space) 0}
.about-preview .about-team{padding-top:0}
.about-preview .about-founders{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--about-grid-gap)}
.about-preview .about-founder,.about-preview .about-service{min-width:0;border:1px solid var(--line);border-radius:12px;background:var(--deep2);overflow:hidden}
.about-preview .about-portrait{position:relative;display:block;aspect-ratio:4/4.65;isolation:isolate;overflow:hidden;cursor:pointer;background:var(--navy2);color:var(--muted)}
.about-preview .about-motion-toggle{position:absolute;width:1px;height:1px;opacity:0;left:12px;top:12px}
.about-preview .about-portrait:focus-within{outline:2px solid var(--teal);outline-offset:-4px}
.about-preview .about-portrait-front,.about-preview .about-portrait-motion{position:absolute;inset:0;display:grid;place-items:center;transition:opacity .25s}
.about-preview .about-portrait img{width:100%;height:100%;object-fit:cover}
.about-preview .about-portrait-motion img{object-fit:cover;object-position:center center;background:var(--deep)}
.about-preview .about-image-placeholder,.about-preview .about-gif-placeholder{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;text-align:center;padding:18px;font-size:14px}
.about-preview .about-image-placeholder svg{width:48px;height:48px;opacity:.65}
.about-preview .about-portrait-motion{opacity:0;background:radial-gradient(ellipse at 50% 40%,#176b72,var(--navy));pointer-events:none}
.about-preview .about-play{border:1px solid var(--teal);width:54px;height:54px;border-radius:50%;display:grid;place-items:center;color:var(--teal);font-size:19px}
.about-preview .about-motion-toggle:checked~.about-portrait-motion{opacity:1}
.about-preview .about-motion-toggle:checked~.about-portrait-front{opacity:0}
@media(hover:hover) and (pointer:fine){.about-preview .about-portrait:hover .about-portrait-motion{opacity:1}.about-preview .about-portrait:hover .about-portrait-front{opacity:0}}
.about-preview .about-founder-body{padding:var(--about-card-padding)}
.about-preview .about-role{display:block;font-size:14px;font-weight:650;color:var(--teal);margin-bottom:12px}
.about-preview .about-team-note{margin-top:var(--about-heading-gap)!important;max-width:none;width:100%}
.about-preview .about-team-note strong{font-weight:700}
.about-preview .about-band{background:var(--navy)}
.about-preview .about-values{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--about-grid-gap)}
.about-preview .about-values>div{position:relative;padding-top:calc(var(--about-copy-gap) + 1px)}
.about-preview .about-values>div::before{content:"";position:absolute;top:0;left:0;width:85%;height:1px;background:var(--teal);pointer-events:none}
@media(max-width:600px){.about-preview .about-values>div::before{left:50%;transform:translateX(-50%)}}
.about-preview #main .about-values p{max-width:30ch;text-wrap:balance}
@media(max-width:600px){.about-preview #main .about-values p{margin-inline:auto}}
.about-preview .about-section-heading{display:flex;align-items:baseline;justify-content:space-between;gap:var(--about-grid-gap)}
.about-preview .about-text-link{color:var(--teal);font-size:14px!important;font-weight:650;white-space:normal}
.about-preview .about-text-link:hover{text-decoration:underline;text-underline-offset:4px}
.about-preview .about-section-heading > .about-text-link{color:var(--ice);text-decoration:none}
.about-preview .about-section-heading > .about-text-link:is(:hover,:focus-visible){color:var(--teal);text-decoration:none}
.about-preview #portfolio-section{padding:0;background:none;overflow:visible}
.about-preview .about-proof{border-top:1px solid var(--line);margin-top:var(--about-heading-gap);padding-top:var(--about-heading-gap)}
.about-preview .about-proof-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--about-grid-gap);margin:var(--about-copy-gap) 0 var(--about-heading-gap)}
.about-preview .about-proof-placeholder{padding:clamp(15px,1.5vw,22px);border:1px solid var(--line);border-radius:12px;min-width:0;background:var(--deep2)}
.about-preview .about-proof-placeholder span,.about-preview .about-proof-placeholder small{display:block;font-size:14px}
.about-preview .about-proof-placeholder small,.about-preview .about-metrics small{color:var(--muted);margin-top:6px}
.about-preview .about-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:var(--about-grid-gap)}
.about-preview .about-metrics>div{position:relative;padding-top:calc(clamp(24px,2.1vw,32px) + 1px)}
.about-preview .about-metrics>div::before{content:"";position:absolute;top:0;left:0;width:85%;height:1px;background:var(--teal);pointer-events:none}
@media(max-width:600px){.about-preview .about-metrics>div::before{left:50%;transform:translateX(-50%)}}
.about-preview .about-metrics strong{display:block;font-family:var(--display);font-size:var(--showset-card-size);font-weight:650;letter-spacing:var(--v12-head-tracking)}
.about-preview .about-metrics small{display:block;font-size:14px}
.about-preview .about-services{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:var(--about-grid-gap)}
.about-preview .about-service{padding:var(--about-card-padding);display:flex;flex-direction:column;gap:var(--about-copy-gap);transition:border-color .2s}
.about-preview .about-service:hover{border-color:var(--teal)}
.about-preview .about-service h3{margin-bottom:0!important}
.about-preview .about-service .about-text-link{margin-top:auto;display:inline-flex;gap:10px;align-items:center}
.about-preview .about-testimonial blockquote{margin:0 auto;max-width:850px}
.about-preview #main .about-testimonial blockquote p{font-family:var(--display)!important;font-size:var(--showset-card-size)!important;line-height:1.45!important;color:var(--ice);letter-spacing:var(--v12-head-tracking)!important}
.about-preview .about-testimonial cite{display:block;color:var(--muted);font-size:14px;font-style:normal;margin-top:18px}
@media(max-width:1200px){.about-preview .about-services,.about-preview .about-proof-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(min-width:601px) and (max-width:950px){.about-preview .about-founders{grid-template-columns:1fr}.about-preview .about-founder{display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);align-items:center}.about-preview .about-portrait{aspect-ratio:4/4.1}}
@media(max-width:600px){
.about-preview{--about-section-space:clamp(58px,12vw,78px);--about-heading-gap:clamp(24px,5vw,32px);--about-card-padding:clamp(19px,5vw,27px)}
.about-preview .about-desktop-break{display:none}
.about-preview .about-hero{padding-top:calc(var(--header-height) + 52px);text-align:center}
.about-preview .about-hero p,.about-preview .about-team-note{margin-inline:auto}
.about-preview .about-actions{justify-content:center;gap:10px 14px}
.about-preview .about-founders,.about-preview .about-values,.about-preview .about-services,.about-preview .about-metrics{grid-template-columns:1fr}
.about-preview .about-portrait{aspect-ratio:4/4.1}
.about-preview .about-section-heading{flex-direction:column;align-items:center;gap:12px;margin-bottom:var(--about-heading-gap)}
.about-preview #main .about-section-heading h2{margin:0}
.about-preview .about-section-heading .about-text-link{padding-block:4px}
.about-preview #main :is(.about-team,.about-band,.about-proof,.about-testimonial) :is(h2,h3,p,cite){text-align:center}
.about-preview .about-role,.about-preview .about-metrics,.about-preview .about-proof-grid{text-align:center}
.about-preview .about-service .about-text-link{align-self:center}
}
@media(max-width:360px){.about-preview .about-proof-grid{grid-template-columns:1fr}}
@media(prefers-reduced-motion:reduce){.about-preview *{scroll-behavior:auto!important}.about-preview .about-portrait-motion,.about-preview .about-portrait-front{transition:none}.about-preview .about-portrait-motion img{display:none}}

/* One-time editorial card entrances, using the site's soft-rise distance
   and easing. Text on patterned backgrounds remains immediately readable. */
@media(prefers-reduced-motion:no-preference){
  .about-preview :is(.about-founder,.about-service)[data-about-reveal="pending"]{
    opacity:0;transform:translate3d(0,22px,0);
  }
  .about-preview :is(.about-founder,.about-service)[data-about-reveal="entered"]{
    animation:about-card-rise .85s cubic-bezier(.2,.75,.2,1) backwards;
    animation-delay:var(--about-rise-delay,0ms);
  }
  .about-preview :is(.about-founder,.about-service):focus-within{
    opacity:1;transform:none;animation:none!important;
  }
  .about-preview :is(.about-values>div,.about-metrics>div)[data-about-reveal="pending"]::before{
    clip-path:inset(0 100% 0 0);
  }
  .about-preview :is(.about-values>div,.about-metrics>div)[data-about-reveal="entered"]::before{
    animation:about-rule-reveal .85s var(--easing) backwards;
    animation-delay:var(--about-rise-delay,0ms);
  }
  @media(min-width:951px){
    .about-preview :is(.about-founder,.about-service,.about-values>div,.about-metrics>div):nth-child(2){--about-rise-delay:85ms}
    .about-preview :is(.about-founder,.about-service,.about-values>div,.about-metrics>div):nth-child(3){--about-rise-delay:170ms}
    .about-preview :is(.about-founder,.about-service,.about-values>div,.about-metrics>div):nth-child(4){--about-rise-delay:255ms}
  }
  @media(max-width:600px){
    .about-preview :is(.about-values>div,.about-metrics>div)[data-about-reveal="pending"]::before{clip-path:inset(0 50% 0 50%)}
    .about-preview :is(.about-values>div,.about-metrics>div)[data-about-reveal="entered"]::before{animation-name:about-rule-reveal-centred}
  }
}
@keyframes about-card-rise{from{opacity:0;transform:translate3d(0,22px,0)}to{opacity:1;transform:none}}
@keyframes about-rule-reveal{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
@keyframes about-rule-reveal-centred{from{clip-path:inset(0 50% 0 50%)}to{clip-path:inset(0 0 0 0)}}
`;
