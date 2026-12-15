import { readFileSync, writeFileSync } from 'node:fs';

const read = file => readFileSync(file, 'utf8');
const page = read('dist/index.html')
  .replace(/<link rel="icon"[^>]*>/, '<link rel="icon" href="data:,">')
  .replace('class="wordmark" href="./"', 'class="wordmark" href=""')
  .replace(/<script type="module"[^>]*src="\/?(assets\/[^"]+)"[^>]*><\/script>/, (_, path) => {
    const source = read('dist/' + path).replace(/<\/script/gi, '<\\/script');
    const license = read('node_modules/three/LICENSE');
    return `<!-- Three.js\n${license} -->\n<script type="module">${source}</script>`;
  })
  .replace(/<link rel="stylesheet"[^>]*href="\/?(assets\/[^"]+)"[^>]*>/, (_, path) =>
    `<style>${read('dist/' + path)}</style>`);
if (!page.includes('<script type="module">') || !page.includes('<style>') || page.includes('/assets/')) {
  throw new Error('The build needs external resources. Check the generated asset tags.');
}
writeFileSync('dist/Umwelt.html', page);
console.log('Wrote dist/Umwelt.html');
