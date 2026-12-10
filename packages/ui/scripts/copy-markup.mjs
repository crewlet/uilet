import { copyFile, mkdir, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Static markup a server template inlines without React (src/<Name>/*.svg),
// published beside the component's build in dist/<Name>/. Each file is
// checked against the component's own output by that component's tests.
// Takes the output folder as its one argument; the package's dist by default.
const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(packageRoot, 'src');
const dist = process.argv[2] ? resolve(process.argv[2]) : join(packageRoot, 'dist');

let copied = 0;
for (const folder of await readdir(source, { withFileTypes: true })) {
  if (!folder.isDirectory()) continue;
  for (const file of await readdir(join(source, folder.name))) {
    if (!file.endsWith('.svg')) continue;
    await mkdir(join(dist, folder.name), { recursive: true });
    await copyFile(join(source, folder.name, file), join(dist, folder.name, file));
    copied += 1;
  }
}

console.warn(`[ui] copied ${copied} static markup file(s) into ${dist === join(packageRoot, 'dist') ? 'dist' : dist}`);
