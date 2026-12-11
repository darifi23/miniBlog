import { useEffect } from 'react';

const SITE = 'MiniBlog';
const setMeta = (selector, attr, value) => {
  let el = document.head.querySelector(selector);
  if (!el) { el = document.createElement('meta'); document.head.appendChild(el); }
  const [, key] = selector.match(/\[(?:name|property)="([^"]+)"\]/) || [];
  if (key) el.setAttribute(selector.includes('property=') ? 'property' : 'name', key);
  el.setAttribute(attr, value);
};

// Client-side SEO for the SPA: title, description, canonical, Open Graph,
// Twitter cards and optional JSON-LD. Crawlers that do not run JS still get
// the static defaults in index.html; full SSR/prerender is a documented
// future step in docs/FINAL_AUDIT_REPORT.md.
export function useSeo({ title, description, path, image, type = 'website', jsonLd } = {}) {
  const jsonLdText = jsonLd ? JSON.stringify(jsonLd) : null;
  useEffect(() => {
    const fullTitle = title ? `${title} · ${SITE}` : `${SITE} — Thoughtful stories, slowly brewed`;
    const desc = description || 'MiniBlog is a curated space for thoughtful storytelling and meaningful connection.';
    const url = `${window.location.origin}${path || window.location.pathname}`;
    document.title = fullTitle;
    setMeta('meta[name="description"]', 'content', desc);
    setMeta('meta[property="og:title"]', 'content', fullTitle);
    setMeta('meta[property="og:description"]', 'content', desc);
    setMeta('meta[property="og:type"]', 'content', type);
    setMeta('meta[property="og:url"]', 'content', url);
    setMeta('meta[name="twitter:card"]', 'content', image ? 'summary_large_image' : 'summary');
    setMeta('meta[name="twitter:title"]', 'content', fullTitle);
    setMeta('meta[name="twitter:description"]', 'content', desc);
    if (image) {
      setMeta('meta[property="og:image"]', 'content', image);
      setMeta('meta[name="twitter:image"]', 'content', image);
    }
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
    canonical.href = url;
    let script = document.head.querySelector('script[data-seo-jsonld]');
    if (jsonLdText) {
      if (!script) { script = document.createElement('script'); script.type = 'application/ld+json'; script.dataset.seoJsonld = 'true'; document.head.appendChild(script); }
      script.textContent = jsonLdText;
    } else if (script) script.remove();
  }, [title, description, path, image, type, jsonLdText]);
}
