// Run with Node.js from the project folder. No build dependency.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const read = (file) => readFileSync(file, 'utf8');
function embed(path) {
  const type = path.endsWith('.woff2')
    ? 'font/woff2'
    : path.endsWith('.svg')
      ? 'image/svg+xml'
      : 'image/webp';
  return 'data:' + type + ';base64,' + readFileSync(path).toString('base64');
}
const files = {};
for (const dir of ['assets', 'assets/thumb']) {
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.webp'))) {
    const path = dir + '/' + file;
    files[path] = embed(path);
  }
}
const css = (read('style.css') + '\n' + read('flight.css')).replace(
  /url\(["']?(assets\/[^"')]+)["']?\)/g,
  (_, path) => 'url("' + embed(path) + '")',
);
const maps = readdirSync('assets/maps')
  .filter((f) => f.endsWith('.js'))
  .map((f) => read('assets/maps/' + f))
  .join(';\n');
const js = [
  read('atlas.js'),
  read('sky.js'),
  read('motion.js'),
  read('solar.js'),
  read('route.js'),
  maps,
  'window.ORBITA_FILES=' + JSON.stringify(files),
  read('app.js'),
].join('\n;\n');
const html = read('index.html')
  .replace(/<link[^>]+href="flight.css"[^>]*>/, '')
  .replace(/<link[^>]+rel="preload"[^>]*>/g, '')
  .replace(/<script[^>]*src="[^"]+"[^>]*><\/script>/g, '')
  .replaceAll('assets/orbita.svg', embed('assets/orbita.svg'))
  .replace(/<link[^>]+href="style.css"[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () =>
      '<script>\n"use strict";\n' +
      js +
      '\n</script>\n<!-- ' +
      read('assets/fonts/LICENSE.txt') +
      ' -->\n</body>',
  );
writeFileSync('ORBITA.html', html);
