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
| **src/.clasp.json** | clasp設定（GASプロジェクトID、Git除外） |
| **src/.claspignore** | claspデプロイ対象の指定 |
| **webapp/** | React + TypeScript + Material-UI のフロントエンドアプリ |
| **webapp/README.md** | Webアプリの詳細ドキュメント（開発・デプロイ手順） |
| **webapp/DEPLOY.md** | デプロイガイド（Vercel推奨） |
| **work_log_YYYYMMDD.md** | 作業ログ（日付ごと） |
| **.gitignore** | Git除外設定（一時ファイル、ビルド成果物、環境変数等） |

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
| `GH_MANAGEMENT_SPREADSHEET_ID` | **GH管理表**のスプレッドシートID（全GH情報を一元管理） | `(GH管理表のスプレッドシートID)` |
| `RESIDENT_MASTER_SPREADSHEET_ID` | 利用者マスタのスプレッドシートID | `1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48` |
| `TEMPLATE_SPREADSHEET_gh_west` | ONE GROUP HOME 西成のテンプレートID | `(各GH用にコピーした平均利用人数計算表のID)` |
| `TEMPLATE_SPREADSHEET_gh_east` | その他GH用（追加時） | `(同上)` |

> **設計方針**: GH情報は **GH管理表スプレッドシート** で一元管理します。テンプレートIDのみスクリプトプロパティで管理（`TEMPLATE_SPREADSHEET_{GHコード}` 形式）。

#### GH管理表の構造

GH管理表スプレッドシートは以下の列構成：

| 列 | 項目名 | 説明 | 例 |
|---|---|---|---|
| A | GH名 | GHの表示名 | ONE GROUP HOME 西成 |
| B | GHコード | GHを一意に識別するコード | gh_west |
| C | 開所日 | ユニットの開所日 | 2024-04-01 |
| D | 定員 | ユニットの定員 | 4 |
| E | 部屋番号一覧 | ユニットに属する部屋番号（/ 区切り） | 402/403/408/502 |

- **1行目**: ヘッダー
- **2行目以降**: 各GHユニットのデータ
- **増床対応**: GH名に「（追加）」を付けて別行に追加。GHコードは本館と同一。
- **部屋番号一覧**: 利用者マスタの部屋番号と照合してユニット判定に使用。省略可。

**例**：
```
A列           | B列      | C列         | D列 | E列
-------------|---------|------------|----|---------
GH名          | GHコード | 開所日      | 定員 | 部屋番号一覧
ONE GROUP HOME 西成 | gh_west | 2024-04-01 | 4 | 402/403/408/502
ONE GROUP HOME 西成（追加） | gh_west | 2025-03-01 | 2 | 501/508
```

#### 初期設定手順

1. **GH管理表スプレッドシートを作成**
   - A列：GH名、B列：GHコード、C列：開所日、D列：定員、E列：部屋番号一覧（/ 区切り）
   - 1行目はヘッダー、2行目以降にデータを入力

2. **GASエディタで `setup.gs` を開く**

3. **`setupConfig()` 関数を実行**
   - 初回実行時は権限承認が必要
   - `GH_MANAGEMENT_SPREADSHEET_ID` を設定
   - `RESIDENT_MASTER_SPREADSHEET_ID` を設定

4. **各GHのテンプレートスプレッドシートIDを設定**
   ```javascript
   // GASエディタで実行
   var properties = PropertiesService.getScriptProperties();
   properties.setProperty('TEMPLATE_SPREADSHEET_gh_west', '実際のスプレッドシートID');
   ```

5. **設定の確認**
   ```javascript
   // GASエディタで実行
   var properties = PropertiesService.getScriptProperties();
   Logger.log(properties.getProperty('GH_MANAGEMENT_SPREADSHEET_ID'));
   Logger.log(properties.getProperty('TEMPLATE_SPREADSHEET_gh_west'));
   ```

### 5. clasp セットアップ（GASデプロイ用）

#### clasp のインストールと認証

```bash
# claspをグローバルインストール
npm install -g @google/clasp

# Google認証
clasp login

# 既存のGASプロジェクトと連携（初回のみ）
cd src
clasp clone <GASプロジェクトのスクリプトID>

# または .clasp.json を手動作成（src/.clasp.json）
```

#### src/.clasp.json の内容

```json
{
  "scriptId": "115GY9GkzJbweyz1HxNOBJdJp10e9DJ7Emp_w9Rsg1iw_jJEHEQCLrOxc",
  "rootDir": "."
}
```

> **注意**: `.clasp.json` は `.gitignore` で除外されています。各開発者が個別に設定してください。

### 6. デプロイフロー

#### 開発フロー（Git → clasp 2段階デプロイ）

```bash
# 1️⃣ バックエンド（GAS）変更時
vim src/main.gs

# Gitにコミット（バージョン管理）
git add src/main.gs
git commit -m "Update API endpoint"
git push

# GAS環境にデプロイ（実行環境への反映）
cd src
clasp push

# 2️⃣ フロントエンド（React）変更時
vim webapp/src/App.tsx

# ビルド（GAS用HTMLを生成）
cd webapp
npm run build:gas

# Gitにコミット（生成されたHTMLは除外される）
cd ..
git add webapp/src/App.tsx
git commit -m "Update UI"
git push

# GAS環境にデプロイ（webapp_index.htmlも含めてpush）
cd src
clasp push
```

**重要なポイント**:
- **Git Push**: ソースコードのバージョン管理
- **clasp Push**: GAS実行環境への反映（本番デプロイ）
- 両方必要です

#### フロントエンド（Vercel - オプション）

Vercelは開発プレビュー用です。本番は GAS が HTML を配信します。

1. **前提条件**
   - GitHubリポジトリにコードがプッシュ済み
   - Vercelアカウント（GitHubで認証）

2. **Vercel設定**
   - Framework Preset: `Vite`
   - Root Directory: `webapp`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - 環境変数:
     - `VITE_API_BASE_URL`: GASのWeb App URL
     - `VITE_USE_MOCK`: `false`（本番環境）

3. **本番URL**
   - GAS配信: (GASのWeb App URL)
   - Vercelプレビュー: https://one-gh-staffing-planner-git-main-vexum-ais-projects.vercel.app/

詳細は `webapp/README.md` と `webapp/DEPLOY.md` を参照してください。

#### バックエンド（GAS）の公開設定

1. GASプロジェクトを「ウェブアプリとして公開」
   - 実行ユーザー: 自分
   - アクセス: リンクを知っている全員
2. Web App URLをメモ（Vercel環境変数で使用）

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

### GH管理表（新規）
- Google スプレッドシート
- **役割**: 全GHの基本情報を一元管理
- **列構成**: A列（GH名）、B列（GHコード）、C列（開所日）、D列（定員）
- **増床対応**: GH名に「（追加）」を付けて別行に追加。GHコードは本館と同一にする。
- **処理分離**:
  - 利用者実績の確定・スプシ記入：各ユニット（本館 / 追加）ごとに個別処理
  - 人員配置時間の計算：各ユニットごとに個別計算 → 最終表示時に合算

### 利用者マスタ
- Google スプレッドシート「利用者管理」シート
- 参照URL: https://docs.google.com/spreadsheets/d/1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48/edit#gid=1726197474
- 主要カラム: GH名、部屋番号、居住者名、区分、契約開始日、契約解除日 等
- **ユニット識別**: GH名でどのユニット（本館 or 追加）に属するか判定

### テンプレート
- 各GH・各年度ごとにExcelファイルをコピーして使用
- 区分別月次実績を手入力
- 配置計算テーブルで自動計算結果を確認
- **ユニット別保存**: 各ユニットのデータは該当する部屋別明細ブロックに保存

---

## 🧪 テスト観点

### 正常系
- [ ] 4つの計算パターンが正しく判定される
- [ ] **ユニット別計算**: 本館と追加ユニットが個別にパターン判定・平均人数算出される
- [ ] **合算計算**: 同一GHコードの全ユニットの人員配置時間が正しく合算される
- [ ] 区分別平均・合計平均・週時間がテンプレ手計算と一致する
- [ ] 加算配分変更時に即時チェックが動作する

### 異常系
- [ ] 区分重複時のエラー表示
- [ ] 日数超過時のエラー表示
- [ ] 未設定GH選択時の404エラー表示

### UI
- [ ] 行追加・削除が正しく動作する
- [ ] ユニット別の計算結果と合算結果が画面上で区別して表示される
- [ ] モバイル・タブレットサイズで主要UIが崩れない

### データ保存
- [ ] ユニット別にスプレッドシートの該当セクションに正しく保存される
- [ ] 複数ユニットのGHで、各ユニットの保存が正しく分離されている

---

## ✅ 実装済み機能（2024年10月現在）

### データ管理（新規実装）
- ✅ **GH管理表スプレッドシート**による一元管理
  - GH情報をスプレッドシートで管理（GH名、GHコード、開所日、定員）
  - 増床（追加ユニット）対応：GH名に「（追加）」を付けて別行管理
  - GHコードで本館と追加ユニットをグルーピング
- ✅ **ユニット別処理**
  - 各ユニット（本館 / 追加）ごとに個別にパターン判定・平均人数算出
  - 人員配置時間の計算：ユニット別計算 → 最終表示時に合算
  - スプレッドシート保存：ユニットごとに該当セクションに分離保存

### フロントエンド（React + Material-UI）
- ✅ Material Design 3 による洗練されたUI
- ✅ レスポンシブデザイン（PC/タブレット/モバイル対応）
- ✅ 利用者マスタ連携（スプレッドシートから自動読み込み）
- ✅ 利用者データ入力フォーム（ユニット名、部屋番号、名前、区分、利用日数）
- ✅ 月途中の区分変更対応（区分行追加機能）
- ✅ リアルタイム計算結果表示
  - 区分別延べ人数
  - 平均利用人数（区分別・合計）
  - 人員配置時間（世話人・生活支援員・加算）
  - **ユニット別内訳と合算結果**
- ✅ 加算配分調整スライダー（0-100%, 5%刻み）
- ✅ 計算結果のスプレッドシート保存機能
- ✅ GH選択クイックリンク（複数施設間の移動）
- ✅ モックデータモード（ローカル開発用）

### バックエンド（GAS）
- ✅ **GH管理表ベースAPI**
  - `getFacilityMeta()`: GH管理表から全GH情報を取得（GHコード単位でグルーピング）
  - `getTemplateSpreadsheetId()`: GHコードからテンプレートIDを取得
  - `fetchResidents()`: 全ユニットの利用者を取得（unitName付き）
- ✅ RESTful API（GET方式）
  - `/api/ghMeta` - 施設メタ情報取得（GH管理表ベース）
  - `/api/residents?ghCode=xxx` - 利用者データ取得（全ユニット対応）
  - `/api/calc?ghCode=xxx` - 計算実行（ユニット別計算 + 合算）
  - `/api/saveResults` - 計算結果保存（ユニット別保存）
- ✅ スプレッドシート読み書き機能（ユニット対応）

### デプロイ・インフラ
- ✅ **clasp による GAS デプロイ**
  - Git → clasp の2段階デプロイフロー確立
  - `.clasp.json` と `.claspignore` による設定管理
- ✅ Vercelによるプレビュー環境（開発用）
- ✅ 自動デプロイ（mainブランチへのpushで自動更新）

### 開発環境
- ✅ Viteによる高速開発サーバー
- ✅ TypeScript型定義完備
- ✅ TanStack Query（React Query）によるデータキャッシング
- ✅ Git/GitHubによるバージョン管理
- ✅ 作業ログ管理（`work_log_YYYYMMDD.md`）

## 📝 今後の開発候補

### 優先度高（進行中）
1. **`apiCalc()` のユニット別計算対応** ⏳
   - 各ユニットごとにパターン判定・平均人数算出
   - 人員配置時間の個別計算と合算
   - レスポンス構造を `unitResults` + `totalStaffHours` に変更
2. **`calc.gs` のユニット別計算ロジック実装** ⏳
   - `computeAverageByUnit()` 関数の実装
   - `computeStaffHoursByUnit()` 関数の実装
3. **フロントエンドのユニット対応** ⏳
   - ユニット別計算結果の表示
   - 合算結果の表示

### 優先度中
4. 年度シートの自動生成
5. Google Workspaceドメイン認証
6. 履歴管理・コメント・承認ワークフロー

### 優先度低
7. テスト自動化とCI/CDパイプライン
8. パフォーマンス最適化（コード分割、遅延読み込み）

---

## 👥 貢献者

- **仕様作成・初期設計**: 尾山・佃

---

## 🔒 ライセンス

内部利用のみ

---

## 📞 お問い合わせ

プロジェクトに関する質問は、リポジトリのIssuesセクションで管理してください。
