import { shadowMount } from './surface.js';

const style = new CSSStyleSheet();
style.replaceSync('@media (prefers-reduced-motion: reduce) { svg * { animation: none !important; transition: none !important; } }');

export function draw(node, payload) {
  const bytes = Uint8Array.from(atob(payload), (char) => char.charCodeAt(0));
  const svg = new DOMParser().parseFromString(new TextDecoder().decode(bytes), 'image/svg+xml').documentElement;
  if (svg.localName !== 'svg') throw Error('Invalid compiled SVG.');
  const width = Number(svg.getAttribute('viewBox')?.trim().split(/[ ,]+/)[2]);
  if (width > 0 && width <= 20_000) svg.style.minWidth = `${width}px`;
  svg.style.display = 'block';
  svg.setAttribute('role', 'img');
  const alt = node.querySelector('img')?.getAttribute('alt');
  if (alt) svg.setAttribute('aria-label', alt);
  if (alt === '') svg.setAttribute('aria-hidden', 'true');
  shadowMount(node, document.adoptNode(svg)).adoptedStyleSheets = [style];
}
