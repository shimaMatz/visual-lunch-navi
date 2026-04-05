import { useState, useEffect, useCallback, useRef } from 'react';
import { fetchNearbyPosts, recordClick } from '../lib/api';
import {
  SEED_AREA_LAT,
  SEED_AREA_LNG,
  SEED_AREA_RADIUS_METERS,
} from '../lib/feedDemo';
import {
  fetchTabelogChibaCentralNearbyPosts,
  mergePostsByDistanceThenClicks,
} from '../lib/tabelogFeed';
import type { NearbyPost } from '../lib/types';
import type { UserLocation } from './useLocation';

const PAGE_SIZE = 30;

function logRpcError(label: string, err: unknown) {
  if (err && typeof err === 'object') {
    const o = err as {
      message?: string;
      code?: string;
      details?: string;
      hint?: string;
    };
    console.error(
      label,
      o.message ?? err,
      o.code ? `code=${o.code}` : '',
      o.details ? `details=${o.details}` : '',
      o.hint ? `hint=${o.hint}` : ''
    );
  } else {
    console.error(label, err);
  }
}

type ActiveQuery = {
  lat: number;
  lng: number;
  radiusMeters: number;
  isDemo: boolean;
};

export function useFeed(params: {
  location: UserLocation | null;
  genre: string | null;
  radiusMeters: number;
}) {
  const { location, genre, radiusMeters } = params;
  const [posts, setPosts] = useState<NearbyPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isDemoFeed, setIsDemoFeed] = useState(false);
  /** Supabase RPC の page_offset のみ（食べログマージ分は含めない） */
  const rpcOffsetRef = useRef(0);
  const activeQueryRef = useRef<ActiveQuery | null>(null);

  const fetchPosts = useCallback(
    async (reset: boolean = false) => {
      if (!location) return;

      const offset = reset ? 0 : rpcOffsetRef.current;
      if (!reset && !hasMore) return;

      try {
        if (reset) setRefreshing(true);
        else setLoading(true);

        let lat = location.lat;
        let lng = location.lng;
        let radius = radiusMeters;
        let isDemo = false;

        if (!reset && activeQueryRef.current) {
          lat = activeQueryRef.current.lat;
          lng = activeQueryRef.current.lng;
          radius = activeQueryRef.current.radiusMeters;
          isDemo = activeQueryRef.current.isDemo;
        }

        let data: NearbyPost[] = [];
        try {
          data = await fetchNearbyPosts({
            lat,
            lng,
            radiusMeters: radius,
            genreFilter: genre,
            limit: PAGE_SIZE,
            offset,
          });
        } catch (e) {
          logRpcError('[Feed] get_nearby_posts（現在地）失敗:', e);
          data = [];
        }

        if (reset && data.length === 0) {
          try {
            const demoData = await fetchNearbyPosts({
              lat: SEED_AREA_LAT,
              lng: SEED_AREA_LNG,
              radiusMeters: SEED_AREA_RADIUS_METERS,
              genreFilter: genre,
              limit: PAGE_SIZE,
              offset: 0,
            });
            if (demoData.length > 0) {
              data = demoData;
              lat = SEED_AREA_LAT;
              lng = SEED_AREA_LNG;
              radius = SEED_AREA_RADIUS_METERS;
              isDemo = true;
            }
          } catch (e) {
            logRpcError('[Feed] get_nearby_posts（デモエリア）失敗:', e);
          }
        }

        const rpcBatchLen = data.length;

        // 実際の GPS と UI の半径で判定（デモ時でも lat/lng は端末の現在地のまま）
        if (reset) {
          try {
            const tabelogPosts = await fetchTabelogChibaCentralNearbyPosts({
              userLat: location.lat,
              userLng: location.lng,
              radiusMeters,
              genreFilter: genre,
            });
            if (tabelogPosts.length > 0) {
              data = mergePostsByDistanceThenClicks(data, tabelogPosts);
            }
          } catch (e) {
            console.warn('Tabelog merge skipped:', e);
          }
        }

        if (reset) {
          activeQueryRef.current = {
            lat,
            lng,
            radiusMeters: radius,
            isDemo,
          };
          setIsDemoFeed(isDemo);
          setPosts(data);
          rpcOffsetRef.current = rpcBatchLen;
        } else {
          setPosts((prev) => [...prev, ...data]);
          rpcOffsetRef.current = offset + rpcBatchLen;
        }

        setHasMore(rpcBatchLen === PAGE_SIZE);
      } catch (err) {
        console.error('Feed fetch error:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [location, genre, radiusMeters, hasMore]
  );

  useEffect(() => {
    if (location) {
      activeQueryRef.current = null;
      fetchPosts(true);
    }
  }, [location?.lat, location?.lng, genre, radiusMeters]);

  const handleClick = useCallback(
    async (postId: string, userId?: string) => {
      setPosts((prev) =>
        prev
          .map((p) =>
            p.id === postId ? { ...p, click_count: p.click_count + 1 } : p
          )
          .sort((a, b) => b.click_count - a.click_count)
      );

      try {
        await recordClick(postId, userId);
      } catch (err) {
        console.warn('Click record failed:', err);
      }
    },
    []
  );

  const loadMore = useCallback(() => {
    if (!loading && hasMore) {
      fetchPosts(false);
    }
  }, [fetchPosts, loading, hasMore]);

  const refresh = useCallback(() => {
    fetchPosts(true);
  }, [fetchPosts]);

  return {
    posts,
    loading,
    refreshing,
    hasMore,
    isDemoFeed,
    handleClick,
    loadMore,
    refresh,
  };
}
