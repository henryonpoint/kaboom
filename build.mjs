// Joins src/ into the single page game: index.html (what GitHub Pages serves)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const files = fs.readdirSync(path.join(root, 'src/main')).filter((f) => f.endsWith('.js')).sort();
const main = files.map((f) => '// ===== ' + f + ' =====\n' + read('src/main/' + f)).join('\n');
if (main.includes('</script')) throw new Error('main contains a closing script tag');
const page = read('src/page.html').replace('/*__STYLE__*/', () => read('src/style.css')).replace('/*__MAIN__*/', () => main);
fs.writeFileSync(path.join(root, 'index.html'), page);
console.log('built index.html', (page.length / 1024).toFixed(0), 'KB from', files.length, 'modules');
