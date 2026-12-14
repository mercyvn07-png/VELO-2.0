import { copyFileSync, existsSync } from 'node:fs';

const indexPath = 'dist/index.html';
const errorPath = 'dist/404.html';

if (!existsSync(indexPath)) {
  throw new Error('Build output dist/index.html not found');
}

copyFileSync(indexPath, errorPath);

console.log('GitHub Pages 404 fallback created successfully!');
