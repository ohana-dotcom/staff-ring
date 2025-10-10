# ONE グループホーム 人員配置計算システム
# ONE GH Staffing Planner

グループホーム（GH）の平均利用人数と必要人員配置時間を自動計算するシステムの仕様書とテンプレート集です。

This repository contains the complete specification and templates for the ONE group home staffing calculator system.

---

## 📋 概要 / Overview

このシステムは、障害者グループホームにおける月次利用実績から平均利用人数を算出し、世話人・生活支援員・人員配置体制加算の週あたり必要時間を自動計算します。

- **対象施設**: 障害者グループホーム（共同生活援助）
- **主な機能**:
  - 区分別平均利用人数の自動計算（4パターン対応）
  - 世話人・生活支援員の必要配置時間の算出
  - 人員配置体制加算の配分調整
  - 月途中の区分変更・入退去に対応
- **技術スタック**: Google Apps Script (GAS) + React + Tailwind CSS

This system automatically calculates the average number of users and required staffing hours (caregivers, lifestyle support staff, and allocation bonuses) for disability group homes based on monthly usage records.

---

## 📁 ファイル構成 / Contents

| ファイル / File | 説明 / Description |
|---|---|
| **system-spec.md** | 完全な機能・技術仕様書。業務要件、計算ロジック、API契約、UI設計を網羅 / Complete functional and technical specification including business requirements, calculation logic, API contracts, and UI design |
| **templates/平均利用人数計算表_新テンプレ.xlsx** | 施設ごと・年度ごとに使用するExcelテンプレート / Spreadsheet template (per facility/per fiscal year) |
| **.gitignore** | Git除外設定（一時ファイル、OS固有ファイル等） / Git exclusion rules |

---

## 🚀 開発の始め方 / Getting Started

### 1. 仕様書の確認
`system-spec.md`を読み、以下を理解してください：
- 業務ゴールと用語定義（第1〜2章）
- データソース構造（利用者マスタ、テンプレート構造）（第3章）
- 平均利用人数の4つの計算パターン（第4章）
- 機能要件とUI設計（第5章）
- 技術アーキテクチャとAPI仕様（第6章）

Review `system-spec.md` to understand:
- Business goals and terminology (Chapters 1-2)
- Data source structure (user master, template structure) (Chapter 3)
- Four calculation patterns for average user count (Chapter 4)
- Functional requirements and UI design (Chapter 5)
- Technical architecture and API specifications (Chapter 6)

### 2. テンプレートのセットアップ
1. `templates/平均利用人数計算表_新テンプレ.xlsx`をGoogle Driveにアップロード
2. 各施設ごとにコピーを作成
3. 年度ごとにシートを追加（例：`2025年度`、`2026年度`）
4. スプレッドシートIDをGASのプロパティサービスに登録

1. Upload `templates/平均利用人数計算表_新テンプレ.xlsx` to Google Drive
2. Create a copy for each facility
3. Add sheets per fiscal year (e.g., `2025年度`, `2026年度`)
4. Register the spreadsheet ID in GAS Properties service

### 3. Google Apps Scriptプロジェクトの実装
仕様書の第6章に従い、以下のモジュールを実装：
- `main.gs`: エントリーポイント（HTML Service / API ルーティング）
- `sheets.gs`: スプレッドシートアクセス層
- `calc.gs`: 平均人数・人員配置計算ロジック
- `ui/index.html`: React + Tailwind CSSフロントエンド

Implement the following modules according to Chapter 6:
- `main.gs`: Entry point (HTML Service / API routing)
- `sheets.gs`: Spreadsheet access layer
- `calc.gs`: Average user count and staffing calculation logic
- `ui/index.html`: React + Tailwind CSS frontend

### 4. デプロイ / Deployment
1. GASプロジェクトを「ウェブアプリとして公開」
   - 実行ユーザー: 自分
   - アクセス: リンクを知っている全員
2. プロパティサービスに以下を設定：
   - `FACILITY_META`: GH情報JSON（GH ID、開所日、定員、部屋番号リスト等）
   - 認証情報（必要に応じて）

1. Deploy GAS project as Web App
   - Execute as: Me
   - Access: Anyone with the link
2. Configure Properties service:
   - `FACILITY_META`: Facility information JSON (GH ID, opening date, capacity, room numbers, etc.)
   - Authentication credentials (if needed)

---

## 🧮 計算ロジックの概要 / Calculation Logic Overview

### 平均利用人数の4パターン / Four Calculation Patterns
1. **開所から半年以内**: 定員 × 0.9
2. **半年超〜1年以内**: 直近6か月の実績平均
3. **1年超かつ年度未経験**: 直近12か月の実績平均
4. **年度経験済み**: 前年度の確定値を使用

### 人員配置時間の計算式 / Staffing Hour Formulas
- **世話人（サービス費Ⅲ）**: `合計平均利用人数 ÷ 6 × 40 時間/週`
- **生活支援員**: `(区分3÷9 + 区分4÷6 + 区分5÷4 + 区分6÷2.5) × 40 時間/週`
- **人員配置体制加算Ⅰ**: `合計平均利用人数 ÷ 12 × 40 時間/週`

詳細は`system-spec.md`の第4.3節を参照してください。

For details, see section 4.3 in `system-spec.md`.

---

## 📊 データソース / Data Sources

### 利用者マスタ / User Master
- Google スプレッドシート「利用者管理」シート
- 参照URL: https://docs.google.com/spreadsheets/d/1YGCw66XPxNs8DVH-nimFrkVE6nHLDgh9EupsNvd4q48/edit#gid=1726197474
- 主要カラム: GH名、部屋番号、居住者名、区分、契約開始日、契約解除日 等

### テンプレート / Template
- 各GH・各年度ごとにExcelファイルをコピーして使用
- 区分別月次実績を手入力
- 配置計算テーブルで自動計算結果を確認

---

## 🧪 テスト観点 / Testing Checklist

### 正常系 / Normal Cases
- [ ] 4つの計算パターンが正しく判定される
- [ ] 区分別平均・合計平均・週時間がテンプレ手計算と一致する
- [ ] 加算配分変更時に即時チェックが動作する

### 異常系 / Error Cases
- [ ] 区分重複時のエラー表示
- [ ] 日数超過時のエラー表示
- [ ] 未設定GH選択時の404エラー表示

### UI
- [ ] 行追加・削除が正しく動作する
- [ ] モバイル・タブレットサイズで主要UIが崩れない

---

## 📝 今後の開発候補 / Future Enhancements

1. シートへの書き戻し機能（平均値・人員配置結果・配分結果）
2. 年度シートの自動生成
3. Google Workspaceドメイン認証
4. 履歴管理・コメント・承認ワークフロー
5. テスト自動化とCI/CDパイプライン

---

## 🔒 ライセンス / License

Internal use only. 内部利用のみ。

---

## 📞 お問い合わせ / Contact

プロジェクトに関する質問は、リポジトリのIssuesセクションで管理してください。

For questions about this project, please use the Issues section of this repository.
