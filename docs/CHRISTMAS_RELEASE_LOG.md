# AINA TERMINAL CHRISTMAS RELEASE LOG

## Phase 1 — 調査・保全・移植仕様（2026-12-09）

- 現行 `main` の基準コミットを `08aa58647b66d8b01157c712e85f429ccc241cd0` として固定。
- GitHubバックアップブランチ `backup/pre-christmas-release-20261209` を作成。
- 開発ブランチ `feature/christmas-release-20261225` を作成。`main` と本番Netlifyには未反映。
- 引き継ぎZIPのSHA256 `ACCFA5BB3D5A5D90CB957D8AD481E9B1D0F4A301FB9F260627F7F383A75B5126` を照合。
- 指定資料 `00_README.md` / `02_FEATURE_INVENTORY.md` / `09_LIGHTWEIGHT_IMPLEMENTATION_PLAN.md` / `10_KNOWN_ISSUES.md` / `08_REUSABLE_CODE/README.md` を確認し、DNA・Memory・AI Link・Import/Export仕様も確認。

### 固定した境界

- 公開テンダーは既存の `x-items.js`・Netlify Blobs・管理APIを継続利用する。
- 個人資料は `aina-terminal-local-v1` のIndexedDBだけに置き、公開APIへ送信しない。
- RHYTHMのUI/CSS/A-B制作機能、認証、共有DB、Notion同期は移植しない。
- 同名による自動統合や、インポート時の未指定資料削除は行わない。

## Phase 2–5 — 最小縦線（実装中）

### 変更ファイル

- `rhythm-core/shelf-core.js` — ID・差分・マージ用コアのコピー。
- `rhythm-core/workspace-storage.js` — 原本画像付きIndexedDB保存コアのコピー。TERMINAL専用ストアを作るため、ブラウザ公開をファクトリー形式へ調整。
- `terminal-workspace.js` — 個人資料アダプター。Character DNA、Creative Memory、AI Link、JSONバックアップ/復元、画像検査・保存を担当。
- `index.html` / `styles.css` — MY ARCHIVE入口とゲームUIに沿ったローカル資料画面を追加。

### 実装上の安全策

- `AinaStorage.create({name:'aina-terminal-local-v1',legacy:null})` を明示使用。
- PNG/JPEG/WebPのみ、1原本3MiBまで。SVG・外部URL・一時blob URLの保存は許可しない。
- JSON取込は追加／更新／重複候補／警告を表示し、確認ボタンまで保存しない。
- バックアップ復元は既存作品を削除せず、同一IDのみマージする。

## 未解決・試験待ち

- 実ブラウザでのIndexedDB保存・再読込・容量不足・別タブ競合。
- PC/スマホの画面確認。
- ChatGPTへの画像ドラッグ&ドロップは、ブラウザ間の制限があるため実機確認が必要。保存ボタンを代替経路として用意。
- 別ブラウザへのバックアップ復元と、AIが返すJSONの実取込。

## デプロイ状態

- 本番デプロイは未実施。公開はユーザーの明示指示後のみ行う。
