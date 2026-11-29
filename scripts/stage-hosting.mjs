import { cpSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fromRoot = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url));
mkdirSync(fromRoot('public'), { recursive: true });
for (const asset of ['index.html', 'styles.css', 'src']) {
  cpSync(fromRoot(asset), fromRoot(`public/${asset}`), {
    recursive: true,
    filter: (source) => !source.endsWith('/.DS_Store'),
  });
}
