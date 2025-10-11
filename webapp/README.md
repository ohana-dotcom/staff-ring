# 人員配置計算システム - Webアプリ

Material-UIを使用したモダンなReactアプリケーション

## 特徴

- ✨ Material Design 3
- 🎨 洗練されたUI/UX
- 📱 レスポンシブデザイン
- 🔄 リアルタイム計算
- 📊 グラフィカルな結果表示
- 🎛️ 配分調整スライダー

## 技術スタック

- **React 19** - UIライブラリ
- **Material-UI v7** - コンポーネントライブラリ
- **TypeScript** - 型安全性
- **Vite** - 高速ビルドツール
- **TanStack Query** - データフェッチング

## ローカル開発

```bash
# 依存関係のインストール
npm install

# 開発サーバー起動
npm run dev
# http://localhost:5173 でアクセス

# ビルド
npm run build

# プレビュー
npm run preview
```

## 環境変数

`.env`ファイルを作成:

```env
VITE_API_BASE_URL=<GASのURL>
VITE_USE_MOCK=false  # モックデータを使う場合はtrue
```

## デプロイ

### Vercel (推奨)

1. [Vercel](https://vercel.com) にアクセス
2. GitHubでログイン
3. リポジトリをインポート
4. 設定:
   - Root Directory: `webapp`
   - Framework: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
5. 環境変数を設定
6. Deploy!

### 手動デプロイ

```bash
# ビルド
npm run build

# distフォルダの内容を任意のホスティングサービスにアップロード
```

## プロジェクト構成

```
webapp/
├── src/
│   ├── components/     # UIコンポーネント
│   │   ├── App.tsx
│   │   ├── FacilityTable.tsx
│   │   └── StaffingResult.tsx
│   ├── hooks/          # カスタムフック
│   │   ├── useGhMeta.ts
│   │   └── useResidents.ts
│   ├── mocks/          # モックデータ
│   │   └── mockData.ts
│   ├── types/          # TypeScript型定義
│   │   └── api.ts
│   └── utils/          # ユーティリティ関数
│       └── staffingCalc.ts
├── public/             # 静的ファイル
├── dist/               # ビルド出力
└── vercel.json         # Vercel設定
```

## API連携

バックエンド（GAS）のエンドポイント:

- `GET ?route=api/ghMeta` - 施設メタ情報取得
- `GET ?route=api/residents&ghId=xxx&year=2024&month=10` - 利用者データ取得
- `GET ?route=api/calc&ghId=xxx&year=2024&month=10` - 計算実行

## ライセンス

Private
