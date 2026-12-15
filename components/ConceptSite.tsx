"use client";
import { usePathname } from "next/navigation";
import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Globals, PageData } from "@/lib/types";
import {publishingBackendAvailable} from "@/lib/deployment";
import { apiEndpoint, defaultPages } from "@/lib/data";
import markup from "@/lib/concept-12/markup.json";
import { mountConcept } from "@/lib/concept-12/runtime";
import { bindConcept, keyForRoute } from "@/lib/concept-12/bridge";
import { conceptMetadata, conceptSchema, jsonLd, syncConceptMetadata } from "@/lib/concept-12/metadata";
import { patchConcept } from "@/lib/concept-12/patch";
import { replaceUpRightArrows, watchUpRightArrows } from "@/lib/concept-12/up-right-arrows";
import { safeHref } from "@/lib/safe";
import { compatiblePages, compatibleGlobals } from "@/lib/concept-12/compat";
import CustomSite from "./studio2/CustomSite";
import {applyTemplateExtensions} from "@/lib/studio2/template-extensions";
import {applyTemplateOverrides} from "@/lib/studio2/bindings";
import {mountNodeMotion} from "@/lib/studio2/motion";
import {nodeMotions} from "@/lib/studio2/render";
type LayoutProps = {
  page: PageData;
  g: Globals;
  catalog?: Record<string, PageData>;
  initialMarkup?: string;
  editor?: boolean;
  onSelect?: (id: string) => void;
  selectedId?: string;
  suppressSubmissions?: boolean;
};
/** Public site and Studio mount the same original Concept 12 DOM and runtime. */
function TemplateSiteLayout({
  page,
  g,
  catalog = defaultPages,
  initialMarkup,
  editor,
  onSelect,
  selectedId,
  suppressSubmissions=false,
}: LayoutProps) {
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null),
    select = useRef(onSelect),
    lastRoute = useRef(page.route);
  select.current = onSelect;
  const latest = useRef({page,g,catalog,editor,suppressSubmissions,reduced:false});
  const engine = useRef<ReturnType<typeof mountConcept> | null>(null);
  const authoredMotion = useRef<(() => void) | null>(null);
  const rendered = useRef<unknown>(null);
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const q = matchMedia("(prefers-reduced-motion:reduce)");
    const sync = () => setReduced(q.matches);
    sync();
    q.addEventListener("change", sync);
    return () => q.removeEventListener("change", sync);
  }, []);
  latest.current = {page,g,catalog,editor,suppressSubmissions,reduced};
  function optionsFor(context: typeof latest.current) {
    const {page,g,catalog,editor,reduced}=context;
    return {
      route: keyForRoute(page.route),
      initialBound: !editor,
      casePaths: Object.fromEntries(Object.values({...catalog,[page.slug]:page}).filter(p=>p.route.startsWith("/work/")).map(p=>[keyForRoute(p.route),p.route])),
      getMetadata: (key: string) => {
        const pages = { ...catalog, [page.slug]: page };
        const entry = Object.values(pages).find(p => keyForRoute(p.route) === key && p.route === location.pathname)
          || Object.values(pages).find(p => keyForRoute(p.route) === key);
        return entry ? {...conceptMetadata(entry), schema:conceptSchema(entry)} : undefined;
      },
      syncMetadata: editor ? undefined : syncConceptMetadata,
      editor: !!editor,
      suppressSubmissions: context.suppressSubmissions,
      staticMotion: !g.motion.enabled || reduced || !!editor,
      heroScale: Math.max(1, Math.min(3, g.motion.heroScale)),
      storyParallax: Math.max(0, Math.min(3, g.motion.storyParallax)),
      carouselSeconds: (() => {
        const work = (catalog.home || page).sections.find(
            (x) => x.type === "work",
          ),
          seed = defaultPages.home.sections.find((x) => x.type === "work");
        return work && work.speed !== seed?.speed
          ? work.speed
          : g.motion.carouselSeconds;
      })(),
      heroRadius:
        (catalog.home || page).sections.find((x) => x.type === "hero")?.design
          ?.radius ?? (g.theme.radius !== 20 ? g.theme.radius : undefined),
      stillScenes: (catalog.home || page).sections
        .filter((x) => x.design?.motionPreset === "still")
        .map((x) => x.type),
      filmCount:
        (catalog.home || page).sections.find((x) => x.type === "story")?.items
          .length || 3,
      serviceCount:
        (catalog.home || page).sections.find((x) => x.type === "services")
          ?.items.length ?? 4,
      serviceOverrides: (catalog.home || page).sections
        .find((x) => x.type === "services")
        ?.items.map((item, i) => {
          const seed = defaultPages.home.sections.find(
            (x) => x.type === "services",
          )?.items[i];
          return {
            title: item.title,
            description: item.description,
            href: item.href !== seed?.href ? safeHref(item.href) : undefined,
          };
        }),
      bind: (element: HTMLElement, key: string) =>
        bindConcept(element, key, {
          catalog: { ...catalog, [page.slug]: page },
          g,
          editor,
        }),
      configure: (data: Record<string, { preview: string }>) => {
        const home = catalog.home || page,
          s = home.sections.find((x) => x.type === "services");
        s?.items.forEach((item, i) => {
          const key = ["events", "creative", "digital", "production"][i];
          if (data[key])
            data[key].preview = item.description;
        });
      },
    };
  }
  useLayoutEffect(() => {
    const host = root.current;
    if (!host) return;
    const changingRoute = lastRoute.current !== page.route;
    const y = changingRoute || !editor ? 0 : scrollY;
    lastRoute.current = page.route;
    // React-driven route updates must also start at the top before replacing
    // the page content. Keep same-page Studio refresh scroll position intact.
    if (changingRoute || !editor) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    // React owns the host; the upstream engine exclusively owns its descendants.
    // Keep the server-rendered route as a recovery snapshot. A client-side
    // animation error must not replace a complete page with hidden views.
    const serverMarkup = initialMarkup || host.innerHTML;
    let dispose: ReturnType<typeof mountConcept> | null = null;
    let stopArrowWatch: (() => void) | null = null;
    try {
      const initialKey=keyForRoute(page.route)||"home";
      if(editor){
        host.innerHTML=markup;
      } else {
        // Parse the route catalogue in an inert template. Hidden scene images
        // must not compete with the server-rendered hero for network bandwidth.
        const template=document.createElement("template");
        template.innerHTML=markup;
        const activeView=initialKey.startsWith("case-")?"case-study":
          ["events","creative","digital","production"].includes(initialKey)?"service":initialKey;
        template.content.querySelectorAll<HTMLElement>(".view").forEach(view=>{
          const active=view.dataset.view===activeView;
          view.classList.toggle("is-current",active);
          view.toggleAttribute("hidden",!active);
          view.toggleAttribute("inert",!active);
          if(active)view.removeAttribute("aria-hidden");
          else {
            view.setAttribute("aria-hidden","true");
            view.querySelectorAll<HTMLImageElement>("img").forEach(image=>{
              if(image.getAttribute('fetchpriority')==='high')image.dataset.showsetHeroPriority='true';
              image.loading="lazy";
              image.setAttribute("fetchpriority","low");
            });
          }
        });
        // Bind the catalogue inside the inert template document before adopting
        // it. Otherwise placeholder images can start fetching before responsive
        // sources are assigned, competing with the already-rendered hero.
        const prepared=template.content.ownerDocument.createElement("div");
        prepared.append(template.content);
        const context={catalog:{...catalog,[page.slug]:page},g,editor};
        bindConcept(prepared,"home",context);
        if(initialKey!=="home")bindConcept(prepared,initialKey,context);
        // Binding can generate fresh images after the first priority pass.
        // Demote every inactive image again, including newly generated cards.
        prepared.querySelectorAll<HTMLImageElement>(".view:not(.is-current) img").forEach(image=>{
          if(image.getAttribute("fetchpriority")==="high")image.dataset.showsetHeroPriority="true";
          image.loading="lazy";image.setAttribute("fetchpriority","low");
        });
        // On a direct server-rendered entry, keep the live DOM and decoded
        // hero exactly where they are. Append only the inactive sibling views
        // needed by native transitions. This avoids resetting the LCP element.
        const liveMain=host.querySelector<HTMLElement>("#main");
        const liveView=liveMain?.querySelector<HTMLElement>(".view.is-current");
        const preparedMain=prepared.querySelector<HTMLElement>("#main");
        const views=preparedMain?Array.from(preparedMain.children).filter((node):node is HTMLElement=>node.classList.contains("view")):[];
        host.style.cssText=prepared.style.cssText;
        if(initialMarkup&&!changingRoute&&liveMain&&liveView?.dataset.view===activeView&&liveMain.querySelectorAll(".view").length===1&&views.some(view=>view.dataset.view===activeView)){
          let before=true;
          for(const view of views){
            if(view.dataset.view===activeView){before=false;continue;}
            if(before)liveView.before(view);else liveMain.append(view);
          }
        }else{
          host.replaceChildren(...Array.from(prepared.childNodes));
        }
      }
      if(editor){
        bindConcept(host,"home",{catalog:{...catalog,[page.slug]:page},g,editor});
        if(initialKey!=="home")bindConcept(host,initialKey,{catalog:{...catalog,[page.slug]:page},g,editor});
      }
      replaceUpRightArrows(host);
      stopArrowWatch = watchUpRightArrows(host);
      dispose = mountConcept(host, optionsFor(latest.current));
      // Public runtime must consume the same approved builder chapters and
      // native editorial replacements that Studio previews. Studio itself
      // owns these mutations inside its dedicated preview, so skip it here.
      if (!editor && page.builder?.mode === "template") {
        const extension = applyTemplateExtensions(host,page);
        applyTemplateOverrides(host,page);
        authoredMotion.current?.();
        authoredMotion.current = extension ? mountNodeMotion(host,
          nodeMotions(page),g.motion.enabled&&!reduced) : null;
      }
      document.documentElement.removeAttribute('data-showset-motion-boot');
    } catch (error) {
      console.error("SHOWSET interactive page failed; restoring static content", error);
      stopArrowWatch?.();
      stopArrowWatch = null;
      authoredMotion.current?.();
      authoredMotion.current=null;
      dispose?.();
      dispose=null;
      host.innerHTML = serverMarkup;
      document.documentElement.removeAttribute('data-showset-motion-boot');
      host.querySelector('[data-studio-motion="pending"]')?.removeAttribute('data-studio-motion');
      replaceUpRightArrows(host);
      host.dataset.caseMotion = "off";
      host.querySelector("#route-curtain")?.remove();
      // SSR already selects the active view. If the initial markup is not
      // available, select it explicitly so the page remains readable.
      if (!initialMarkup) {
        const key = keyForRoute(page.route) || "home";
        const name = key.startsWith("case-") ? "case-study"
          : ["events", "creative", "digital", "production"].includes(key) ? "service" : key;
        host.querySelectorAll<HTMLElement>(".view").forEach(view => {
          const active = view.dataset.view === name;
          view.classList.toggle("is-current", active);
          view.toggleAttribute("hidden", !active);
        });
      }
    }
    engine.current=dispose;
    rendered.current=latest.current;
    const choose = (event: MouseEvent) => {
      if (!latest.current.editor) return;
      const e = (event.target as Element).closest<HTMLElement>(
        "[data-section]",
      );
      if (e) {
        event.preventDefault();
        select.current?.(e.dataset.section!);
      }
    };
    host.addEventListener("click", choose, true);
    if (y > 0) scrollTo({ top: y, behavior: "instant" });
    return () => {
      host.removeEventListener("click", choose, true);
      stopArrowWatch?.();
      authoredMotion.current?.();
      authoredMotion.current=null;
      dispose?.();
      engine.current=null;
    };
  }, [page.route]);
  useLayoutEffect(() => {
    const host=root.current;
    if (!host || !engine.current || rendered.current===latest.current) return;
    const context=latest.current;
    patchConcept(host, host.dataset.conceptRoute || keyForRoute(page.route) || "home", {catalog:{...catalog,[page.slug]:page},g,editor});
    engine.current.refresh(optionsFor(context));
    authoredMotion.current?.();
    authoredMotion.current=null;
    if (!editor && page.builder?.mode === "template") {
      const extension=applyTemplateExtensions(host,page);
      applyTemplateOverrides(host,page);
      authoredMotion.current=extension ? mountNodeMotion(host,
        nodeMotions(page),g.motion.enabled&&!reduced) : null;
    }
    rendered.current=context;
  }, [page,g,catalog,editor,reduced,suppressSubmissions]);
  useEffect(() => {
    root.current
      ?.querySelectorAll("[data-section]")
      .forEach((e) =>
        e.classList.toggle(
          "selected",
          e.getAttribute("data-section") === selectedId,
        ),
      );
  }, [selectedId, page]);
  return (
    <div
      ref={root}
      className="concept-12-root"
      data-next-path={pathname}
      data-concept-route={keyForRoute(page.route) || "home"}
      data-static-motion={!g.motion.enabled || reduced || !!editor || undefined}
      data-circle-reveal-off={!g.motion.circleReveal || undefined}
      dangerouslySetInnerHTML={{ __html: initialMarkup || markup }}
    />
  );
}
export function SiteLayout(props:LayoutProps){return props.page.builder?.mode==="custom"?<CustomSite {...props} catalog={props.catalog||defaultPages} />:<TemplateSiteLayout {...props}/>;}
type Props = {
  initialPage: PageData;
  initialGlobals: Globals;
  initialMarkup?: string;
  editor?: boolean;
  onSelect?: (id: string) => void;
  selectedId?: string;
  suppressSubmissions?: boolean;
};
export default function SiteShell({
  initialPage,
  initialGlobals,
  initialMarkup,
  editor,
  onSelect,
  selectedId,
  suppressSubmissions,
}: Props) {
  const [catalog, setCatalog] = useState(defaultPages),
    [page, setPage] = useState(initialPage),
    [g, setGlobals] = useState(initialGlobals);
  useEffect(() => {
    setPage(initialPage);
    setGlobals(initialGlobals);
  }, [initialPage, initialGlobals]);
  useEffect(() => {
    if (editor) return;
    if (["localhost", "127.0.0.1"].includes(location.hostname)) {
      try {
        const storedPages = JSON.parse(
            localStorage.getItem("showset-preview-published-pages") || "null",
          ),
          storedGlobals = JSON.parse(
            localStorage.getItem("showset-preview-published-globals") || "null",
          );
        const pages = storedPages ? compatiblePages(storedPages) : null,
          globals = storedGlobals ? compatibleGlobals(storedGlobals) : null;
        if (pages?.[initialPage.slug]?.sections) {
          setCatalog({ ...defaultPages, ...pages });
          setPage(pages[initialPage.slug]);
        }
        if (globals?.theme) setGlobals(globals);
      } catch (e) {
        console.warn("Invalid local preview; defaults retained", e);
      }
      return;
    }
    if(!publishingBackendAvailable(location.hostname))return;
    const controller = new AbortController();
    fetch(
      `${apiEndpoint}?action=published&slug=${encodeURIComponent(initialPage.slug)}`,
      { signal: controller.signal, cache: "no-store" },
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j?.page?.sections) {
          // The shared story read-model derives missing fields from published
          // records themselves; never substitute demonstration seed copy.
          const incoming = {
            ...initialPage,
            ...j.page,
            caseExperience: j.page.caseExperience,
          } as PageData;
          setPage(incoming);
          setCatalog((x) => ({ ...x, [incoming.slug]: incoming }));
        }
        if (j?.globals?.theme) setGlobals(j.globals);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [editor, initialPage.slug]);
  return (
    <>
    {!editor && <script id="showset-page-schema" type="application/ld+json" dangerouslySetInnerHTML={{__html:jsonLd(conceptSchema(initialPage))}} />}
    <SiteLayout
      page={page}
      initialMarkup={initialMarkup}
      g={g}
      catalog={catalog}
      editor={editor}
      onSelect={onSelect}
      selectedId={selectedId}
      suppressSubmissions={suppressSubmissions}
    />
    </>
  );
}
