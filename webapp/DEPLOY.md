# デプロイガイド

## 現状の問題

GAS (Google Apps Script) には以下の制限があります:
- 単一HTMLファイルのサイズ制限: 約50KB
- インラインJavaScriptの処理制限

現在のビルド済みReactアプリ (540KB) は大きすぎてGASで直接ホストできません。

## 解決策の選択肢

### オプション1: 外部ホスティング（推奨）
Material-UIを使ったReactアプリを以下のいずれかでホストする:
- **Vercel** (https://vercel.com/) - 無料、簡単、推奨
- **Netlify** (https://www.netlify.com/) - 無料
- **GitHub Pages** - 無料
- **Firebase Hosting** - 無料枠あり

**メリット:**
- Material-UIデザインをそのまま使える
- 高速で安定したパフォーマンス
- 簡単なデプロイとCI/CD

**デプロイ手順 (Vercel):**
```bash
# 1. Vercelにサインアップ
# 2. Vercel CLIをインストール
npm i -g vercel

# 3. webappディレクトリからデプロイ
cd webapp
vercel

# 4. .envファイルを更新してVercelのURLを設定
VITE_API_BASE_URL=<GASのURL>
VITE_USE_MOCK=false
```

### オプション2: CDN版に書き換え
React/MUI/Emotionを外部CDNから読み込む軽量版を作成する。

**作業内容:**
- src/webapp/ に新しいCDN版HTMLを作成
- Material-UI CDNを使用
- アプリケーションコードのみをインライン化

**メリット:**
- GAS内で完結
- 追加のホスティング不要

**デメリット:**
- 開発版と本番版が別コードベースになる
- CDN依存でオフライン動作不可

### オプション3: シンプル版を作成
Material-UIを使わない軽量版UIを作成する。

## 推奨: Vercelへのデプロイ

現在のMaterial-UIデザインをそのまま活かすには、Vercelへのデプロイが最適です。

### セットアップ手順

1. **GitHub連携**
```bash
# GitHubリポジトリにプッシュ（既に完了）
git push origin feature/ui-design-refinement
```

2. **Vercelプロジェクト作成**
- https://vercel.com にアクセス
- GitHubでログイン
- リポジトリを選択
- Build settings:
  - Framework Preset: Vite
  - Root Directory: `webapp`
  - Build Command: `npm run build`
  - Output Directory: `dist`

3. **環境変数設定**
```
VITE_API_BASE_URL=https://script.google.com/macros/s/AKfycbww17JURJ7cWVNMRfL6WxutQjxQU41K7XE0UyJ2qCEY8lre-IxTbUNvDEiVKP8u31KX/exec
VITE_USE_MOCK=false
```

4. **CORSの設定**
GAS側で以下を追加:
```javascript
function doGet(e) {
  const output = HtmlService.createHtmlOutputFromFile('webapp/webapp_index');
  output.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  // CORS許可
  output.addMetaTag('viewport', 'width=device-width, initial-scale=1');

  return output;
}
```

## ローカル開発

```bash
cd webapp
npm install
npm run dev
# http://localhost:5173 でアクセス
```

## ビルドとテスト

```bash
# ビルド
npm run build

# プレビュー
npm run preview
```
