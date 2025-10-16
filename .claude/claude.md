# Claude Code プロジェクトガイド

## Gitコミット・プッシュのルール

### 必須: vexum-aiアカウントでコミット

このプロジェクトでは、**すべてのGitコミットとプッシュをvexum-aiアカウントで行う必要があります**。

#### 設定

```bash
git config user.name "vexum-ai"
git config user.email "info@vexum-ai.com"
```

#### コミット時

新しいコミットを作成する場合:

```bash
git add .
git commit -m "commit message

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
```

#### プッシュ時

```bash
git push origin main
```

#### 既存コミットのAuthor変更が必要な場合

別のアカウントでコミットしてしまった場合は、以下のコマンドでauthorを修正してからpushする:

```bash
git config user.name "vexum-ai"
git config user.email "info@vexum-ai.com"
git commit --amend --author="vexum-ai <info@vexum-ai.com>" --no-edit
git push -f origin main
```

### Vercelデプロイ

GitHubのmainブランチにpushすると、Vercelが自動的にデプロイを開始します。

- 本番環境URL: https://one-gh-staffing-planner.vercel.app
- デプロイが自動的にトリガーされない場合は、空のコミットをpushしてトリガーする:

```bash
git commit --allow-empty -m "chore: trigger Vercel deployment

🤖 Generated with [Claude Code](https://claude.com/claude-code)

Co-Authored-By: Claude <noreply@anthropic.com>"
git push origin main
```

## プロジェクト構成

### バックエンド (Google Apps Script)

- `src/main.gs`: エントリーポイント
- `src/sheets.gs`: スプレッドシート操作とAPI実装
- デプロイ: `clasp push` → `clasp deploy`

### フロントエンド (React + Vite)

- `webapp/src/App.tsx`: メインアプリケーション
- `webapp/src/lib/api.ts`: APIクライアント
- `webapp/src/types/api.ts`: 型定義
- ローカル開発: `cd webapp && npm run dev`
- ビルド: `cd webapp && npm run build`

## 重要な注意事項

1. **CORS問題**: ローカル開発環境（localhost）からGAS APIへのアクセスはCORSエラーが発生します。完全な動作確認は本番環境（Vercel）で行ってください。

2. **GASキャッシュ**: GASをデプロイしてもレスポンスがキャッシュされることがあります。変更が反映されない場合は、数分待ってから再度確認してください。

3. **コミットアカウント**: 必ずvexum-aiアカウント（info@vexum-ai.com）でコミット・プッシュしてください。別のアカウントでコミットした場合は、上記の手順でauthorを修正してください。
