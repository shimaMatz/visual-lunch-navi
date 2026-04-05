-- ============================================
-- Visual Lunch Navi - Supabase Schema
-- ============================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================
-- 1. profiles (ユーザープロフィール)
-- ============================================
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_profiles_username ON public.profiles(username);

-- ============================================
-- 2. restaurants (店舗マスタ)
-- ============================================
CREATE TABLE public.restaurants (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  google_place_id TEXT UNIQUE,
  name TEXT NOT NULL,
  address TEXT,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  phone TEXT,
  website TEXT,
  opening_hours JSONB,
  price_range SMALLINT CHECK (price_range BETWEEN 1 AND 4),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_restaurants_location ON public.restaurants USING GIST(location);
CREATE INDEX idx_restaurants_google_place_id ON public.restaurants(google_place_id);

-- ============================================
-- 3. genres (料理ジャンルマスタ)
-- ============================================
CREATE TABLE public.genres (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  emoji TEXT NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0
);

INSERT INTO public.genres (id, label, emoji, sort_order) VALUES
  ('ramen', 'ラーメン', '🍜', 1),
  ('curry', 'カレー', '🍛', 2),
  ('sushi', '寿司', '🍣', 3),
  ('pasta', 'パスタ', '🍝', 4),
  ('teishoku', '定食', '🍱', 5),
  ('cafe', 'カフェ', '☕', 6),
  ('yakiniku', '焼肉', '🥩', 7),
  ('izakaya', '居酒屋', '🍺', 8),
  ('chinese', '中華', '🥟', 9),
  ('udon', 'うどん・そば', '🍜', 10),
  ('other', 'その他', '🍽', 99);

-- ============================================
-- 4. posts (料理投稿 - メインテーブル)
-- ============================================
CREATE TABLE public.posts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
  genre_id TEXT NOT NULL REFERENCES public.genres(id),
  dish_name TEXT NOT NULL,
  caption TEXT,
  price INTEGER, -- 円単位
  image_urls TEXT[] NOT NULL DEFAULT '{}',
  video_url TEXT,
  click_count INTEGER NOT NULL DEFAULT 0,
  save_count INTEGER NOT NULL DEFAULT 0,
  location GEOGRAPHY(POINT, 4326) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_posts_location ON public.posts USING GIST(location);
CREATE INDEX idx_posts_genre ON public.posts(genre_id);
CREATE INDEX idx_posts_restaurant ON public.posts(restaurant_id);
CREATE INDEX idx_posts_user ON public.posts(user_id);
CREATE INDEX idx_posts_click_count ON public.posts(click_count DESC);
CREATE INDEX idx_posts_created_at ON public.posts(created_at DESC);

-- 複合インデックス: ジャンル × クリック数 (フィード取得の主要クエリ)
CREATE INDEX idx_posts_genre_clicks ON public.posts(genre_id, click_count DESC);

-- ============================================
-- 5. post_clicks (クリックログ / 重複防止)
-- ============================================
CREATE TABLE public.post_clicks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  session_id TEXT, -- 未ログインユーザー用
  clicked_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_post_clicks_post ON public.post_clicks(post_id);
CREATE INDEX idx_post_clicks_user ON public.post_clicks(user_id);

-- ============================================
-- 6. saves (保存済み)
-- ============================================
CREATE TABLE public.saves (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(user_id, post_id)
);

CREATE INDEX idx_saves_user ON public.saves(user_id);

-- ============================================
-- 7. navigation_logs (ナビ起動ログ)
-- ============================================
CREATE TABLE public.navigation_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  navigated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ============================================
-- Functions
-- ============================================

-- 周辺の投稿を取得 (クリック数順)
CREATE OR REPLACE FUNCTION public.get_nearby_posts(
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  radius_meters INTEGER DEFAULT 2000,
  genre_filter TEXT DEFAULT NULL,
  page_limit INTEGER DEFAULT 30,
  page_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
  id UUID,
  user_id UUID,
  username TEXT,
  display_name TEXT,
  avatar_url TEXT,
  restaurant_id UUID,
  restaurant_name TEXT,
  genre_id TEXT,
  dish_name TEXT,
  caption TEXT,
  price INTEGER,
  image_urls TEXT[],
  video_url TEXT,
  click_count INTEGER,
  save_count INTEGER,
  distance_meters DOUBLE PRECISION,
  created_at TIMESTAMPTZ
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    p.id,
    p.user_id,
    pr.username,
    pr.display_name,
    pr.avatar_url,
    p.restaurant_id,
    r.name AS restaurant_name,
    p.genre_id,
    p.dish_name,
    p.caption,
    p.price,
    p.image_urls,
    p.video_url,
    p.click_count,
    p.save_count,
    ST_Distance(
      p.location,
      ST_SetSRID(ST_MakePoint(lng, lat), 4326)::GEOGRAPHY
    ) AS distance_meters,
    p.created_at
  FROM public.posts p
  JOIN public.profiles pr ON pr.id = p.user_id
  JOIN public.restaurants r ON r.id = p.restaurant_id
  WHERE ST_DWithin(
    p.location,
    ST_SetSRID(ST_MakePoint(lng, lat), 4326)::GEOGRAPHY,
    radius_meters
  )
  AND (genre_filter IS NULL OR p.genre_id = genre_filter)
  ORDER BY p.click_count DESC, p.created_at DESC
  LIMIT page_limit
  OFFSET page_offset;
END;
$$ LANGUAGE plpgsql STABLE;

-- クリック数インクリメント (atomic)
CREATE OR REPLACE FUNCTION public.increment_click_count(post_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE public.posts
  SET click_count = click_count + 1,
      updated_at = now()
  WHERE id = post_id;
END;
$$ LANGUAGE plpgsql VOLATILE;

-- ============================================
-- Row Level Security (RLS)
-- ============================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.navigation_logs ENABLE ROW LEVEL SECURITY;

-- profiles
CREATE POLICY "profiles_select_all" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id);

-- restaurants (誰でも読み取り可、認証ユーザーが追加可)
CREATE POLICY "restaurants_select_all" ON public.restaurants FOR SELECT USING (true);
CREATE POLICY "restaurants_insert_auth" ON public.restaurants FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- genres (全員読み取り可)
CREATE POLICY "genres_select_all" ON public.genres FOR SELECT USING (true);

-- posts (誰でも読み取り可、投稿者のみ更新/削除)
CREATE POLICY "posts_select_all" ON public.posts FOR SELECT USING (true);
CREATE POLICY "posts_insert_auth" ON public.posts FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "posts_update_own" ON public.posts FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "posts_delete_own" ON public.posts FOR DELETE USING (auth.uid() = user_id);

-- click_count更新はRPC経由なのでservice_roleで実行
-- post_clicks
CREATE POLICY "post_clicks_insert_all" ON public.post_clicks FOR INSERT WITH CHECK (true);
CREATE POLICY "post_clicks_select_own" ON public.post_clicks FOR SELECT USING (auth.uid() = user_id);

-- saves
CREATE POLICY "saves_select_own" ON public.saves FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "saves_insert_own" ON public.saves FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "saves_delete_own" ON public.saves FOR DELETE USING (auth.uid() = user_id);

-- navigation_logs
CREATE POLICY "nav_logs_insert_all" ON public.navigation_logs FOR INSERT WITH CHECK (true);

-- ============================================
-- Storage bucket for food photos
-- ============================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('food-photos', 'food-photos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "food_photos_select_all" ON storage.objects
  FOR SELECT USING (bucket_id = 'food-photos');

CREATE POLICY "food_photos_insert_auth" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'food-photos'
    AND auth.role() = 'authenticated'
  );

CREATE POLICY "food_photos_delete_own" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'food-photos'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );
