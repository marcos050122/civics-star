// Copia el catálogo de stickers de Star Boy (mismos ids, nombres, datos y dibujos),
// para que papá e hijo coleccionen exactamente los mismos stickers.
// Si la carpeta de Star Boy no está (otra computadora), se usa la copia guardada.
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const from = path.resolve(root, '..', 'star-boy', 'src', 'data');
const to = path.join(root, 'src', 'data');
for (const f of ['stickers.ts', 'stickerArt.ts']) {
  const src = path.join(from, f);
  const dst = path.join(to, f);
  if (!existsSync(src)) {
    console.log(`(stickers) Star Boy no encontrado, uso copia local de ${f}`);
    continue;
  }
  if (existsSync(dst) && readFileSync(dst, 'utf8') === readFileSync(src, 'utf8')) continue;
  copyFileSync(src, dst);
  console.log(`(stickers) ${f} actualizado desde Star Boy`);
}
