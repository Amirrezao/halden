/** Every page that is written to disk at build time. */
export interface PageSpec {
  /** Output file, relative to the site root. */
  file: string;
  /** Route key read by the app from the halden-route meta tag ("product:c3" for products). */
  route: string;
  /** Path from this page back to the site root. */
  root: string;
  /** Image to preload for the largest paint, relative to the site root. */
  preload?: string;
  /** Page module in src/pages/ that draws this page. */
  module: string;
}

export const BASE_PATH = '/halden/';

export const PAGES: PageSpec[] = [
  { file: 'index.html', route: 'home', root: './', preload: 'img/hero-roastery-1600.avif', module: 'home' },
  { file: 'shop/index.html', route: 'shop', root: '../', module: 'shop' },
  { file: 'coffee/guji-natural/index.html', route: 'product:c1', root: '../../', preload: 'img/cherries-branch-1080.avif', module: 'product' },
  { file: 'coffee/huila-washed/index.html', route: 'product:c2', root: '../../', preload: 'img/latte-cup-wood-1080.avif', module: 'product' },
  { file: 'coffee/nyeri-aa/index.html', route: 'product:c3', root: '../../', preload: 'img/beans-scatter-1080.avif', module: 'product' },
  { file: 'coffee/minas-daybreak/index.html', route: 'product:c4', root: '../../', preload: 'img/espresso-sunset-1080.avif', module: 'product' },
  { file: 'brew-guide/index.html', route: 'brew', root: '../', module: 'brew' },
  { file: 'about/index.html', route: 'about', root: '../', module: 'about' },
  { file: 'account/index.html', route: 'account', root: '../', module: 'account' },
  { file: 'find-my-roast/index.html', route: 'roast', root: '../', module: 'roast' },
  { file: 'bag/index.html', route: 'cart', root: '../', module: 'bag' },
  { file: 'growers/index.html', route: 'growers', root: '../', preload: 'img/grower-guji-1080.avif', module: 'learn' },
  { file: 'glossary/index.html', route: 'glossary', root: '../', module: 'learn' },
  { file: 'journal/how-to-read-a-coffee-bag/index.html', route: 'article', root: '../../', preload: 'img/article-bag-1600.avif', module: 'learn' },
  { file: 'making-of/index.html', route: 'making', root: '../', module: 'making-of' },
  { file: '404.html', route: 'notfound', root: BASE_PATH, module: 'not-found' },
];
