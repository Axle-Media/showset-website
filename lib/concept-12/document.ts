import "server-only";
import {composeCustom} from "../studio2/compose";
import {applyTemplateExtensions} from "../studio2/template-extensions";
import {applyTemplateOverrides} from "../studio2/bindings";
import { parseHTML } from "linkedom";
import { replaceUpRightArrows } from "./up-right-arrows";
import type { Globals, PageData } from "@/lib/types";
import { defaultPages } from "@/lib/data";
import markup from "./markup.json";
import services from "./data.json";
import cases from "./caseStudies.json";
import { bindConcept, routeKeys, keyForRoute } from "./bridge";
import { populateCategory, populateCaseStudy, selectCurrentView, normalizePublicLinks } from "./route-content";
/** Build-time only: the browser receives route-specific HTML, not a DOM parser. */
export function conceptDocument(page: PageData, g: Globals): string {
  const { document } = parseHTML("<!doctype html><html><body><div id=ssr-host></div></body></html>");
  const host = document.getElementById("ssr-host")!;
  if(page.builder?.mode==="custom"){composeCustom(host as unknown as HTMLElement,page,g,{...defaultPages,[page.slug]:page});return host.innerHTML;}
  host.innerHTML = markup;
  const key = keyForRoute(page.route);
  if (key in services) populateCategory(host, key, services);
  if (key in cases) populateCaseStudy(host, key, cases);
  const catalog = { ...defaultPages, [page.slug]: page };
  bindConcept(host as unknown as HTMLElement, "home", { catalog, g });
  if (key !== "home") bindConcept(host as unknown as HTMLElement, key, { catalog, g });
  selectCurrentView(host, key);
  if (key === "studio" && g.motion.enabled) host.querySelector("[data-studio-hero-track]")?.setAttribute("data-studio-motion","pending");
  // Initial HTML has one meaningful route and primary heading. The browser engine
  // mounts the full inactive scene catalogue only after hydration, for its transitions.
  host.querySelectorAll(".view:not(.is-current)").forEach(view => view.remove());
  // The hero is the critical image; near-viewport lazy photos must not
  // compete with its request on a constrained connection.
  host.querySelectorAll('main img[loading="lazy"]').forEach(image=>image.setAttribute('fetchpriority','low'));
  const paths = Object.fromEntries(Object.entries(routeKeys).filter(([path]) => path !== "/services/").map(([path,key]) => [key,path]));
  host.querySelectorAll('a[href^="#"]').forEach(anchor => {
    const key = anchor.getAttribute("href")!.slice(1);
    if (paths[key]) anchor.setAttribute("href", paths[key]);
  });
  normalizePublicLinks(host, paths);
  // Include approved Studio chapters and reversible editorial replacements in
  // static HTML. An owner-approved release must render identically before
  // JavaScript hydration and in the live site, not only inside Studio preview.
  if(page.builder?.mode === "template"){
    applyTemplateExtensions(host as unknown as HTMLElement,page);
    applyTemplateOverrides(host as unknown as HTMLElement,page);
  }
  // No-JS visitors get the same second-scene content without inert scroll controls.
  const second=host.querySelector("#hero-second");
  if(second){
    const copy=second.cloneNode(true) as unknown as HTMLElement;
    copy.id="hero-second-nojs";copy.className="hero-nojs-scene";
    copy.removeAttribute("inert");copy.removeAttribute("aria-hidden");
    const fallback=document.createElement("noscript");fallback.innerHTML=copy.outerHTML;
    second.after(fallback);
  }
  // Produce real SVG icons in server-rendered HTML, including without JavaScript.
  replaceUpRightArrows(host as unknown as HTMLElement);
  return host.innerHTML;
}
