import { supabase, supabaseAnonKey } from './supabase';
import type { NearbyPost } from './types';

/** 食べログリストの基準点（Edge Function と同じ概算座標） */
export const CHIBA_TABELOG_ANCHOR = { lat: 35.607814, lng: 140.117253 };

/** 現在地がこの距離（m）以内のときだけ食べログを取りにいく */
const MAX_DISTANCE_FROM_ANCHOR_M = 15_000;

export interface TabelogParsed {
  rst_id: string;
  url: string;
  name: string;
  station_distance_m: number;
  rating: number;
  genre_text: string;
  image_url: string | null;
  lunch_budget_raw: string | null;
  pickup_title: string | null;
  dest_lat: number;
  dest_lng: number;
}

interface TabelogFnResponse {
  source?: string;
  anchor?: { lat: number; lng: number };
  restaurants?: TabelogParsed[];
  error?: string;
}

function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const φ1 = (a.lat * Math.PI) / 180;
  const φ2 = (b.lat * Math.PI) / 180;
  const Δφ = ((b.lat - a.lat) * Math.PI) / 180;
  const Δλ = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
  return R * c;
}

/** 食べログのジャンル文言をアプリの genre_id に寄せる */
export function mapTabelogGenreToAppId(text: string): string {
  const t = text.toLowerCase();
  if (/ラーメン|つけ麺|中華そば|中華蕎麦|油そば|まぜそば/.test(t)) return 'ramen';
  if (/カレー/.test(t)) return 'curry';
  if (/寿司|すし/.test(t)) return 'sushi';
  if (/イタリアン|パスタ|ピザ|フレンチ|洋食|鉄板焼/.test(t)) return 'pasta';
  if (/焼肉|ホルモン|しゃぶしゃぶ|ステーキ/.test(t)) return 'yakiniku';
  if (/居酒屋|ダイニングバー/.test(t)) return 'izakaya';
  if (/バー/.test(t) && !/ダイニングバー/.test(t)) return 'izakaya';
  if (/カフェ|喫茶|コーヒー/.test(t)) return 'cafe';
  if (/定食|食堂|丼|とんかつ|ハンバーグ|ハンバーガー|アメリカ料理/.test(t)) {
    return 'teishoku';
  }
  return 'teishoku';
}

function matchesGenreFilter(
  genreText: string,
  filter: string | null | undefined
): boolean {
  if (filter == null || filter === 'all') return true;
  const segments = genreText.split(/[、,]/).map((s) => s.trim()).filter(Boolean);
  if (segments.some((p) => mapTabelogGenreToAppId(p) === filter)) return true;
  return mapTabelogGenreToAppId(genreText) === filter;
}

function parseLunchPriceYen(raw: string | null): number | null {
  if (!raw) return null;
  const nums = raw.match(/[\d,]+/g);
  if (!nums?.length) return null;
  const values = nums.map((n) => parseInt(n.replace(/,/g, ''), 10)).filter(
    (x) => !Number.isNaN(x)
  );
  if (!values.length) return null;
  if (raw.includes('～') && values.length >= 2) {
    return Math.round((values[0] + values[1]) / 2);
  }
  return values[0];
}

function toNearbyPost(
  r: TabelogParsed,
  userLat: number,
  userLng: number
): NearbyPost {
  const dest = { lat: r.dest_lat, lng: r.dest_lng };
  const destDist = haversineMeters({ lat: userLat, lng: userLng }, dest);
  /** 駅基準点から店までの距離 + ユーザー〜基準点（三角不等式の上界） */
  const upperBoundMeters =
    haversineMeters(
      { lat: userLat, lng: userLng },
      CHIBA_TABELOG_ANCHOR
    ) + r.station_distance_m;
  const distance_meters = Math.round(Math.min(destDist, upperBoundMeters));
  const dish = r.pickup_title || r.name;
  const caption =
    (r.genre_text ? `${r.genre_text} · ` : '') +
    `千葉中央駅から約${r.station_distance_m}m（食べログ掲載）`;

  return {
    id: `tabelog:${r.rst_id}`,
    user_id: 'tabelog',
    username: 'tabelog',
    display_name: '食べログ',
    avatar_url: null,
    restaurant_id: `tabelog:${r.rst_id}`,
    restaurant_name: r.name,
    genre_id: mapTabelogGenreToAppId(r.genre_text || r.name),
    dish_name: dish,
    caption,
    price: parseLunchPriceYen(r.lunch_budget_raw),
    image_urls: r.image_url ? [r.image_url] : [],
    video_url: null,
    click_count: Math.round(r.rating * 100),
    save_count: 0,
    distance_meters,
    created_at: new Date().toISOString(),
    dest_lat: r.dest_lat,
    dest_lng: r.dest_lng,
  };
}

/**
 * 千葉中央エリア付近にいるときだけ Edge Function 経由で食べログ一覧を取得し、
 * NearbyPost 化して半径・ジャンルで絞る。
 */
export async function fetchTabelogChibaCentralNearbyPosts(params: {
  userLat: number;
  userLng: number;
  radiusMeters: number;
  genreFilter: string | null | undefined;
}): Promise<NearbyPost[]> {
  const { userLat, userLng, radiusMeters, genreFilter } = params;

  const fromAnchor = haversineMeters(
    { lat: userLat, lng: userLng },
    CHIBA_TABELOG_ANCHOR
  );
  if (fromAnchor > MAX_DISTANCE_FROM_ANCHOR_M) return [];

  // 期限切れのユーザ JWT が付くと 401 になるため、公開用 Function では anon を明示する
  const { data, error } = await supabase.functions.invoke<TabelogFnResponse>(
    'tabelog-chiba-central-lunch',
    {
      body: {},
      headers: {
        Authorization: `Bearer ${supabaseAnonKey}`,
        apikey: supabaseAnonKey,
      },
    }
  );

  if (error) {
    console.warn(
      'Tabelog function invoke:',
      error.message,
      'context:',
      (error as { context?: unknown }).context
    );
    return [];
  }

  const payload = data;
  if (payload && typeof payload === 'object' && 'error' in payload && payload.error) {
    console.warn('Tabelog function body error:', payload);
    return [];
  }
  if (!payload?.restaurants?.length) {
    console.warn('Tabelog: no restaurants in response', payload);
    return [];
  }

  return payload.restaurants
    .filter((r) => matchesGenreFilter(r.genre_text, genreFilter))
    .filter((r) => {
      const upper =
        haversineMeters(
          { lat: userLat, lng: userLng },
          CHIBA_TABELOG_ANCHOR
        ) + r.station_distance_m;
      const destDist = haversineMeters(
        { lat: userLat, lng: userLng },
        { lat: r.dest_lat, lng: r.dest_lng }
      );
      return destDist <= radiusMeters || upper <= radiusMeters;
    })
    .map((r) => toNearbyPost(r, userLat, userLng));
}

export function mergePostsByDistanceThenClicks(
  a: NearbyPost[],
  b: NearbyPost[]
): NearbyPost[] {
  const seen = new Set<string>();
  const merged: NearbyPost[] = [];
  for (const p of [...a, ...b]) {
    if (seen.has(p.id)) continue;
    seen.add(p.id);
    merged.push(p);
  }
  merged.sort((x, y) => {
    const d = x.distance_meters - y.distance_meters;
    if (d !== 0) return d;
    return y.click_count - x.click_count;
  });
  return merged;
}
