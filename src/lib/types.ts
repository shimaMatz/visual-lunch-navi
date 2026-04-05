// ============================================
// Database Types (手動定義版)
// 本番では `npx supabase gen types typescript` で自動生成推奨
// ============================================

export interface Profile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  created_at: string;
  updated_at: string;
}

export interface Restaurant {
  id: string;
  google_place_id: string | null;
  name: string;
  address: string | null;
  phone: string | null;
  website: string | null;
  opening_hours: Record<string, unknown> | null;
  price_range: 1 | 2 | 3 | 4 | null;
  created_at: string;
  updated_at: string;
}

export interface Genre {
  id: string;
  label: string;
  emoji: string;
  sort_order: number;
}

export interface Post {
  id: string;
  user_id: string;
  restaurant_id: string;
  genre_id: string;
  dish_name: string;
  caption: string | null;
  price: number | null;
  image_urls: string[];
  video_url: string | null;
  click_count: number;
  save_count: number;
  created_at: string;
  updated_at: string;
}

// get_nearby_posts RPC の戻り値型
export interface NearbyPost {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  restaurant_id: string;
  restaurant_name: string;
  genre_id: string;
  dish_name: string;
  caption: string | null;
  price: number | null;
  image_urls: string[];
  video_url: string | null;
  click_count: number;
  save_count: number;
  distance_meters: number;
  created_at: string;
  /** 投稿位置の緯度（005 migration 適用後 / 徒歩ナビ用） */
  dest_lat?: number | null;
  /** 投稿位置の経度 */
  dest_lng?: number | null;
}

export interface Save {
  id: string;
  user_id: string;
  post_id: string;
  created_at: string;
}

export interface NavigationLog {
  id: string;
  post_id: string;
  user_id: string | null;
  navigated_at: string;
}
