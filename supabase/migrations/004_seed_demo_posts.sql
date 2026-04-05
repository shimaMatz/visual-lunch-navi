-- ============================================
-- デモ投稿（フィード表示用）+ クリック RPC の修正
-- ============================================
-- 002 でレストランのみ入っていると posts が 0 件のままになるため、
-- 秋葉原シード付近の投稿を追加します。
--
-- auth.users への INSERT はホスト型 Supabase で権限により失敗することがあります。
-- その場合は Dashboard → Authentication でユーザーを1件作成し、
-- その UUID を demo_user_id に置き換えて profiles / posts 部分だけ実行してください。

-- 匿名ユーザーからのクリック更新を許可（元の RPC は RLS で UPDATE 不可だった）
CREATE OR REPLACE FUNCTION public.increment_click_count(post_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.posts
  SET click_count = click_count + 1,
      updated_at = now()
  WHERE id = post_id;
END;
$$;

-- デモ用ユーザー（固定 UUID）
DO $$
DECLARE
  demo_uid uuid := 'a1111111-1111-1111-1111-111111111111';
  inst_id uuid;
BEGIN
  SELECT id INTO inst_id FROM auth.instances LIMIT 1;
  IF inst_id IS NULL THEN
    inst_id := '00000000-0000-0000-0000-000000000000'::uuid;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = demo_uid) THEN
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at
    ) VALUES (
      inst_id,
      demo_uid,
      'authenticated',
      'authenticated',
      'demo-feed@visual-lunch-navi.invalid',
      extensions.crypt('unused-demo', extensions.gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{}',
      now(),
      now()
    );
  END IF;
END $$;

INSERT INTO public.profiles (id, username, display_name)
VALUES (
  'a1111111-1111-1111-1111-111111111111',
  'demo_chef',
  'デモシェフ'
)
ON CONFLICT (id) DO UPDATE SET
  username = EXCLUDED.username,
  display_name = EXCLUDED.display_name;

INSERT INTO public.posts (
  id,
  user_id,
  restaurant_id,
  genre_id,
  dish_name,
  caption,
  price,
  image_urls,
  click_count,
  location
) VALUES
  (
    'c1000000-0000-0000-0000-000000000001',
    'a1111111-1111-1111-1111-111111111111',
    'a1000000-0000-0000-0000-000000000001',
    'ramen',
    '特製つけ麺',
    '麺がもちもち',
    1100,
    ARRAY['https://images.unsplash.com/photo-1569718212165-3a8278d5f624?w=800']::text[],
    342,
    ST_SetSRID(ST_MakePoint(139.7740, 35.6983), 4326)::geography
  ),
  (
    'c1000000-0000-0000-0000-000000000002',
    'a1111111-1111-1111-1111-111111111111',
    'a1000000-0000-0000-0000-000000000008',
    'ramen',
    '天然とんこつ',
    'スープ完飲',
    980,
    ARRAY['https://images.unsplash.com/photo-1591814468924-caf88d1232e0?w=800']::text[],
    280,
    ST_SetSRID(ST_MakePoint(139.7718, 35.6988), 4326)::geography
  ),
  (
    'c1000000-0000-0000-0000-000000000003',
    'a1111111-1111-1111-1111-111111111111',
    'a1000000-0000-0000-0000-000000000002',
    'curry',
    'チキンカレー大盛り',
    '甘口で子どもにも',
    750,
    ARRAY['https://images.unsplash.com/photo-1585937421612-70a008356f36?w=800']::text[],
    156,
    ST_SetSRID(ST_MakePoint(139.7710, 35.6985), 4326)::geography
  ),
  (
    'c1000000-0000-0000-0000-000000000004',
    'a1111111-1111-1111-1111-111111111111',
    'a1000000-0000-0000-0000-000000000003',
    'sushi',
    '上にぎり',
    'ネタが厚い',
    3200,
    ARRAY['https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=800']::text[],
    201,
    ST_SetSRID(ST_MakePoint(139.7720, 35.6990), 4326)::geography
  ),
  (
    'c1000000-0000-0000-0000-000000000005',
    'a1111111-1111-1111-1111-111111111111',
    'a1000000-0000-0000-0000-000000000006',
    'cafe',
    'シロノワール',
    '休憩にぴったり',
    650,
    ARRAY['https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800']::text[],
    89,
    ST_SetSRID(ST_MakePoint(139.7735, 35.6980), 4326)::geography
  ),
  (
    'c1000000-0000-0000-0000-000000000006',
    'a1111111-1111-1111-1111-111111111111',
    'a1000000-0000-0000-0000-000000000007',
    'yakiniku',
    'カルビ盛り',
    'ランチお得',
    1800,
    ARRAY['https://images.unsplash.com/photo-1594041680534-e8c8cdebd659?w=800']::text[],
    412,
    ST_SetSRID(ST_MakePoint(139.7725, 35.6995), 4326)::geography
  )
ON CONFLICT (id) DO NOTHING;
