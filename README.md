# ビジュアルランチナビ 🍜

**「写真で選んで、ワンタップで行く」** — Instagram風UIで周辺の料理写真を閲覧し、ワンタップで店までナビゲーションするアプリ

## アーキテクチャ

```
┌─────────────────────────────────────────────┐
│  Expo (React Native) — iOS / Android / Web  │
│                                             │
│  ┌─────────┐ ┌─────────┐ ┌──────────────┐  │
│  │ Feed    │ │ Map     │ │ Post Create  │  │
│  │ (Grid)  │ │ (v2)   │ │ (Camera/Lib) │  │
│  └────┬────┘ └────┬────┘ └──────┬───────┘  │
│       └───────────┼─────────────┘           │
│                   │                         │
│         src/lib/api.ts (API層)              │
│                   │                         │
└───────────────────┼─────────────────────────┘
                    │ HTTPS
┌───────────────────┼─────────────────────────┐
│  Supabase（クラウド）                        │
│                                             │
│  ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │ Auth     │ │ PostGIS  │ │ Storage    │  │
│  │ (Email/  │ │ DB       │ │ (写真)     │  │
│  │  Google) │ │          │ │            │  │
│  └──────────┘ └──────────┘ └────────────┘  │
│                                             │
│  ┌──────────────────────────────────────┐   │
│  │ RPC: get_nearby_posts()             │   │
│  │  → PostGIS ST_DWithin で距離フィルタ  │   │
│  │  → click_count DESC でソート         │   │
│  └──────────────────────────────────────┘   │
│                                             │
│  RLS (Row Level Security) 全テーブル有効    │
└─────────────────────────────────────────────┘
```

[Supabase](https://supabase.com) のホスト型バックエンド（Auth / PostGIS / Storage）。実機・シミュレータとも同じ HTTPS エンドポイントを向けばよいです。

## DB設計 (ER図)

```
profiles ─┐
           ├──< posts >──┬── restaurants
genres ────┘              │
                          ├──< post_clicks
                          ├──< saves
                          └──< navigation_logs
```

### 主要テーブル

| テーブル | 役割 |
|---------|------|
| `profiles` | ユーザー情報（auth.usersと1:1） |
| `restaurants` | 店舗マスタ（PostGIS POINT付き） |
| `genres` | 料理ジャンルマスタ |
| `posts` | **料理投稿（メイン）** — 1料理 = 1レコード。同じ店から複数投稿OK |
| `post_clicks` | クリックログ（人気順ソートの根拠） |
| `saves` | ユーザーの保存済み投稿 |
| `navigation_logs` | 「この店に行く」タップのログ |

### 核となるクエリ：`get_nearby_posts()`

```sql
-- 現在地から半径N m以内の投稿を、クリック数降順で返す
SELECT p.*, pr.username, r.name AS restaurant_name,
       ST_Distance(p.location, ST_MakePoint(lng, lat)::GEOGRAPHY) AS distance_meters
FROM posts p
JOIN profiles pr ON pr.id = p.user_id
JOIN restaurants r ON r.id = p.restaurant_id
WHERE ST_DWithin(p.location, ST_MakePoint(lng, lat)::GEOGRAPHY, radius_meters)
  AND (genre_filter IS NULL OR p.genre_id = genre_filter)
ORDER BY p.click_count DESC, p.created_at DESC
LIMIT 30 OFFSET 0;
```

## セットアップ手順

### 1. Supabase プロジェクト（クラウド）

1. [supabase.com](https://supabase.com) でプロジェクトを作成する
2. **Project Settings → Database** で PostGIS が有効か確認する（有効でなければ拡張をオン）
3. **SQL Editor** で、リポジトリのマイグレーションを**上から順に**実行する:

```bash
supabase/migrations/001_initial_schema.sql    # テーブル + RLS + RPC
supabase/migrations/002_seed_data.sql         # テスト用レストランデータ
supabase/migrations/003_auth_trigger.sql      # サインアップ時の profile 自動作成
supabase/migrations/004_seed_demo_posts.sql   # デモ投稿 + クリック RPC 修正（フィード表示用）
supabase/migrations/005_get_nearby_posts_dest_coords.sql  # RPC に dest_lat/lng（徒歩ナビ用）
```

4. **Project Settings → API** から **Project URL** と **anon public** キーをコピーし、`.env` に貼る（下記）

### 2. アプリのローカル開発環境

```bash
# リポジトリクローン
git clone <repo-url>
cd visual-lunch-navi

# 依存インストール
npm install

# 環境変数設定
cp .env.example .env
# .env を編集: EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY（Dashboard の API 画面）

# 開発サーバー起動
npx expo start
```

### 3. 実機テスト

```bash
# iOSシミュレーター
npx expo start --ios

# Androidエミュレーター
npx expo start --android

# Expo Go アプリ（実機）
npx expo start
# → QRコードをスキャン
```

### 4. テストユーザー作成

Supabase Dashboard の **Authentication → Users** から手動でユーザーを作成するか、アプリのプロフィール画面からサインアップ。

サインアップ時に `003_auth_trigger.sql` のトリガーが自動で `profiles` レコードを作成します。

## ディレクトリ構成

```
visual-lunch-navi/
├── app/                    # Expo Router ページ
│   ├── _layout.tsx         # タブナビゲーション
│   ├── index.tsx           # メインフィード（写真グリッド）
│   ├── map.tsx             # マップビュー (v2)
│   ├── post.tsx            # 投稿作成
│   ├── saved.tsx           # 保存済み
│   └── profile.tsx         # マイページ
├── src/
│   ├── hooks/
│   │   ├── useLocation.ts  # GPS取得
│   │   └── useFeed.ts      # フィード取得 + クリック管理
│   ├── lib/
│   │   ├── supabase.ts     # Supabase client
│   │   ├── api.ts          # 全API呼び出し集約
│   │   └── types.ts        # TypeScript型定義
│   └── theme.ts            # デザイントークン
├── supabase/
│   └── migrations/           # クラウド SQL Editor に貼り付けて実行する SQL
│       ├── 001_initial_schema.sql
│       ├── 002_seed_data.sql
│       ├── 003_auth_trigger.sql
│       ├── 004_seed_demo_posts.sql
│       └── 005_get_nearby_posts_dest_coords.sql
├── .env.example
├── app.json
├── package.json
└── tsconfig.json
```

## 開発ロードマップ

### MVP (v1) — 今ここ
- [x] DB設計 (PostGIS + Supabase)
- [x] 料理写真フィード（クリック数順）
- [x] ジャンルフィルター
- [x] 距離スライダー
- [x] 詳細シート + 「この店に行く」ナビ
- [ ] Auth（メール / Google / Apple）
- [ ] 写真投稿フロー
- [ ] 保存済み機能

### v2
- [ ] マップビュー（react-native-maps）
- [ ] 動画投稿対応
- [ ] LINEシェア + 友達との投票機能
- [ ] プッシュ通知（新しい投稿）

### v3
- [ ] AIレコメンド（閲覧履歴ベース）
- [ ] Google Places API 連携（店舗情報自動補完）
- [ ] 予約連携（ホットペッパーAPI）

## コスト見積もり（Supabase Free Tier）

| リソース | Free枠 | 想定使用量 (初期) |
|---------|--------|-----------------|
| Database | 500MB | ~50MB |
| Storage | 1GB | ~200MB |
| Auth | 50,000 MAU | ~100 |
| Edge Functions | 500K invocations | ~10K |
| Bandwidth | 5GB | ~1GB |

**初期は Free Tier で十分なことが多い**です。ユーザーが増えたら Pro ($25/月) などの検討。
