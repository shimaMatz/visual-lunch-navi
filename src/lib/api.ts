import { supabase } from './supabase';
import type { NearbyPost, Genre, Profile } from './types';

// ============================================
// Posts
// ============================================

/** 周辺の投稿を取得（クリック数順） */
export async function fetchNearbyPosts(params: {
  lat: number;
  lng: number;
  radiusMeters?: number;
  genreFilter?: string | null;
  limit?: number;
  offset?: number;
}): Promise<NearbyPost[]> {
  const { data, error } = await supabase.rpc('get_nearby_posts', {
    lat: params.lat,
    lng: params.lng,
    radius_meters: params.radiusMeters ?? 2000,
    genre_filter: params.genreFilter ?? null,
    page_limit: params.limit ?? 30,
    page_offset: params.offset ?? 0,
  });

  if (error) throw error;
  return (data as NearbyPost[]) ?? [];
}

/** クリック数をインクリメント */
export async function recordClick(postId: string, userId?: string): Promise<void> {
  if (postId.startsWith('tabelog:')) return;

  // クリックログ記録
  await supabase.from('post_clicks').insert({
    post_id: postId,
    user_id: userId ?? null,
    session_id: userId ? null : `anon_${Date.now()}`,
  });

  // カウンターインクリメント (RPC)
  const { error } = await supabase.rpc('increment_click_count', {
    post_id: postId,
  });
  if (error) console.warn('click increment failed:', error);
}

/** ナビ起動ログ */
export async function recordNavigation(postId: string, userId?: string): Promise<void> {
  if (postId.startsWith('tabelog:')) return;

  await supabase.from('navigation_logs').insert({
    post_id: postId,
    user_id: userId ?? null,
  });
}

// ============================================
// Genres
// ============================================

export async function fetchGenres(): Promise<Genre[]> {
  const { data, error } = await supabase
    .from('genres')
    .select('*')
    .order('sort_order');

  if (error) throw error;
  return data ?? [];
}

// ============================================
// Posts - Create
// ============================================

export async function createPost(params: {
  userId: string;
  restaurantId: string;
  genreId: string;
  dishName: string;
  caption?: string;
  price?: number;
  imageUrls: string[];
  lat: number;
  lng: number;
}): Promise<string> {
  const { data, error } = await supabase
    .from('posts')
    .insert({
      user_id: params.userId,
      restaurant_id: params.restaurantId,
      genre_id: params.genreId,
      dish_name: params.dishName,
      caption: params.caption ?? null,
      price: params.price ?? null,
      image_urls: params.imageUrls,
      // PostGIS POINT は supabase-js では直接扱えないので、
      // location カラムに ST_MakePoint を使う SQL関数を別途作る必要あり
      // ここでは一旦 restaurant の location を使うワークアラウンド
      location: `SRID=4326;POINT(${params.lng} ${params.lat})`,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

// ============================================
// Image Upload
// ============================================

export async function uploadFoodPhoto(
  userId: string,
  uri: string,
  fileName: string
): Promise<string> {
  const response = await fetch(uri);
  const blob = await response.blob();

  const filePath = `${userId}/${Date.now()}_${fileName}`;

  const { error } = await supabase.storage
    .from('food-photos')
    .upload(filePath, blob, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (error) throw error;

  const { data } = supabase.storage
    .from('food-photos')
    .getPublicUrl(filePath);

  return data.publicUrl;
}

// ============================================
// Saves
// ============================================

export async function toggleSave(postId: string, userId: string): Promise<boolean> {
  // 既存チェック
  const { data: existing } = await supabase
    .from('saves')
    .select('id')
    .eq('user_id', userId)
    .eq('post_id', postId)
    .maybeSingle();

  if (existing) {
    await supabase.from('saves').delete().eq('id', existing.id);
    return false; // unsaved
  } else {
    await supabase.from('saves').insert({ user_id: userId, post_id: postId });
    return true; // saved
  }
}

export async function fetchSavedPosts(userId: string): Promise<NearbyPost[]> {
  const { data, error } = await supabase
    .from('saves')
    .select(`
      post_id,
      posts (
        id, user_id, restaurant_id, genre_id, dish_name, caption,
        price, image_urls, video_url, click_count, save_count, created_at,
        profiles!posts_user_id_fkey ( username, display_name, avatar_url ),
        restaurants!posts_restaurant_id_fkey ( name )
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;

  // フラットな NearbyPost 形式に変換
  return (data ?? []).map((s: any) => {
    const p = s.posts;
    return {
      id: p.id,
      user_id: p.user_id,
      username: p.profiles.username,
      display_name: p.profiles.display_name,
      avatar_url: p.profiles.avatar_url,
      restaurant_id: p.restaurant_id,
      restaurant_name: p.restaurants.name,
      genre_id: p.genre_id,
      dish_name: p.dish_name,
      caption: p.caption,
      price: p.price,
      image_urls: p.image_urls,
      video_url: p.video_url,
      click_count: p.click_count,
      save_count: p.save_count,
      distance_meters: 0,
      created_at: p.created_at,
    };
  });
}

// ============================================
// Restaurants
// ============================================

export async function searchRestaurants(query: string): Promise<Array<{
  id: string;
  name: string;
  address: string | null;
}>> {
  const { data, error } = await supabase
    .from('restaurants')
    .select('id, name, address')
    .ilike('name', `%${query}%`)
    .limit(10);

  if (error) throw error;
  return data ?? [];
}

export async function createRestaurant(params: {
  name: string;
  address?: string;
  lat: number;
  lng: number;
  googlePlaceId?: string;
}): Promise<string> {
  const { data, error } = await supabase
    .from('restaurants')
    .insert({
      name: params.name,
      address: params.address ?? null,
      location: `SRID=4326;POINT(${params.lng} ${params.lat})`,
      google_place_id: params.googlePlaceId ?? null,
    })
    .select('id')
    .single();

  if (error) throw error;
  return data.id;
}

// ============================================
// Auth
// ============================================

export async function getCurrentProfile(): Promise<Profile | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (error) return null;
  return data;
}
