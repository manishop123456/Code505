// Copies the single source of truth for model-card numbers (docs/model_card_data.json)
// into src/data/ so the app bundles it. Never edit the copy by hand.
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const pairs = [
  [resolve(root, '../docs/model_card_data.json'), resolve(root, 'src/data/model_card_data.json')],
  [resolve(root, '../docs/confusion_matrix.png'), resolve(root, 'public/confusion_matrix.png')],
];
for (const [from, to] of pairs) {
  if (!existsSync(from)) {
    if (existsSync(to)) { console.warn(`sync-model-card: ${from} not found, keeping committed copy`); continue; }
    throw new Error(`sync-model-card: missing ${from}`);
  }
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
}
console.log('sync-model-card: ok');
