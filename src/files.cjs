const path = require('node:path');
const fs = require('node:fs/promises');
const MAX_SOURCE = 1024 * 1024;

function textFile(source) {
  // UTF-8 bytes can still represent a binary payload with control characters.
  return /[\x00-\x08\x0b\x0e-\x1f]/.test(source) ? { binary: true } : { source };
}

function isInside(root, file) {
  const relative = path.relative(root, file);
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function localFile(uri) { return uri.scheme === 'file' && !uri.authority && !uri.query && !uri.fragment; }

function inputFor(vscode, document, reference, boundary) {
  if (!localFile(document)) throw Error('External sources require a local Markdown file.');
  if (/[\\:\x00-\x1f]/.test(reference) || reference.startsWith('/')) throw Error('Expected a relative file reference.');
  const base = document.with({ path: path.posix.dirname(document.path) });
  const root = boundary ?? vscode.workspace.getWorkspaceFolder(document)?.uri ?? base;
  const uri = vscode.Uri.joinPath(base, reference);
  if (!localFile(root) || !isInside(root.fsPath, uri.fsPath)) throw Error('Reference leaves the workspace or Markdown folder.');
  return { uri, root, key: JSON.stringify([uriKey(root), uriKey(uri)]) };
}

function uriKey(uri) {
  const key = uri.toString();
  return process.platform === 'win32' && uri.scheme === 'file' ? key.toLowerCase() : key;
}

async function readableUri(vscode, { uri, root }, signal) {
  const realRoot = await fs.realpath(root.fsPath);
  let resolved;
  try { resolved = await fs.realpath(uri.fsPath); }
  catch (error) {
    if (error.code === 'ENOENT') throw Error('Referenced file was not found.');
    throw error;
  }
  if (!isInside(realRoot, resolved)) throw Error('Reference resolves outside the workspace or Markdown folder.');
  signal.throwIfAborted();
  return vscode.Uri.file(resolved);
}

async function readBytes(vscode, readable, signal) {
  const stat = await vscode.workspace.fs.stat(readable);
  if (!(stat.type & vscode.FileType.File)) throw Error('Reference is not a regular file.');
  if (stat.size > MAX_SOURCE) throw Error('Source exceeds 1 MiB.');
  signal.throwIfAborted();
  const bytes = await vscode.workspace.fs.readFile(readable);
  if (bytes.byteLength > MAX_SOURCE) throw Error('Source exceeds 1 MiB.');
  return bytes;
}

async function readSource(vscode, input, signal) {
  const readable = await readableUri(vscode, input, signal);
  const { uri } = input;
  const keys = new Set([uriKey(uri), uriKey(readable)]);
  const open = vscode.workspace.textDocuments.find((doc) => doc.isDirty && keys.has(uriKey(doc.uri)));
  if (open) {
    const source = open.getText();
    if (Buffer.byteLength(source) > MAX_SOURCE) throw Error('Source exceeds 1 MiB.');
    return textFile(source);
  }
  const bytes = await readBytes(vscode, readable, signal);
  try { return textFile(new TextDecoder('utf-8', { fatal: true }).decode(bytes)); }
  catch { return { binary: true }; }
}

async function readImage(vscode, input, signal) {
  const bytes = Buffer.from(await readBytes(vscode, await readableUri(vscode, input, signal), signal));
  let type;
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) type = 'png';
  else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) type = 'jpeg';
  else if (/^GIF8[79]a$/.test(bytes.subarray(0, 6).toString('ascii'))) type = 'gif';
  else if (bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP') type = 'webp';
  if (!type) throw Error('D2 icons require a local PNG, JPEG, GIF or WebP image.');
  return { value: `data:image/${type};base64,${bytes.toString('base64')}`, bytes: bytes.length };
}

module.exports = { inputFor, isInside, readSource, readImage, uriKey, MAX_SOURCE };
