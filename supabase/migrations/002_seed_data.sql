-- ============================================
-- Seed Data for Development
-- ============================================

-- テスト用ユーザー (auth.usersは手動作成前提、profilesだけ入れる)
-- 実際にはSupabase Authでサインアップ後に自動作成するtriggerを使う

-- ジャンルは migration で INSERT 済み

-- テスト用レストラン (秋葉原周辺)
INSERT INTO public.restaurants (id, name, address, location, price_range, google_place_id) VALUES
  ('a1000000-0000-0000-0000-000000000001', '麺屋 武蔵', '東京都千代田区神田佐久間町2-18-5', ST_SetSRID(ST_MakePoint(139.7740, 35.6983), 4326)::GEOGRAPHY, 2, NULL),
  ('a1000000-0000-0000-0000-000000000002', 'カレーハウスCoCo壱番屋', '東京都千代田区外神田1-8-13', ST_SetSRID(ST_MakePoint(139.7710, 35.6985), 4326)::GEOGRAPHY, 1, NULL),
  ('a1000000-0000-0000-0000-000000000003', '築地寿司清', '東京都千代田区外神田4-4-3', ST_SetSRID(ST_MakePoint(139.7720, 35.6990), 4326)::GEOGRAPHY, 3, NULL),
  ('a1000000-0000-0000-0000-000000000004', 'ゴーゴーカレー', '東京都千代田区外神田3-10-5', ST_SetSRID(ST_MakePoint(139.7715, 35.6978), 4326)::GEOGRAPHY, 1, NULL),
  ('a1000000-0000-0000-0000-000000000005', '大戸屋', '東京都千代田区外神田1-15-1', ST_SetSRID(ST_MakePoint(139.7705, 35.6975), 4326)::GEOGRAPHY, 2, NULL),
  ('a1000000-0000-0000-0000-000000000006', '珈琲所 コメダ珈琲店', '東京都千代田区神田佐久間町1-6-5', ST_SetSRID(ST_MakePoint(139.7735, 35.6980), 4326)::GEOGRAPHY, 2, NULL),
  ('a1000000-0000-0000-0000-000000000007', '焼肉叙々苑', '東京都千代田区外神田4-6-1', ST_SetSRID(ST_MakePoint(139.7725, 35.6995), 4326)::GEOGRAPHY, 4, NULL),
  ('a1000000-0000-0000-0000-000000000008', '一蘭', '東京都千代田区外神田4-1-1', ST_SetSRID(ST_MakePoint(139.7718, 35.6988), 4326)::GEOGRAPHY, 2, NULL),
  ('a1000000-0000-0000-0000-000000000009', '松屋', '東京都千代田区外神田1-11-7', ST_SetSRID(ST_MakePoint(139.7708, 35.6982), 4326)::GEOGRAPHY, 1, NULL),
  ('a1000000-0000-0000-0000-000000000010', '丸亀製麺', '東京都千代田区外神田3-16-12', ST_SetSRID(ST_MakePoint(139.7712, 35.6992), 4326)::GEOGRAPHY, 1, NULL),
  ('a1000000-0000-0000-0000-000000000011', 'サイゼリヤ', '東京都千代田区外神田1-9-9', ST_SetSRID(ST_MakePoint(139.7702, 35.6970), 4326)::GEOGRAPHY, 1, NULL),
  ('a1000000-0000-0000-0000-000000000012', '天下一品', '東京都千代田区外神田3-8-9', ST_SetSRID(ST_MakePoint(139.7722, 35.6973), 4326)::GEOGRAPHY, 2, NULL);

-- Note: posts の seed は profiles (auth.users) が存在してから投入する
-- 開発時は Supabase Dashboard から手動でテストユーザーを作成し、
-- そのUUIDを使って以下のようにseedする:
--
-- INSERT INTO public.profiles (id, username, display_name) VALUES
--   ('<auth_user_uuid>', 'testuser1', 'テストユーザー1');
--
-- INSERT INTO public.posts (user_id, restaurant_id, genre_id, dish_name, caption, price, image_urls, click_count, location) VALUES
--   ('<auth_user_uuid>', 'a1000000-...001', 'ramen', '特製つけ麺', '麺がもちもちで最高！', 1100, ARRAY['https://...'], 342,
--    ST_SetSRID(ST_MakePoint(139.7740, 35.6983), 4326)::GEOGRAPHY);
