// Sends text about 4 times smaller (gzip is part of Node), so pages open faster on mobile data.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { gzip, gzipSync } from 'node:zlib';

const zip = promisify(gzip);
const SMALL = 1500; // bytes: not worth the work

/** Answers of the API. */
export function compressJson(req, res, next) {
  const { json } = res;
  res.json = (body) => {
    const text = JSON.stringify(body);
    res.vary('Accept-Encoding');
    if (text.length < SMALL || req.method === 'HEAD' || !req.acceptsEncodings('gzip')) return json.call(res, body);
    zip(text, { level: 5 }).then((small) => res.set('Content-Encoding', 'gzip').type('json').send(small)).catch(next);
    return res;
  };
  next();
}

/** Scripts and styles are packed once, when the server starts. Only files that exist in the folder can be asked for. */
export function compressedFiles(folder) {
  const files = new Map(readdirSync(folder).filter((name) => /\.(js|css)$/.test(name)).map((name) => [`/${name}`, gzipSync(readFileSync(path.join(folder, name)), { level: 9 })]));
  return (req, res, next) => {
    const file = files.get(req.path);
    if (!file) return next();
    res.vary('Accept-Encoding');
    if (!['GET', 'HEAD'].includes(req.method) || !req.acceptsEncodings('gzip')) return next();
    return res.set({ 'Content-Encoding': 'gzip', 'Cache-Control': 'public, max-age=31536000, immutable' }).type(path.extname(req.path)).send(file);
  };
}
