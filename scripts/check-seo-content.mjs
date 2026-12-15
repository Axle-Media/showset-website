import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { normalizePublicLinks } from '../lib/concept-12/route-content.js';

const pages = JSON.parse(readFileSync(new URL('../content/pages.json', import.meta.url), 'utf8'));
const routes = new Set();
const titles = new Set();
const descriptions = new Set();

for (const [key, page] of Object.entries(pages)) {
  assert.equal(page.slug, key, `Page slug mismatch: ${key}`);
  assert.equal(typeof page.route, 'string', `Missing route: ${key}`);
  assert(!routes.has(page.route), `Duplicate route: ${page.route}`);
  routes.add(page.route);
  const title = page.seo?.title?.trim() || '';
  const description = page.seo?.description?.trim() || '';
  assert(title.length >= 4, `Missing SEO title: ${key}`);
  const finalTitle = title.includes('Showset') ? title : `${title} | Showset`;
  assert(!titles.has(finalTitle), `Duplicate SEO title: ${key}`);
  titles.add(finalTitle);
  if (key === 'home') {
    assert(finalTitle.length >= 50 && finalTitle.length <= 60, 'Homepage title must be concise and descriptive');
    assert(/South Africa/i.test(finalTitle) && /events/i.test(finalTitle) && /creative agency/i.test(finalTitle), 'Homepage title must describe agency and national reach');
  }
  assert(description.length >= 120 && description.length <= 160,
    `SEO description must fit the editorial snippet budget (120–160 characters): ${key} (${description.length})`);
  assert(!descriptions.has(description), `Duplicate SEO description: ${key}`);
  descriptions.add(description);
  if(key === "home") assert(description.length <= 145, "Homepage description must retain a conservative display-length budget");
  if (['home','events-experiences','creative-design','digital-marketing','content-production','our-studio','our-work','contact'].includes(key)) assert(/South Africa/i.test(description)&&/internationally/i.test(description), `Missing national and international reach: ${key}`);
  assert(!description.includes('—'), `Unapproved em dash in SEO description: ${key}`);
}
console.log(`Validated SEO metadata and unique routes for ${Object.keys(pages).length} Showset pages.`);

const { document } = parseHTML('<a href="/contact">Contact</a><a href="/privacy-policy#cookies">Privacy</a><a href="/contact?source=site#contact-form">Form</a><a href="/contact/">Canonical</a><a href="/api/contact">API</a><a href="/media/photo.webp">Media</a><a href="https://example.com/contact">External</a><a href="#contact">Fragment</a>');
normalizePublicLinks(document, {contact:'/contact/'});
assert.deepEqual(Array.from(document.querySelectorAll('a'), a => a.getAttribute('href')), [
  '/contact/', '/privacy-policy/#cookies', '/contact/?source=site#contact-form', '/contact/',
  '/api/contact', '/media/photo.webp', 'https://example.com/contact', '#contact',
], 'Canonical link normalisation must preserve fragments, queries and non-page URLs');
console.log('Canonical internal-link regression checks passed.');

// Curated alternative text describes image content without production-prompt details.
const media=JSON.parse(readFileSync(new URL('../lib/concept-12/image-replacements.json', import.meta.url),'utf8'));
for(const photo of media)assert(typeof photo.alt==='string'&&photo.alt.length<=125,`Review overly verbose curated image alt: ${photo.src}`);
console.log('Curated image descriptions validated.');
