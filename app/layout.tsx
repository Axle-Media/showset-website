import type { Metadata, Viewport } from "next";
import { siteOrigin, siteDescription, jsonLd, organisation, serviceCatalog } from "@/lib/concept-12/metadata";
import globals from "@/content/globals.json";
import ShowsetAnalytics from "@/components/ShowsetAnalytics";
import "./fonts.css";
import "./concept-12.css";
import "./concept-12-refinements.css";
import "./case-study.css";
import "./concept-12-editor.css";
import "./concept-12-accessibility.css";
import "./site-typography.css";
import "./editorial-columns.css";
import "./service-experience.css";
import "./headline-entrance-policy.css";
import "./editorial-experiences.css";
import "./agency-pages.css";
import "./studio-scroll-story.css";
import "./closing-cta.css";
import "./work-gallery.css";
import "./contact-compact.css";
import "./site-consistency.css";
import "./homepage-motion-parity.css";
import "./responsive-mobile-tablet.css";
import "./legal-pages.css";
import "./button-interactions.css";
import "./navigation-menu.css";
import "./mobile-alignment-qc.css";
import "./directors-feedback.css";
export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin),
  icons: { icon: [{ url: "/favicon.ico", type: "image/x-icon" }, { url: "/brand/approved-icon.png", type: "image/png" }] },
  title: "Showset | Events & Creative Agency",
  description:
    "Events, creative design, digital experiences and production in one connected agency. We think, design, plan and make ideas happen.",
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
};
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0D2F49",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="text/plain" title="Showset AI-readable site overview" href="/llms.txt" />
        <script dangerouslySetInnerHTML={{__html:`try{history.scrollRestoration="manual";if(!matchMedia("(prefers-reduced-motion: reduce)").matches){document.documentElement.setAttribute("data-showset-motion-boot","");setTimeout(()=>document.documentElement.removeAttribute("data-showset-motion-boot"),5000)}}catch{}`}} />
        <link
          rel="preload"
          href="/fonts/showset-0.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          href="/fonts/showset-4.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>

      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd({"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":organisation,name:"Showset",url:siteOrigin,description:siteDescription,logo:siteOrigin+"/brand/approved-wordmark.png",email:globals.footer.contact.email,telephone:globals.footer.contact.phone,address:{"@type":"PostalAddress",addressLocality:"Cape Town",addressRegion:"Western Cape",addressCountry:"ZA"},areaServed:[{"@type":"City",name:"Cape Town"},{"@type":"Country",name:"South Africa"}],contactPoint:{"@type":"ContactPoint",contactType:"customer enquiries",email:globals.footer.contact.email,telephone:globals.footer.contact.phone,availableLanguage:"English"},sameAs:Object.values(globals.footer.socials),hasOfferCatalog:{"@id":serviceCatalog}},{"@type":"WebSite","@id":siteOrigin+"/#website",name:"Showset",url:siteOrigin,publisher:{"@id":organisation},inLanguage:"en-GB"}]})}} />
        <noscript><style>{`.soft-rise{opacity:1!important;transform:none!important}.wipe-line>span{clip-path:none!important;opacity:1!important;animation:none!important}.wipe-line:after{display:none!important}.hero-foreground{opacity:1!important;translate:none}.hero-second{display:none!important}.hero-nojs-scene{position:relative;padding:60px var(--gutter)}.film-track,.film-stage{height:auto;min-height:0}.film-stage{position:relative;padding:100px 0}.film-story-inner{position:relative;inset:auto;padding:0 var(--gutter)}.film-steps{min-height:0}.film-step{position:relative;inset:auto;opacity:1;transform:none;margin-bottom:50px}.dot-core{clip-path:circle(150vmax at 50% 50%)!important}.dot-words{opacity:1!important;transform:none!important}.case-rail{transform:none!important}`}</style></noscript>
        {children}
        <ShowsetAnalytics />
      </body>
    </html>
  );
}
