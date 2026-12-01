import { ActorShape, ShapeRegistry, Graph, ModelXmlSerializer, StencilShape, StencilShapeRegistry } from '@maxgraph/core';
import { Inflate } from 'fflate';
import { shadowMount, safeRaster } from './surface.js';
import basic from '../../vendor/drawio/basic.xml';
import flowchart from '../../vendor/drawio/flowchart.xml';
import bpmn from '../../vendor/drawio/bpmn.xml';

class Parallelogram extends ActorShape {
  redrawPath(canvas, x, y, width, height) {
    canvas.moveTo(width / 6, 0);
    canvas.lineTo(width, 0);
    canvas.lineTo(width * 5 / 6, height);
    canvas.lineTo(0, height);
    canvas.close();
  }
}
ShapeRegistry.add('parallelogram', Parallelogram);

const styles = new CSSStyleSheet();
styles.replaceSync(`
  .tools { display: flex; gap: 4px; padding: 4px 0; }
  button, select {
    color: var(--mcp-foreground);
    background: var(--mcp-control-background);
    border: 1px solid var(--mcp-control-border);
    border-radius: 4px;
    font: inherit;
    padding: 2px 8px;
  }
  :focus-visible { outline: 2px solid var(--vscode-focusBorder); outline-offset: 1px; }
  .paper { position: relative; overflow: auto; min-height: 4rem; background: #f8fafc; border-radius: 6px; }
`);

function xml(text) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('Document types and entities are unavailable in draw.io previews.');
  const document = new DOMParser().parseFromString(text, 'application/xml');
  if (document.querySelector('parsererror')) throw Error('Invalid draw.io XML.');
  return document.documentElement;
}

for (const source of [basic, flowchart, bpmn]) {
  const group = xml(source);
  const prefix = group.getAttribute('name').toLowerCase();
  for (const shape of group.children) {
    if (shape.localName !== 'shape') continue;
    // The bundled vector shapes never initiate file or network requests.
    for (const image of shape.querySelectorAll('image')) image.remove();
    const name = shape.getAttribute('name').toLowerCase().replaceAll(' ', '_');
    StencilShapeRegistry.add(`${prefix}.${name}`, new StencilShape(shape));
  }
}

function expanded(page) {
  if (page.firstElementChild) return page.firstElementChild;
  const compressed = Uint8Array.from(atob(page.textContent.trim()), (char) => char.charCodeAt(0));
  const chunks = [];
  let total = 0;
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const inflater = new Inflate((chunk, final) => {
    total += chunk.length;
    if (total > 4 * 1024 * 1024) throw Error('Compressed draw.io page exceeds 4 MiB after expansion.');
    chunks.push(decoder.decode(chunk, { stream: !final }));
  });
  for (let start = 0; start < compressed.length; start += 1024) inflater.push(compressed.subarray(start, start + 1024), start + 1024 >= compressed.length);
  return xml(decodeURIComponent(chunks.join('')));
}

const allowed = {
  mxGraphModel: [], root: [], mxCell: ['id', 'value', 'style', 'parent', 'source', 'target', 'vertex', 'edge', 'visible', 'collapsed', 'connectable'],
  mxGeometry: ['as', 'x', 'y', 'width', 'height', 'relative'], mxPoint: ['as', 'x', 'y'],
  Array: ['as'], mxRectangle: ['as', 'x', 'y', 'width', 'height'],
};

function safeModel(input) {
  if (input.localName !== 'mxGraphModel') throw Error('Expected a draw.io mxGraphModel.');
  const doc = document.implementation.createDocument(null, 'mxGraphModel');
  let count = 0;
  function append(parent, element, depth) {
    if (++count > 20_000 || depth > 40) throw Error('Draw.io page exceeds the XML element budget.');
    const name = element.localName;
    if (['object', 'UserObject'].includes(name)) {
      const cell = [...element.children].find((child) => child.localName === 'mxCell')?.cloneNode(true);
      if (!cell) return;
      for (const [from, to] of [['id', 'id'], ['label', 'value']]) if (element.hasAttribute(from)) cell.setAttribute(to, element.getAttribute(from));
      return append(parent, cell, depth + 1);
    }
    if (!Object.hasOwn(allowed, name)) return;
    const target = doc.createElement(name);
    for (const attribute of allowed[name]) {
      const value = element.getAttribute(attribute);
      if (value === null) continue;
      if (attribute === 'as' && !['geometry', 'sourcePoint', 'targetPoint', 'points', 'offset', 'alternateBounds'].includes(value)) continue;
      if (['x', 'y', 'width', 'height'].includes(attribute) && (!Number.isFinite(Number(value)) || Math.abs(Number(value)) > 100_000)) throw Error('Draw.io geometry is out of range.');
      if (attribute !== 'style') target.setAttribute(attribute, value);
      else {
        const styles = value.split(';').filter((item) => !item.startsWith('html=') && !item.startsWith('image=') && !/(?:url\(|javascript:|https?:)/i.test(item));
        const image = /(?:^|;)image=(data:image\/[a-z]+;base64,[a-z0-9+/=]+)/i.exec(value)?.[1];
        if (safeRaster(image)) styles.push(`image=${image}`);
        target.setAttribute('style', `${styles.join(';')};html=0`);
      }
    }
    parent.append(target);
    for (const child of element.children) append(target, child, depth + 1);
  }
  for (const child of input.children) append(doc.documentElement, child, 0);
  return doc.documentElement;
}

export function draw(node, source) {
  const file = xml(source);
  const pages = file.localName === 'mxfile' ? [...file.children].filter((page) => page.localName === 'diagram') : [file];
  if (!pages.length || pages.length > 64) throw Error('Expected 1 to 64 draw.io pages.');
  const initial = Number(node.dataset.mcpPage ?? 0);
  if (initial >= pages.length) throw Error(`Draw.io page ${initial} does not exist.`);
  const wrapper = document.createElement('div');
  const tools = document.createElement('div');
  tools.className = 'tools';
  const canvas = document.createElement('div');
  canvas.className = 'paper';
  wrapper.append(tools, canvas);
  shadowMount(node, wrapper).adoptedStyleSheets = [styles];
  let graph;
  function show(index) {
    graph?.destroy();
    graph = undefined;
    canvas.replaceChildren();
    const model = safeModel(pages[index].localName === 'diagram' ? expanded(pages[index]) : pages[index]);
    const rendered = new Graph(canvas, undefined, []);
    graph = rendered;
    rendered.setEnabled(false);
    rendered.setHtmlLabels(false);
    new ModelXmlSerializer(rendered.getDataModel()).import(model);
    const bounds = rendered.getGraphBounds();
    if (bounds.width > 20_000 || bounds.height > 20_000) throw Error('Draw.io canvas exceeds the geometry budget.');
    rendered.getView().setTranslate(12 - bounds.x, 12 - bounds.y);
    canvas.style.height = `${Math.max(64, Math.min(700, Math.ceil(bounds.height) + 30))}px`;
  }
  function button(name, text, handler) {
    const item = document.createElement('button');
    item.type = 'button';
    item.textContent = text;
    item.setAttribute('aria-label', name);
    item.addEventListener('click', handler);
    tools.append(item);
  }
  if (pages.length > 1) {
    const select = document.createElement('select');
    select.setAttribute('aria-label', 'Draw.io page');
    pages.forEach((page, i) => select.add(new Option(page.getAttribute('name') || `Page ${i + 1}`, String(i))));
    select.selectedIndex = initial;
    select.addEventListener('change', () => {
      try { show(select.selectedIndex); }
      catch (error) { graph?.destroy(); graph = undefined; canvas.textContent = error.message; }
    });
    tools.append(select);
  }
  button('Zoom out', '−', () => graph?.zoomOut());
  button('Zoom in', '+', () => graph?.zoomIn());
  button('Reset zoom', '1:1', () => graph?.zoomActual());
  try { show(initial); }
  catch (error) { graph?.destroy(); throw error; }
  return () => graph?.destroy();
}
