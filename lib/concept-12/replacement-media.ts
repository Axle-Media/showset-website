import replacements from "./image-replacements.json";
import generated from "./generated-responsive-media.json";

type Derivative = {src:string;width:number};
type GeneratedPhoto = {width:number;height:number;variants:Derivative[]};
const supplements = generated as Record<string,GeneratedPhoto>;
const bySource = new Map(replacements.map(photo => [photo.src, photo]));
const cardPlacements: Record<string, number[]> = {
  home: [5, 6, 7], work: [32, 33, 34],
  "case-events": [46, 47], "case-identity": [56, 57], "case-production": [66, 67],
};
function assign(image: Element, attribute: string, value: string) {
  if(image.getAttribute(attribute)!==value) image.setAttribute(attribute,value);
}
function unwrap(image: HTMLImageElement) {
  const picture=image.parentElement;
  if(picture?.hasAttribute('data-showset-picture')) picture.replaceWith(image);
}
function sizesFor(image: HTMLImageElement) {
  if(image.closest('.service-hero--creative .service-hero-art'))
    return '(max-width: 800px) 100vw, (max-width: 1700px) 40vw, 43vw';
  if(image.closest('[data-case-slide],.work-portfolio-card,.case-related-card'))
    return '(max-width: 600px) 78vw, (max-width: 1000px) 48vw, 33vw';
  if(image.closest('.case-gallery-item')) return '(max-width: 667px) 260px, (min-width: 1385px) 540px, 39vw';
  return '100vw';
}
/** Enhance authorised local media in SSR and navigation without rebuilding identical
 * picture wrappers or overwriting alternative text on uncurated photographs. */
export function applyReplacementMedia(host: HTMLElement, route: string) {
  host.querySelectorAll<HTMLImageElement>('img').forEach(image => {
    if (image.closest('.case-lightbox')) return;
    const src=image.getAttribute('src') || '';
    let photo=bySource.get(src);
    if (!photo) {
      const extra=supplements[src];
      unwrap(image);
      if(extra) {
        assign(image,'srcset',extra.variants.map(v=>v.src+' '+v.width+'w').join(', '));
        assign(image,'sizes',sizesFor(image));
        assign(image,'width',String(extra.width));
        assign(image,'height',String(extra.height));
        assign(image,'data-image-placement','supplement');
      } else if(image.hasAttribute('data-image-placement')) {
        for(const attribute of ['srcset','sizes','width','height','data-image-placement'])
          image.removeAttribute(attribute);
      }
      return;
    }
    const card=image.closest('[data-case-slide],.work-portfolio-card,.case-related-card');
    if(card) {
      const crop=replacements.find(candidate=>cardPlacements[route]?.includes(candidate.placement)&&candidate.source===photo!.source);
      if(crop)photo=crop;
    }
    // Set the responsive candidate list before changing src to avoid duplicate
    // fallback requests. Keep the original art-directed mobile crop intact.
    const creativeMobile=photo.placement===15?supplements[photo.src]:undefined;
    assign(image,'srcset',photo.variants.map(v=>v.src+' '+v.width+'w').join(', '));
    assign(image,'sizes',sizesFor(image));
    assign(image,'src',photo.src);
    assign(image,'width',String(photo.width));
    assign(image,'height',String(photo.height));
    if(!image.closest('.case-gallery-item,.case-chapter-photo,.case-story-image'))
      assign(image,'alt',photo.alt);
    assign(image,'data-image-placement',String(photo.placement));
    if(photo.mobile||creativeMobile) {
      let picture=image.parentElement;
      if(picture?.tagName!=='PICTURE') {
        picture=host.ownerDocument.createElement('picture');
        picture.style.display='contents';
        picture.setAttribute('data-showset-picture','');
        image.replaceWith(picture);
        picture.appendChild(image);
      }
      let source=picture.querySelector('source');
      if(!source) {
        source=host.ownerDocument.createElement('source');
        picture.insertBefore(source,image);
      }
      assign(source,'media','(max-width: 767px)');
      const mobile:GeneratedPhoto|undefined=creativeMobile||(photo.mobile?supplements[photo.mobile]:undefined);
      assign(source,'srcset',mobile?mobile.variants.map(v=>v.src+' '+v.width+'w').join(', '):(photo.mobile||photo.src));
      if(mobile)assign(source,'sizes',creativeMobile?'calc(100vw - 44px)':'100vw');else source.removeAttribute('sizes');
      assign(source,'type','image/webp');
    } else unwrap(image);
  });
}
