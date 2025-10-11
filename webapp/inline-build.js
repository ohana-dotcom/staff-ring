// ビルドしたReactアプリをGAS用HTMLにインライン化するスクリプト
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const distDir = join(__dirname, 'dist');
const srcDir = join(__dirname, '..', 'src', 'webapp');

// ビルドされたファイルを読み込む
const htmlPath = join(distDir, 'index.html');
let html = readFileSync(htmlPath, 'utf-8');

// CSSファイルを読み込んでインライン化
const cssMatch = html.match(/<link rel="stylesheet"[^>]+href="([^"]+)"/);
if (cssMatch) {
  const cssPath = join(distDir, cssMatch[1]);
  const css = readFileSync(cssPath, 'utf-8');
  html = html.replace(cssMatch[0], `<style>${css}</style>`);
}

// JSファイルを読み込んでインライン化
const jsMatch = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
if (jsMatch) {
  const jsPath = join(distDir, jsMatch[1]);
  let js = readFileSync(jsPath, 'utf-8');
  // </script> タグをエスケープ（GASのHTMLパーサー対策）
  js = js.replace(/<\/script>/gi, '<\\/script>');
  html = html.replace(jsMatch[0], `<script type="module">${js}</script>`);
}

// GAS用HTMLとして出力
const outputPath = join(srcDir, 'webapp_index.html');
writeFileSync(outputPath, html, 'utf-8');

console.log('✅ GAS用HTMLを生成しました:', outputPath);
console.log('ファイルサイズ:', (html.length / 1024).toFixed(2), 'KB');
