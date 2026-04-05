-- get_nearby_posts に目的地座標を追加（Google マップ徒歩ルート用）
-- 戻り型（RETURNS TABLE）が変わるため、既存関数を一度 DROP してから作り直す必要がある
DROP FUNCTION IF EXISTS public.get_nearby_posts(
  double precision,
  double precision,
  integer,
  text,
  integer,
  integer
);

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
  created_at TIMESTAMPTZ,
  dest_lat DOUBLE PRECISION,
  dest_lng DOUBLE PRECISION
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
    p.created_at,
    ST_Y(p.location::geometry)::double precision AS dest_lat,
    ST_X(p.location::geometry)::double precision AS dest_lng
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

-- Supabase: DROP 後は実行権限が消えることがあるため付け直す
GRANT EXECUTE ON FUNCTION public.get_nearby_posts(
  double precision,
  double precision,
  integer,
  text,
  integer,
  integer
) TO anon, authenticated, service_role;
