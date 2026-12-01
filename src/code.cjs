const languages = new Map(Object.entries({
  bash: 'bash sh', c: 'c h', clojure: 'clj cljc edn', cpp: 'cc cpp cxx hh hpp hxx ino', dockerfile: 'containerfile dockerfile',
  dos: 'bat cmd', elixir: 'ex exs', erlang: 'erl hrl', fsharp: 'fs fsi', graphql: 'gql graphql', groovy: 'gradle groovy',
  hcl: 'hcl tf tfvars', ini: 'cfg conf editorconfig env ini toml', javascript: 'cjs js jsx mjs', json: 'ipynb json jsonc',
  julia: 'jl', kotlin: 'kt kts', lisp: 'lisp lsp', makefile: 'makefile mk', markdown: 'markdown md', objectivec: 'm mm',
  perl: 'pl pm', plaintext: 'csv log text txt', powershell: 'ps1 psd1 psm1', properties: 'props properties', protobuf: 'proto',
  python: 'py pyi pyw', ruby: 'rb', rust: 'rs', latex: 'latex tex', typescript: 'cts mts ts tsx', vbnet: 'vb',
  x86asm: 'asm', xml: 'atom htm html plist rss svg xaml xhtml xml', yaml: 'yaml yml', delphi: 'pas',
  cmake: 'cmake', css: 'css', dart: 'dart', diff: 'diff patch', go: 'go', haskell: 'hs', http: 'http', java: 'java',
  less: 'less', lua: 'lua', nim: 'nim', nginx: 'nginx', php: 'php', r: 'r', sass: 'sass', scala: 'scala', scss: 'scss',
  sql: 'sql', swift: 'swift', vim: 'vim', zig: 'zig',
}).flatMap(([language, extensions]) => extensions.split(' ').map((extension) => [extension, language])));

function selectLines(source, { from, to }) {
  const text = source.replace(/\r\n?/g, '\n');
  if (from === undefined && to === undefined) return text;
  const lines = text.split('\n');
  if (lines.at(-1) === '') lines.pop();
  const first = from ?? 1;
  const last = to ?? lines.length;
  if (first > lines.length || last > lines.length) throw Error(`Requested line range exceeds ${lines.length} available lines.`);
  return lines.slice(first - 1, last).join('\n');
}

function renderCode({ source, ref, attrs, highlight, escape }) {
  const name = ref.split('/').at(-1).toLowerCase();
  const extension = name.slice(name.lastIndexOf('.') + 1);
  const language = attrs.lang?.toLowerCase() || languages.get(extension);
  const safeLanguage = /^[a-z0-9_.+#-]{1,64}$/.test(language ?? '') ? language : undefined;
  const code = selectLines(source, attrs);
  let html;
  if (safeLanguage && safeLanguage !== 'nohighlight') {
    try { html = highlight?.(code, safeLanguage, ''); }
    catch { /* Show escaped source when the highlighter cannot handle the language. */ }
  }
  // Markdown plugins can return a full HTML block for a language they own.
  if (!html || /^\s*<pre\b/i.test(html)) html = escape(code);
  return `<pre><code${safeLanguage ? ` class="language-${safeLanguage}"` : ''}>${html}</code></pre>`;
}

module.exports = { renderCode, selectLines };
