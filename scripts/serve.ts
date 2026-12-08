/**
 * Tiny static file server used by the prerender step, the audit and local previews.
 * Serves `dir` under `basePath` (GitHub Pages serves the site at /halden/) and gzips text
 * files like GitHub Pages does, so lab measurements see realistic transfer sizes.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif',
};

export interface StaticServer { url: string; close: () => Promise<void> }

export function serve(dir: string, basePath = '/halden/', port = 0): Promise<StaticServer> {
  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
    if (!urlPath.startsWith(basePath)) { res.writeHead(302, { location: basePath }); res.end(); return; }
    let file = path.join(dir, urlPath.slice(basePath.length));
    if (!file.startsWith(dir)) { res.writeHead(403); res.end(); return; }
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file)) {
      res.writeHead(404, { 'content-type': TYPES['.html'] });
      fs.createReadStream(path.join(dir, '404.html')).on('error', () => res.end()).pipe(res);
      return;
    }
    const type = TYPES[path.extname(file)] || 'application/octet-stream';
    const compressible = /^(text\/|application\/(json|xml))|svg/.test(type);
    if (compressible && /\bgzip\b/.test(String(req.headers['accept-encoding'] ?? ''))) {
      res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip', vary: 'accept-encoding' });
      fs.createReadStream(file).pipe(zlib.createGzip()).pipe(res);
      return;
    }
    res.writeHead(200, { 'content-type': type });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => {
    server.listen(port, '127.0.0.1', () => {
      const address = server.address();
      const actualPort = typeof address === 'object' && address ? address.port : port;
      resolve({ url: `http://127.0.0.1:${actualPort}${basePath}`, close: () => new Promise(done => server.close(() => done())) });
    });
  });
}

// `node scripts/serve.ts [dir] [port]` starts a preview server.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const dir = path.resolve(process.argv[2] || 'dist');
  const { url } = await serve(dir, '/halden/', Number(process.argv[3] || 8080));
  console.log(`Serving ${dir} at ${url}`);
}
