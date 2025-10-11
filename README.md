# ONE グループホーム 人員配置計算システム

グループホーム（GH）の平均利用人数と必要人員配置時間を自動計算するシステムの仕様書とテンプレート集です。

---

## 📋 概要

このシステムは、障害者グループホームにおける月次利用実績から平均利用人数を算出し、世話人・生活支援員・人員配置体制加算の週あたり必要時間を自動計算します。

- **対象施設**: 障害者グループホーム（共同生活援助）
- **主な機能**:
  - 区分別平均利用人数の自動計算（4パターン対応）
  - 世話人・生活支援員の必要配置時間の算出
  - 人員配置体制加算の配分調整（スライダーUI）
  - 月途中の区分変更・入退去に対応
  - 利用者マスタからのデータ自動読み込み
  - 計算結果のスプレッドシート保存機能
  - GH間のクイックナビゲーション
- **技術スタック**:
  - バックエンド: Google Apps Script (GAS)
  - フロントエンド: React 19 + TypeScript + Material-UI v7 + Vite
  - データ管理: TanStack Query (React Query)
  - デプロイ: Vercel (本番環境)
  - 開発環境: ローカル開発サーバー（モックデータ対応）

---

## 📁 ファイル構成

| ファイル | 説明 |
|---|---|
| **system-spec.md** | 完全な機能・技術仕様書。業務要件、計算ロジック、API契約、UI設計を網羅 |
| **templates/平均利用人数計算表_新テンプレ.xlsx** | 施設ごと・年度ごとに使用するExcelテンプレート |
| **src/** | Google Apps Script (GAS) のバックエンドコード |
| **webapp/** | React + TypeScript + Material-UI のフロントエンドアプリ |
| **webapp/README.md** | Webアプリの詳細ドキュメント（開発・デプロイ手順） |
| **webapp/DEPLOY.md** | デプロイガイド（Vercel推奨） |
| **.gitignore** | Git除外設定（一時ファイル、OS固有ファイル等） |

---

## 🚀 開発の始め方

### 1. 仕様書の確認
`system-spec.md`を読み、以下を理解してください：
- 業務ゴールと用語定義（第1〜2章）
- データソース構造（利用者マスタ、テンプレート構造）（第3章）
- 平均利用人数の4つの計算パターン（第4章）
- 機能要件とUI設計（第5章）
- 技術アーキテクチャとAPI仕様（第6章）

### 2. テンプレートのセットアップ
1. `templates/平均利用人数計算表_新テンプレ.xlsx`をGoogle Driveにアップロード
2. 各施設ごとにコピーを作成
3. 年度ごとにシートを追加（例：`2025年度`、`2026年度`）
4. スプレッドシートIDをGASのプロパティサービスに登録

### 3. Google Apps Scriptプロジェクトの実装
仕様書の第6章に従い、以下のモジュールを実装：
- `main.gs`: エントリーポイント（HTML Service / API ルーティング）
- `sheets.gs`: スプレッドシートアクセス層
- `calc.gs`: 平均人数・人員配置計算ロジック
- `setup.gs`: スクリプトプロパティ設定用ヘルパー関数
- `ui/index.html`: React + Tailwind CSSフロントエンド

### 4. スクリプトプロパティの設定

システムで使用するスプレッドシートIDは、スクリプトプロパティで管理します。

#### 必要なプロパティ

| プロパティ名 | 説明 | 例 |
|---|---|---|
| `RESIDENT_MASTER_SPREADSHEET_ID` | 利用者マスタのスプレッドシートID | `1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48` |
| `TEMPLATE_SPREADSHEET_GH_WEST` | ONE GROUP HOME 西成のテンプレートID | `(各GH用にコピーした平均利用人数計算表のID)` |
| `TEMPLATE_SPREADSHEET_GH_EAST` | その他GH用（追加時） | `(同上)` |
| `FACILITY_META` | GH施設情報（JSON形式） | 下記参照 |

> **設計方針**: スプレッドシートIDは全て独立したスクリプトプロパティとして管理します。GH追加時は `TEMPLATE_SPREADSHEET_{GH_ID}` の形式で追加してください。

#### 初期設定手順

1. GASエディタで `setup.gs` を開く
2. `setupConfig()` 関数を実行
   - 初回実行時は権限承認が必要
   - `RESIDENT_MASTER_SPREADSHEET_ID` が自動設定されます
   - `FACILITY_META` の初期値が設定されます

3. 各GHのテンプレートスプレッドシートIDを更新
   ```javascript
   // GASエディタで実行
   updateTemplateSpreadsheetId('gh_west', '実際のスプレッドシートID');
   ```

4. 設定の確認
   ```javascript
   // GASエディタで実行
   getFacilityMetaConfig();
   ```

#### FACILITY_META の構造

```json
{
  "gh_west": {
    "name": "ONE GROUP HOME 西成",
    "openingDate": "2024-04-01",
    "capacity": 4,
    "roomNumbers": ["402", "403", "408", "502", "401", "501", "508"],
    "units": [
      {
        "name": "ONE GROUP HOME 西成（追加）",
        "openingDate": "2025-03-01",
        "capacity": 2
      }
    ]
  }
}
```

> **注意**: テンプレートスプレッドシートIDは `FACILITY_META` には含めません。別のプロパティ `TEMPLATE_SPREADSHEET_GH_WEST` で管理します。

### 5. デプロイ

#### フロントエンド（Vercel）

1. **前提条件**
   - GitHubリポジトリにコードがプッシュ済み
   - Vercelアカウント（GitHubで認証）

2. **デプロイ手順**
   ```bash
   # webappディレクトリに移動
   cd webapp

   # ローカルビルドテスト
   npm run build

   # Vercelにデプロイ（初回のみ設定が必要）
   # https://vercel.com でGitHubリポジトリをインポート
   ```

3. **Vercel設定**
   - Framework Preset: `Vite`
   - Root Directory: `webapp`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - 環境変数:
     - `VITE_API_BASE_URL`: GASのWeb App URL
     - `VITE_USE_MOCK`: `false`（本番環境）

4. **本番URL**
   - https://one-gh-staffing-planner-git-main-vexum-ais-projects.vercel.app/

詳細は `webapp/README.md` と `webapp/DEPLOY.md` を参照してください。

#### バックエンド（GAS）

1. GASプロジェクトを「ウェブアプリとして公開」
   - 実行ユーザー: 自分
   - アクセス: リンクを知っている全員
2. Web App URLをメモしてVercelの環境変数に設定

---

## 🧮 計算ロジックの概要

### 平均利用人数の4パターン
1. **開所から半年以内**: 定員 × 0.9
2. **半年超〜1年以内**: 直近6か月の実績平均
3. **1年超かつ年度未経験**: 直近12か月の実績平均
4. **年度経験済み**: 前年度の確定値を使用

### 人員配置時間の計算式
- **世話人（サービス費Ⅲ）**: `合計平均利用人数 ÷ 6 × 40 時間/週`
- **生活支援員**: `(区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 40 時間/週`
- **人員配置体制加算Ⅰ**: `合計平均利用人数 ÷ 12 × 40 時間/週`

詳細は`system-spec.md`の第4.3節を参照してください。

---

## 📊 データソース

### 利用者マスタ
- Google スプレッドシート「利用者管理」シート
- 参照URL: https://docs.google.com/spreadsheets/d/1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48/edit#gid=1726197474
- 主要カラム: GH名、部屋番号、居住者名、区分、契約開始日、契約解除日 等

### テンプレート
- 各GH・各年度ごとにExcelファイルをコピーして使用
- 区分別月次実績を手入力
- 配置計算テーブルで自動計算結果を確認

---

## 🧪 テスト観点

### 正常系
- [ ] 4つの計算パターンが正しく判定される
- [ ] 区分別平均・合計平均・週時間がテンプレ手計算と一致する
- [ ] 加算配分変更時に即時チェックが動作する

### 異常系
- [ ] 区分重複時のエラー表示
- [ ] 日数超過時のエラー表示
- [ ] 未設定GH選択時の404エラー表示

### UI
- [ ] 行追加・削除が正しく動作する
- [ ] モバイル・タブレットサイズで主要UIが崩れない

---

## ✅ 実装済み機能（2025年10月現在）

### フロントエンド（React + Material-UI）
- ✅ Material Design 3 による洗練されたUI
- ✅ レスポンシブデザイン（PC/タブレット/モバイル対応）
- ✅ 利用者マスタ連携（スプレッドシートから自動読み込み）
- ✅ 利用者データ入力フォーム（部屋番号、名前、区分、利用日数）
- ✅ 月途中の区分変更対応（区分行追加機能）
- ✅ リアルタイム計算結果表示
  - 区分別延べ人数
  - 平均利用人数（区分別・合計）
  - 人員配置時間（世話人・生活支援員・加算）
- ✅ 加算配分調整スライダー（0-100%, 5%刻み）
- ✅ 計算結果のスプレッドシート保存機能
- ✅ GH選択クイックリンク（複数施設間の移動）
- ✅ モックデータモード（ローカル開発用）

### バックエンド（GAS）
- ✅ RESTful API（GET方式）
  - `/api/ghMeta` - 施設メタ情報取得
  - `/api/residents` - 利用者データ取得
  - `/api/calc` - 計算実行
  - `/api/saveResults` - 計算結果保存
- ✅ 利用者マスタ連携
- ✅ スプレッドシート読み書き機能

### デプロイ・インフラ
- ✅ Vercelによる本番環境デプロイ
- ✅ 自動デプロイ（mainブランチへのpushで自動更新）
- ✅ プレビューデプロイ（各ブランチごと）

### 開発環境
- ✅ Viteによる高速開発サーバー
- ✅ TypeScript型定義完備
- ✅ TanStack Query（React Query）によるデータキャッシング
- ✅ Git/GitHubによるバージョン管理

## 📝 今後の開発候補

1. 年度シートの自動生成
2. Google Workspaceドメイン認証
3. 履歴管理・コメント・承認ワークフロー
4. テスト自動化とCI/CDパイプライン
5. パフォーマンス最適化（コード分割、遅延読み込み）

---

## 👥 貢献者

- **仕様作成・初期設計**: 尾山・佃

---

## 🔒 ライセンス

内部利用のみ

---

## 📞 お問い合わせ

プロジェクトに関する質問は、リポジトリのIssuesセクションで管理してください。
