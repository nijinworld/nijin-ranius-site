# Ranius のサイト（ranius.nijin.co.jp）

Ranius のサイトです。2026年12月に WordPress（Xserver）から、この GitHub の置き場に移しました。住所（ranius.nijin.co.jp）は変わりません。

- **速い**：ページを前もって作っておき、そのまま返します。
- **安全**：WordPress の管理画面・プラグイン・ログイン画面がありません。
- **AI で直せる**：Claude に「研究のページに論文を1本足して」「英語のページの文を直して」と頼むと、AI が直して確認用のページを出します。

## 直し方（Ranius のみなさんへ）
1. Claude（デスクトップアプリ）で、このリポジトリを開く
2. 直したいことを、ふだんの言葉で頼む
3. AI が出した「確認用のページ」を見る
4. よければ PR を承認する → 本番（ranius.nijin.co.jp）に出ます

決まりは [CLAUDE.md](CLAUDE.md) にあります（AI はこれを読んでから直します）。

## 中身
| 場所 | 中身 |
|---|---|
| `site/` | サイトのページ・画像（このまま公開されます） |
| `nginx/` | サーバーの設定・古い住所からの転送 |
| `tools/check-site.cjs` | 公開前のチェック（リンク切れ・WordPress の残り・canonical） |
| `tools/gen-sitemap.cjs` | サイトマップ（sitemap.xml・robots.txt）を作り直す |
| `tools/preview-server.cjs` | 自分のパソコンで見る（http://localhost:8790/） |
| `tools/migrate-*.cjs` | WordPress から移したときの道具（1回だけ使ったもの） |
| `cloudbuild.yaml` | 本番（Cloud Run：nijin-ranius-site）に出す手順 |

## 引っ越しのあいだ（WordPress がまだ残っているあいだ）
WordPress に新しい記事が出たら、もう一度まるごと写せます（ドメインを Cloud Run に向けたあとは使えません）：
```
node tools/sync-from-wordpress.cjs
```
写す → 静的サイトに作り変え → サイトマップ → 点検、まで 1 回で動きます（問い合わせフォームは写したあと `node tools/cf7-to-api.cjs site 61=ranius-contact,62=ranius-contact,161=ranius-deck,162=ranius-deck` でもう一度つなぎかえる）。
