import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(webRoot, '../..');
const tutorialRoot = path.join(repoRoot, 'examples/tutorial');
const galleryDest = path.join(webRoot, 'public/gallery');

const galleryHtmlSrc = path.join(tutorialRoot, 'style-gallery.html');
const fontsSrc = path.join(tutorialRoot, 'public/fonts');
const libSrc = path.join(tutorialRoot, 'src/lib');
const styleSrc = path.join(tutorialRoot, 'src/style');

if (!fs.existsSync(galleryHtmlSrc)) {
  throw new Error(`Missing source style gallery: ${galleryHtmlSrc}`);
}

fs.rmSync(galleryDest, { recursive: true, force: true });
fs.mkdirSync(path.join(galleryDest, 'public'), { recursive: true });
fs.mkdirSync(path.join(galleryDest, 'src'), { recursive: true });

fs.copyFileSync(galleryHtmlSrc, path.join(galleryDest, 'index.html'));
fs.cpSync(fontsSrc, path.join(galleryDest, 'public/fonts'), { recursive: true });
fs.cpSync(libSrc, path.join(galleryDest, 'src/lib'), { recursive: true });
fs.cpSync(styleSrc, path.join(galleryDest, 'src/style'), { recursive: true });

// Ensure the approved workbench plate exists in public/assets/plates/ as well.
const rootPlate = path.join(repoRoot, 'assets/plates/workbench-canvas-plate.png');
const webPlateDir = path.join(webRoot, 'public/assets/plates');
const webPlate = path.join(webPlateDir, 'workbench-canvas-plate.png');
if (fs.existsSync(rootPlate)) {
  fs.mkdirSync(webPlateDir, { recursive: true });
  fs.copyFileSync(rootPlate, webPlate);
}

console.log(`Synced 32-Style Canvas Playground to ${galleryDest}`);

