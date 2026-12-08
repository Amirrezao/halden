/**
 * Build the static site into dist/:
 *   1. bundle src/main.ts as ES modules with code splitting: a small core plus one chunk per page
 *   2. bundle src/styles/app.css (content-hashed name)
 *   3. copy public/ as is
 *   4. prerender every page in a headless browser so the HTML arrives complete,
 *      with <link rel="modulepreload"> for exactly the chunks that page needs
 *
 * usage: node scripts/build.ts [--no-prerender]
 */
import { build, type Metafile } from 'esbuild';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { PAGES } from './pages.ts';
import { renderPosters } from './posters.ts';
import { prerender } from './prerender.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ASSETS = path.join(DIST, 'assets');
const BROWSERS = ['chrome111', 'edge111', 'firefox128', 'safari16.4'];

export interface BuiltAssets {
  js: string;
  css: string;
  /** Inline head script: theme and motion classes before the first paint. */
  boot: string;
  /** For each page module, the chunks to preload (file names inside assets/). */
  preloads: Record<string, string[]>;
}

/** The small head script (src/boot.ts), built as one inline statement for every page. */
async function bundleBoot(): Promise<string> {
  const result = await build({
    entryPoints: [path.join(ROOT, 'src/boot.ts')],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: BROWSERS,
    legalComments: 'none',
    logLevel: 'warning',
  });
  return result.outputFiles[0].text.trim().replace(/<\/script/gi, '<\\/script');
}

async function bundleScripts(): Promise<{ js: string; preloads: Record<string, string[]> }> {
  const result = await build({
    entryPoints: { app: path.join(ROOT, 'src/main.ts') },
    // The 3D bag uses the vendored three.js build (vendor/three, r187).
    alias: {
      three: path.join(ROOT, 'vendor/three/three.module.js'),
      'three-webgpu': path.join(ROOT, 'vendor/three/three.webgpu.js'),
      'three-tsl': path.join(ROOT, 'vendor/three/three.tsl.js'),
    },
    bundle: true,
    splitting: true,
    format: 'esm',
    outdir: ASSETS,
    entryNames: '[name].[hash]',
    chunkNames: '[name].[hash]',
    minify: true,
    metafile: true,
    target: BROWSERS,
    legalComments: 'none',
    logLevel: 'warning',
  });
  const outputs = result.metafile.outputs;
  const name = (output: string) => path.basename(output);
  const staticDeps = (output: string, seen = new Set<string>()): Set<string> => {
    for (const dep of outputs[output].imports) {
      if (dep.kind === 'import-statement' && !seen.has(dep.path)) { seen.add(dep.path); staticDeps(dep.path, seen); }
    }
    return seen;
  };
  const outputFor = (source: string) => Object.keys(outputs).find(o => outputs[o].entryPoint === source);
  const app = outputFor('src/main.ts');
  if (!app) throw new Error('No output for src/main.ts');
  const appDeps = staticDeps(app);
  const preloads: Record<string, string[]> = {};
  for (const module of new Set(PAGES.map(p => p.module))) {
    const chunk = outputFor(`src/pages/${module}.ts`);
    if (!chunk) throw new Error(`No chunk for src/pages/${module}.ts`);
    preloads[module] = [...new Set([...appDeps, chunk, ...staticDeps(chunk)])].map(name);
  }
  report(result.metafile, app, preloads);
  return { js: name(app), preloads };
}

/** Print the gzipped JavaScript each page loads before it can respond. */
function report(metafile: Metafile, app: string, preloads: Record<string, string[]>): void {
  const gz = (file: string) => zlib.gzipSync(fs.readFileSync(path.join(ASSETS, file))).length / 1024;
  const appName = path.basename(app);
  console.log(`  core ${appName}: ${gz(appName).toFixed(1)} KB gzipped`);
  for (const [module, files] of Object.entries(preloads)) {
    const total = [appName, ...files].reduce((sum, f) => sum + gz(f), 0);
    console.log(`  ${module.padEnd(10)} ${total.toFixed(1)} KB gzipped in ${files.length + 1} files`);
  }
  void metafile;
}

async function bundleStyles(): Promise<string> {
  const result = await build({
    entryPoints: [path.join(ROOT, 'src/styles/app.css')],
    bundle: true,
    minify: true,
    write: false,
    target: BROWSERS,
    external: ['../img/*', '../fonts/*'], // images and self-hosted fonts live in public and keep their paths
    logLevel: 'warning',
  });
  const contents = result.outputFiles[0].contents;
  const css = `app.${crypto.createHash('sha256').update(contents).digest('hex').slice(0, 10)}.css`;
  fs.writeFileSync(path.join(ASSETS, css), contents);
  return css;
}

export async function buildSite({ withPrerender = true } = {}): Promise<BuiltAssets> {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(ASSETS, { recursive: true });
  const { js, preloads } = await bundleScripts();
  const css = await bundleStyles();
  const boot = await bundleBoot();
  fs.cpSync(path.join(ROOT, 'public'), DIST, { recursive: true });
  const assets = { js, css, boot, preloads };
  if (withPrerender) {
    await prerender({ dist: DIST, template: fs.readFileSync(path.join(ROOT, 'src/template.html'), 'utf8'), assets });
    await renderPosters({ dist: DIST });
  }
  console.log(`Built dist/ (entry assets/${js}, styles assets/${css})`);
  return assets;
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  await buildSite({ withPrerender: !process.argv.includes('--no-prerender') });
}
