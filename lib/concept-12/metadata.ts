import type { PageData } from "@/lib/types";
export const siteOrigin = "https://showset.co.za";
export const organisation = siteOrigin + "/#organisation";
export const serviceCatalog = siteOrigin + "/#services";
export const siteDescription = "Showset is a Cape Town-based events and creative agency offering event management, branding, digital marketing and production across South Africa and internationally.";
// Our service reach is distinct from our physical base. Do not imply overseas offices.
export const serviceAreas = [{"@type":"City",name:"Cape Town"},{"@type":"Country",name:"South Africa"},"Worldwide"];
export function canonicalURL(route: string) {
  return siteOrigin + (route === "/services/" ? "/" : route);
}
const safeImage = (value?: string) => value?.startsWith("/") && !value.startsWith("//") ? siteOrigin + value : siteOrigin + "/media/showset/01-home-hero.webp";
export function pageMetadata(title: string, description: string, route: string, image?: string) {
  const url = canonicalURL(route);
  const photo = safeImage(image);
  return {
    title, description, alternates: { canonical: url },
    openGraph: { type: "website" as const, title, description, url, siteName: "Showset", locale: "en_ZA", images: [{url: photo, alt: title}] },
    twitter: { card: "summary_large_image" as const, title, description, images: [photo] },
  };
}
export function conceptMetadata(page: PageData) {
  const label = page.seo.title || page.title;
  return pageMetadata(label.includes("Showset") ? label : label + " | Showset",
    page.seo.description || page.sections[0]?.body || siteDescription, page.route,
    page.caseExperience?.openingImage || page.sections[0]?.image);
}
const services: Record<string, string> = {
  "/events-experiences/": "Events & Experiences",
  "/creative-design/": "Creative & Design",
  "/digital-marketing/": "Digital & Marketing",
  "/content-production/": "Content & Production",
};
export function conceptSchema(page: PageData) {
  const url = canonicalURL(page.route);
  const meta = conceptMetadata(page);
  const graph: Record<string, unknown>[] = [
    {"@type":page.route==="/contact/"?"ContactPage":page.route==="/our-studio/"?"AboutPage":page.route==="/our-work/"?"CollectionPage":"WebPage", "@id":url+"#webpage", url, name:meta.title, description:meta.description, primaryImageOfPage:{"@type":"ImageObject",url:meta.openGraph.images[0].url}, isPartOf:{"@id":siteOrigin+"/#website"}, inLanguage:"en-GB", about:{"@id":organisation}}
  ];
  const primaryEntity = services[page.route] ? url+"#service" :
    page.route.startsWith("/work/") ? url+"#project" :
    url === siteOrigin + "/" || page.route === "/our-studio/" ? organisation : undefined;
  if (primaryEntity) graph[0].mainEntity = {"@id":primaryEntity};
  if (page.route === "/contact/") graph[0].mainEntity = {"@id":organisation};
  if (page.route === "/our-work/") {
    const work=page.sections.find(s=>s.type==="work");
    const projects=(work?.items||[]).filter(item=>item.href?.startsWith("/work/"));
    if(projects.length){
      graph[0].mainEntity={"@id":url+"#portfolio"};
      graph.push({"@type":"ItemList","@id":url+"#portfolio",name:"Showset portfolio",itemListElement:projects.map((item,index)=>({"@type":"ListItem",position:index+1,item:{"@type":"CreativeWork","@id":canonicalURL(item.href!)+"#project",name:item.title,url:canonicalURL(item.href!)}}))});
    }
  }
  if (url !== siteOrigin + "/") {
    const items = [{"@type":"ListItem",position:1,name:"Home",item:siteOrigin+"/"}];
    if(page.route.startsWith("/work/")) items.push({"@type":"ListItem",position:2,name:"Our Work",item:siteOrigin+"/our-work/"});
    items.push({"@type":"ListItem",position:items.length+1,name:page.title,item:url});
    graph.push({"@type":"BreadcrumbList","@id":url+"#breadcrumbs",itemListElement:items});
  }
  if(url===siteOrigin+"/") graph.push({"@type":"OfferCatalog","@id":serviceCatalog,name:"Showset services",itemListElement:Object.entries(services).map(([route,name],index)=>({"@type":"Offer",position:index+1,itemOffered:{"@type":"Service","@id":siteOrigin+route+"#service",name,url:siteOrigin+route,areaServed:serviceAreas,provider:{"@id":organisation}}}))});
  if(services[page.route]) graph.push({"@type":"Service","@id":url+"#service",name:services[page.route],serviceType:services[page.route],description:meta.description,url,provider:{"@id":organisation},mainEntityOfPage:{"@id":url+"#webpage"},areaServed:serviceAreas});
  if(page.route.startsWith("/work/")) graph.push({"@type":"CreativeWork","@id":url+"#project",name:page.title,description:meta.description,url,image:meta.openGraph.images[0].url,creator:{"@id":organisation},...(page.caseExperience?.demo?{genre:"Creative concept study"}:{}),mainEntityOfPage:{"@id":url+"#webpage"}});
  return {"@context":"https://schema.org","@graph":graph};
}
export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
export function syncConceptMetadata(meta: ReturnType<typeof conceptMetadata> & {schema?: ReturnType<typeof conceptSchema>}) {
  const set = (attribute: string, key: string, value: string) => {
    const node = document.head.querySelector<HTMLMetaElement>('meta['+attribute+'="'+key+'"]') || document.createElement("meta");
    node.setAttribute(attribute,key); node.content=value;
    if(!node.isConnected) document.head.append(node);
  };
  const canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]') || document.createElement("link");
  canonical.rel="canonical"; canonical.href=meta.alternates.canonical;
  if(!canonical.isConnected) document.head.append(canonical);
  for(const [key,value] of Object.entries({title:meta.title,description:meta.description,url:meta.openGraph.url,image:meta.openGraph.images[0].url,"image:alt":meta.title})) set("property","og:"+key,value);
  for(const [key,value] of Object.entries({card:meta.twitter.card,title:meta.title,description:meta.description,image:meta.twitter.images[0]})) set("name","twitter:"+key,value);
  const schema=document.getElementById("showset-page-schema");
  if(schema && meta.schema) schema.textContent=jsonLd(meta.schema);
}
