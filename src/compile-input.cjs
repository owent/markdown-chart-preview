const path = require('node:path').posix;
const { MAX_SOURCE } = require('./files.cjs');

function budget(source) {
  let bytes = Buffer.byteLength(source);
  let files = 0;
  return {
    file(depth) {
      if (++files > 32 || depth > 8) throw Error('Diagram dependencies exceed 32 files or 8 nested levels.');
    },
    add(size) {
      bytes += size;
      if (bytes > 8 * MAX_SOURCE) throw Error('Expanded diagram sources exceed 8 MiB.');
    },
  };
}

const d2Import = /(?:^\s*|:\s*|[;{]\s*)(?:\.\.\.)?@(?:(?:"([^"\n]+)")|([a-zA-Z0-9_./-]+))/g;
const d2Icon = /(^\s*|[;{]\s*)(icon\s*:\s*)(?:"([^"\n]+)"|'([^'\n]+)'|([^\s;}#]+))/g;

async function prepareD2(entry, source, read) {
  const limits = budget(source);
  const fs = Object.create(null);
  const visiting = new Set();
  async function visit(file, text, depth) {
    if (visiting.has(file.name)) throw Error(`Circular D2 import: ${file.name}.`);
    if (Object.hasOwn(fs, file.name)) return;
    visiting.add(file.name);
    const lines = text.replace(/\r\n?/g, '\n').split('\n');
    let blockString = false;
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (line.trimStart().startsWith('#')) continue;
      if (blockString) {
        if (/^\s*\|/.test(line)) blockString = false;
        continue;
      }
      if (/:\s*\|/.test(line) && !/\|.*\|/.test(line)) { blockString = true; continue; }
      for (const match of line.matchAll(d2Import)) {
        let name = match[1] ?? match[2];
        if (!match[1]) {
          const extension = name.indexOf('.d2');
          if (extension >= 0) name = name.slice(0, extension + 3);
          else name = name.split('/').map((segment, i, parts) => i === parts.length - 1 ? segment.split('.')[0] : segment).join('/');
        }
        if (!name.endsWith('.d2')) name += '.d2';
        const target = read.resolve(file, name);
        if (visiting.has(target.name)) throw Error(`Circular D2 import: ${target.name}.`);
        if (Object.hasOwn(fs, target.name)) continue;
        limits.file(depth + 1);
        const dependency = await read.text(target);
        limits.add(Buffer.byteLength(dependency));
        await visit(target, dependency, depth + 1);
      }
      let rewritten = line;
      for (const match of [...line.matchAll(d2Icon)].reverse()) {
        const name = match[3] ?? match[4] ?? match[5];
        if (/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(name)) continue;
        const target = read.resolve(file, name);
        limits.file(depth + 1);
        const icon = await read.image(target);
        limits.add(icon.value.length);
        rewritten = `${rewritten.slice(0, match.index)}${match[1]}${match[2]}"${icon.value}"${rewritten.slice(match.index + match[0].length)}`;
      }
      lines[index] = rewritten;
    }
    visiting.delete(file.name);
    fs[file.name] = lines.join('\n');
  }
  await visit(entry, source, 0);
  return { kind: 'd2', fs, inputPath: entry.name };
}

const include = /^\s*!(include(?:_once|_many)?)(?:\s+(?:"([^"\n]+)"|([^\s]+)))?\s*(?:'.*)?$/i;

async function preparePlantUml(entry, source, read, defaultTheme = 'plain') {
  const limits = budget(source);
  const lines = [];
  const origins = [];
  const active = new Set();
  const included = new Set();
  let start = -1;
  let end = -1;
  let theme = false;
  function add(line, file, index) {
    lines.push(line);
    origins.push(`${file.name}:${index + 1}`);
  }
  async function expand(file, text, depth) {
    active.add(file.name);
    const content = text.replace(/\r\n?/g, '\n').split('\n');
    let comment = false;
    let controlDepth = 0;
    for (let index = 0; index < content.length; index++) {
      const line = content[index];
      if (line.trimStart().startsWith("/'")) comment = true;
      if (comment || line.trimStart().startsWith("'")) {
        if (line.includes("'/")) comment = false;
        add(line, file, index);
        continue;
      }
      if (/^\s*!theme\b/i.test(line)) {
        if (!/^\s*!theme\s+[a-z0-9_-]+\s*$/i.test(line)) throw Error(`${file.name}:${index + 1}: use the name of a bundled PlantUML theme.`);
        theme = true;
      }
      if (/^\s*!(?:if(?:def|ndef)?|foreach|while|(?:unquoted\s+)?procedure|function|definelong)\b/i.test(line)) controlDepth++;
      if (/^\s*!end(?:if|for|foreach|while|procedure|function|definelong)\b/i.test(line)) controlDepth = Math.max(0, controlDepth - 1);
      if (/^\s*!(?:include\w*|import)\b/i.test(line)) {
        if (controlDepth) throw Error(`${file.name}:${index + 1}: local includes inside PlantUML preprocessor control flow are unavailable.`);
        const args = include.exec(line);
        const reference = args?.[2] ?? args?.[3];
        if (!reference || /[!<>$%]/.test(reference)) throw Error(`${file.name}:${index + 1}: expected a static workspace-relative PlantUML include.`);
        let target;
        try { target = read.resolve(file, reference); }
        catch (error) { throw Error(`${file.name}:${index + 1}: ${error.message}`); }
        if (active.has(target.name)) throw Error(`${file.name}:${index + 1}: circular PlantUML include (${target.name}).`);
        const directive = args[1].toLowerCase();
        if (directive === 'include_once' && included.has(target.name)) continue;
        if (directive === 'include' && included.has(target.name)) throw Error(`${file.name}:${index + 1}: file already included (${target.name}).`);
        limits.file(depth + 1);
        let body;
        try { body = await read.text(target); }
        catch (error) { throw Error(`${file.name}:${index + 1}: ${reference}: ${error.message}`); }
        limits.add(Buffer.byteLength(body));
        included.add(target.name);
        await expand(target, body, depth + 1);
        continue;
      }
      if (/^\s*@(?:start|end)/i.test(line)) {
        if (depth || !/^\s*@(?:start|end)uml\b/i.test(line)) throw Error('Expected a single root @startuml and @enduml pair.');
        if (/^\s*@startuml\b/i.test(line) && start < 0 && end < 0) start = lines.length;
        else if (/^\s*@enduml\b/i.test(line) && start >= 0 && end < 0) end = lines.length;
        else throw Error('Expected a single root @startuml and @enduml pair.');
      }
      add(line, file, index);
    }
    active.delete(file.name);
  }
  await expand(entry, source, 0);
  if (start < 0 || end < 0) throw Error('Expected a single @startuml and @enduml pair.');
  if (!theme) {
    lines.splice(start + 1, 0, `!theme ${defaultTheme}`);
    origins.splice(start + 1, 0, origins[start]);
  }
  return { kind: 'plantuml', source: lines.join('\n'), origins };
}

function virtualName(root, uri) { return root && uri ? path.relative(root.path, uri.path) : 'index.d2'; }

module.exports = { prepareD2, preparePlantUml, virtualName };
