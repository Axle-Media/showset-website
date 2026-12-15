import type { Metadata } from "next";
import { parseHTML } from "linkedom";
import { conceptDocument } from "@/lib/concept-12/document";
import { defaultPages, defaultGlobals } from "@/lib/data";
import LegalMobileMenu from "@/components/LegalMobileMenu";

export const metadata: Metadata = {
  title: "About us | Showset",
  description: "Meet the people behind Showset, an independent events and creative agency in Cape Town working across South Africa and internationally.",
  robots: { index: false, follow: false, googleBot: { index: false, follow: false } },
};

type Founder = { name: string; role: string; copy: string; portrait?: string; gif?: string };
const founders: Founder[] = [
  { name: "[Founder name]", role: "Events & experiences", copy: "The organiser. Making the big picture happen without losing sight of the little things." },
  { name: "[Founder name]", role: "Live & production", copy: "The problem solver. Keeping the show moving, even when the unexpected happens." },
  { name: "[Founder name]", role: "Creative & digital", copy: "The ideas person. Turning a good brief into something people actually remember." },
];
const services = [
  { title: "Events", body: "Conferences, launches, celebrations and experiences.", href: "/events-experiences/" },
  { title: "Live & production", body: "Live shows, staging, film and photography.", href: "/content-production/" },
  { title: "Creative", body: "Brand identities, design and creative campaigns.", href: "/creative-design/" },
  { title: "Digital", body: "Websites, content and digital marketing.", href: "/digital-marketing/" },
];
const work = [
  { title: "The Amaze-Ball", category: "Events & experiences", copy: "A charity padel tournament and cocktail evening with purpose beyond the court.", href: "/work/the-amaze-ball/", image: "/media/showset/amaze-ball/amaze-ball-hero-edited-v2.webp" },
  { title: "ProVault", category: "Creative, digital & content", copy: "A connected brand and digital platform for Freestyle Legends.", href: "/work/provault/", image: "/media/provault/16-platform-creative-workspace.webp" },
];

function FounderCard({ person, index }: { person: Founder; index: number }) {
  return <article className="about-founder">
    <label className="about-portrait">
      <input className="about-motion-toggle" type="checkbox" aria-label={`Toggle personality preview for founder ${index + 1}`} />
      <span className="about-portrait-front">
        {person.portrait ? <img src={person.portrait} alt={person.name} width={600} height={720} /> :
          <span className="about-image-placeholder"><svg viewBox="0 0 48 48" width="48" height="48" fill="none" aria-hidden="true"><circle cx="24" cy="16" r="8" stroke="currentColor" strokeWidth="1.5"/><path d="M9 40c0-8 6-13 15-13s15 5 15 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg><span>Founder portrait {index + 1}</span></span>}
      </span>
      <span className="about-portrait-motion" aria-hidden="true">
        {person.gif ? <img src={person.gif} alt="" width={600} height={720} /> :
          <span className="about-gif-placeholder"><span className="about-play">▶</span><strong>Personality in motion.</strong><small>GIF preview placeholder</small></span>}
      </span>
      <span className="about-portrait-hint"><span aria-hidden="true">↗</span> <span className="about-hint-desktop">Hover to meet me</span><span className="about-hint-touch">Tap to meet me</span></span>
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

  return <div className="concept-12-root legal-page about-preview">
    <style>{styles}</style>
    <a className="skip-link" href="#main">Skip to content</a>
    <div dangerouslySetInnerHTML={{ __html: header + mobile }} />
    <LegalMobileMenu />
    <main id="main" className="about-main">
      <section className="about-hero">
        <div className="about-inner">
          <h1>Events run by the<br className="about-desktop-break" /> people who <em>plan them<span>.</span></em></h1>
          <p>Three founders. One hands-on team. From the first conversation to the last guest leaving, we are right there with you.</p>
          <div className="about-actions"><a className="about-button about-primary" href="/contact/#contact-form">Start a conversation <span aria-hidden="true">↗</span></a><a className="about-button about-secondary" href="#about-work">See our work <span aria-hidden="true">↓</span></a></div>
        </div>
      </section>
      <section className="about-section about-team" id="about-team">
        <div className="about-inner">
          <h2>Three founders. <em>Every event<span>.</span></em></h2>
          <div className="about-founders">{founders.map((person, index) => <FounderCard key={person.role} person={person} index={index} />)}</div>
          <p className="about-team-note">No handovers to strangers. No layers between you and the people making it happen. Just us, doing what we love.</p>
        </div>
      </section>
      <section className="about-section about-band">
        <div className="about-inner">
          <h2>Serious about the work. <em>Not ourselves<span>.</span></em></h2>
          <div className="about-values">
            <div><h3>We show up<span>.</span></h3><p>We are there when it matters, not just when it is easy.</p></div>
            <div><h3>We care<span>.</span></h3><p>Good people, good work and the details that make a difference.</p></div>
            <div><h3>We keep it human<span>.</span></h3><p>Big ideas, honest conversations and a good laugh along the way.</p></div>
          </div>
        </div>
      </section>
      <section className="about-section" id="about-work">
        <div className="about-inner">
          <div className="about-section-heading"><h2>Our work<span>.</span></h2><a className="about-text-link" href="/our-work/">All work <span aria-hidden="true">↗</span></a></div>
          <div className="about-work-grid">{work.map(project => <a className="about-work-card" href={project.href} key={project.href}>
            <div className="about-work-image"><img src={project.image} alt={project.title} width={900} height={600} loading="lazy" /></div>
            <div className="about-work-body"><span className="about-role">{project.category}</span><h3>{project.title} <span aria-hidden="true">↗</span></h3><p>{project.copy}</p></div>
          </a>)}</div>
          <div className="about-proof">
            <h3>Before Showset<span>.</span></h3><p>Our founders bring experience from across the industry.</p>
            <div className="about-proof-grid">{["Previous project", "Previous project", "Previous project", "Previous project"].map((item, i) => <div className="about-proof-placeholder" key={i}><span>{item} {i+1}</span><small>Project / client to confirm</small></div>)}</div>
            <div className="about-metrics">{["Combined years of experience", "Events delivered", "Largest audience"].map(label => <div key={label}><strong>[To confirm]</strong><small>{label}</small></div>)}</div>
          </div>
        </div>
      </section>
      <section className="about-section about-band">
        <div className="about-inner"><h2>What we do<span>.</span></h2>
          <div className="about-services">{services.map(s => <a key={s.href} className="about-service" href={s.href}><h3>{s.title}<span>.</span></h3><p>{s.body}</p><span className="about-text-link">Find out more ↗</span></a>)}</div>
        </div>
      </section>
      <section className="about-section about-testimonial"><div className="about-inner"><blockquote><p>“[A real client quote about working with the Showset founders.]”</p><cite>Client name and company to confirm</cite></blockquote></div></section>
      <section className="about-cta"><div className="about-inner"><div><h2>Got an event coming up?</h2><p>Tell us what you have in mind. We will take it from there.</p></div><a className="about-button about-dark" href="/contact/#contact-form">Send a brief <span aria-hidden="true">↗</span></a></div></section>
    </main>
    <div dangerouslySetInnerHTML={{ __html: footer }} />
  </div>;
}

const styles = `
.about-preview{background:var(--deep);color:var(--ice)}
.about-preview .about-main{overflow:clip}
.about-preview .about-inner{width:100%;max-width:1600px;margin-inline:auto;padding-inline:var(--gutter)}
.about-preview .about-hero{padding:clamp(150px,15vw,235px) 0 clamp(65px,8vw,120px);background:radial-gradient(ellipse at 12% 0%,var(--navy) 0%,transparent 80%)}
.about-preview #main h1{font-size:clamp(42px,6.15vw,94px)!important;line-height:1.06!important;letter-spacing:-.055em!important;font-weight:700;max-width:1130px;margin:0 0 25px}
.about-preview #main h2{font-size:clamp(30px,3.7vw,56px)!important;line-height:1.15!important;letter-spacing:-.045em!important;margin:0 0 30px}
.about-preview #main h3{font-size:clamp(20px,2vw,28px)!important;line-height:1.2!important;letter-spacing:-.035em!important;margin:0 0 10px}
.about-preview #main h2 span,.about-preview #main h3 span{color:var(--teal)}
.about-preview #main h1 em span,.about-preview #main h2 em span{color:var(--ice)}
.about-preview #main p{font-size:17px!important;line-height:1.65;color:var(--muted);margin:0}
.about-preview .about-hero p{max-width:600px}
.about-preview .about-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:30px}
.about-preview .about-button{display:inline-flex;align-items:center;justify-content:center;gap:24px;min-height:48px;border-radius:100px;padding:12px 23px;font-size:14px!important;font-weight:700;border:1px solid transparent;transition:box-shadow .2s,border-color .2s}
.about-preview .about-primary{background:var(--teal);color:var(--deep)}
.about-preview .about-secondary{border-color:var(--line);color:var(--ice)}
.about-preview .about-button:hover{box-shadow:0 0 18px rgba(18,186,175,.35);border-color:var(--teal)}
.about-preview .about-section{padding:clamp(55px,7vw,105px) 0}
.about-preview .about-team{padding-top:15px}
.about-preview .about-founders{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(14px,2vw,28px)}
.about-preview .about-founder,.about-preview .about-work-card,.about-preview .about-service{border:1px solid var(--line);border-radius:13px;background:var(--deep2);overflow:hidden}
.about-preview .about-portrait{position:relative;display:block;aspect-ratio:4/4.65;isolation:isolate;overflow:hidden;cursor:pointer;background:var(--navy2);color:var(--muted)}
.about-preview .about-motion-toggle{position:absolute;width:1px;height:1px;opacity:0;left:12px;top:12px}
.about-preview .about-portrait:focus-within{outline:2px solid var(--teal);outline-offset:-4px}
.about-preview .about-portrait-front,.about-preview .about-portrait-motion{position:absolute;inset:0;display:grid;place-items:center;transition:opacity .25s}
.about-preview .about-portrait img,.about-preview .about-work-image img{width:100%;height:100%;object-fit:cover}
.about-preview .about-image-placeholder,.about-preview .about-gif-placeholder{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:13px;text-align:center;padding:18px;font-size:13px}
.about-preview .about-image-placeholder svg{width:48px;height:48px;opacity:.65}
.about-preview .about-portrait-motion{opacity:0;background:radial-gradient(ellipse at 50% 40%,#176b72,var(--navy));pointer-events:none}
.about-preview .about-portrait-motion strong{color:var(--ice);font-family:var(--display);font-size:clamp(18px,2vw,27px);letter-spacing:-.04em}
.about-preview .about-play{border:1px solid var(--teal);width:54px;height:54px;border-radius:50%;display:grid;place-items:center;color:var(--teal);font-size:19px}
.about-preview .about-portrait-hint{position:absolute;bottom:14px;left:14px;background:var(--deep);color:var(--ice);border:1px solid var(--line);border-radius:100px;padding:7px 12px;font-size:12px;display:flex;gap:8px;align-items:center}
.about-preview .about-portrait-hint>span:first-child{color:var(--teal)}
.about-preview .about-hint-touch{display:none}
.about-preview .about-motion-toggle:checked~.about-portrait-motion{opacity:1}
.about-preview .about-motion-toggle:checked~.about-portrait-front{opacity:0}
@media(hover:hover) and (pointer:fine){.about-preview .about-portrait:hover .about-portrait-motion{opacity:1}.about-preview .about-portrait:hover .about-portrait-front{opacity:0}}
@media(hover:none),(pointer:coarse){.about-preview .about-hint-touch{display:inline}.about-preview .about-hint-desktop{display:none}}
.about-preview .about-founder-body,.about-preview .about-work-body{padding:clamp(17px,2.25vw,29px)}
.about-preview .about-role{display:block;font-size:12px;font-weight:650;color:var(--teal);margin-bottom:9px}
.about-preview .about-team-note{margin-top:26px!important;max-width:850px}
.about-preview .about-band{background:var(--navy)}
.about-preview .about-values{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:25px}
.about-preview .about-values>div{border-top:1px solid var(--teal);padding-top:22px}
.about-preview .about-section-heading{display:flex;align-items:baseline;justify-content:space-between;gap:18px}
.about-preview .about-text-link{color:var(--teal);font-size:14px!important;font-weight:650;white-space:nowrap}
.about-preview .about-text-link:hover{text-decoration:underline;text-underline-offset:4px}
.about-preview .about-work-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:24px}
.about-preview .about-work-image{aspect-ratio:16/10;overflow:hidden;background:var(--navy2)}
.about-preview .about-work-image img{transition:transform .45s}
.about-preview .about-work-card:hover img{transform:scale(1.035)}
.about-preview .about-work-body h3{display:flex;justify-content:space-between;gap:10px}
.about-preview .about-proof{border-top:1px solid var(--line);margin-top:48px;padding-top:30px}
.about-preview .about-proof-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:20px 0 35px}
.about-preview .about-proof-placeholder{padding:17px;border:1px solid var(--line);border-radius:8px;background:var(--deep2)}
.about-preview .about-proof-placeholder span,.about-preview .about-proof-placeholder small{display:block;font-size:13px}
.about-preview .about-proof-placeholder small,.about-preview .about-metrics small{color:var(--muted);margin-top:6px}
.about-preview .about-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px}
.about-preview .about-metrics>div{border-top:1px solid var(--teal);padding-top:15px}
.about-preview .about-metrics strong{display:block;font-family:var(--display);font-size:clamp(20px,2.6vw,34px);letter-spacing:-.04em}
.about-preview .about-metrics small{display:block;font-size:13px}
.about-preview .about-services{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:16px}
.about-preview .about-service{padding:clamp(18px,2.3vw,30px);display:flex;flex-direction:column;gap:12px;transition:border-color .2s}
.about-preview .about-service:hover{border-color:var(--teal)}
.about-preview .about-service .about-text-link{margin-top:auto}
.about-preview .about-testimonial blockquote{margin:0 auto;max-width:850px}
.about-preview #main .about-testimonial blockquote p{font-family:var(--display);font-size:clamp(22px,3.1vw,39px)!important;line-height:1.35;color:var(--ice);letter-spacing:-.03em}
.about-preview .about-testimonial cite{display:block;color:var(--muted);font-size:14px;font-style:normal;margin-top:18px}
.about-preview .about-cta{background:var(--teal);color:var(--deep);padding:clamp(45px,6vw,85px) 0}
.about-preview .about-cta .about-inner{display:flex;align-items:center;justify-content:space-between;gap:28px}
.about-preview #main .about-cta h2{margin:0 0 12px;color:var(--deep)}
.about-preview #main .about-cta p{color:var(--deep)}
.about-preview .about-dark{background:var(--deep);color:var(--ice);flex-shrink:0}
@media(max-width:900px){.about-preview .about-services,.about-preview .about-proof-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:650px){.about-preview .about-desktop-break{display:none}.about-preview .about-hero{padding-top:140px}.about-preview .about-founders,.about-preview .about-work-grid,.about-preview .about-values,.about-preview .about-services{grid-template-columns:1fr}.about-preview .about-founders{gap:20px}.about-preview .about-portrait{aspect-ratio:4/4.1}.about-preview .about-metrics{grid-template-columns:1fr}.about-preview .about-cta .about-inner{align-items:flex-start;flex-direction:column}.about-preview .about-section-heading{align-items:flex-start}.about-preview .about-actions{gap:10px}.about-preview .about-button{gap:12px}.about-preview .about-team-note{margin-top:18px!important}}
@media(prefers-reduced-motion:reduce){.about-preview *{scroll-behavior:auto!important}.about-preview .about-portrait-motion,.about-preview .about-portrait-front,.about-preview .about-work-image img{transition:none}.about-preview .about-portrait-motion img{display:none}.about-preview .about-work-card:hover img{transform:none}}
`;
