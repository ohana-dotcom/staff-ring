import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Read the built files
const distDir = path.join(__dirname, 'dist');
const assetsDir = path.join(distDir, 'assets');

// Find the JS and CSS files
const files = fs.readdirSync(assetsDir);
const jsFile = files.find(f => f.startsWith('index-') && f.endsWith('.js'));
const cssFile = files.find(f => f.startsWith('index-') && f.endsWith('.css'));

if (!jsFile || !cssFile) {
  console.error('Could not find built JS or CSS files');
  process.exit(1);
}

const jsContent = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8');
const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');

// Create the inline HTML
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>人員配置計算システム - ONE GROUP HOME</title>
  <style>${cssContent}</style>
</head>
<body>
  <div id="root"></div>
  <script type="module">${jsContent}</script>
</body>
</html>`;

// Write to the src/webapp directory (for GAS deployment)
const outputPath = path.join(__dirname, '..', 'src', 'webapp', 'webapp_index.html');
fs.writeFileSync(outputPath, html, 'utf8');

console.log(`✅ GAS HTML file generated at: ${outputPath}`);
console.log(`📦 File size: ${(html.length / 1024).toFixed(2)} KB`);
