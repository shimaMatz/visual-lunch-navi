import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Dimensions,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { useLocation } from '../src/hooks/useLocation';
import { useFeed } from '../src/hooks/useFeed';
import { recordNavigation } from '../src/lib/api';
import { openGoogleMapsWalkingDirections } from '../src/lib/maps';
import {
  colors,
  spacing,
  radius,
  typography,
  DISTANCE_OPTIONS,
  formatDistance,
  formatPrice,
  formatRelativeTime,
} from '../src/theme';
import type { NearbyPost } from '../src/lib/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 2;
const COLUMNS = 3;
const TILE_SIZE = (SCREEN_WIDTH - GRID_GAP * (COLUMNS + 1)) / COLUMNS;

const GENRES_LOCAL = [
  { id: 'all', label: 'すべて', emoji: '🔥' },
  { id: 'ramen', label: 'ラーメン', emoji: '🍜' },
  { id: 'curry', label: 'カレー', emoji: '🍛' },
  { id: 'sushi', label: '寿司', emoji: '🍣' },
  { id: 'pasta', label: 'パスタ', emoji: '🍝' },
  { id: 'teishoku', label: '定食', emoji: '🍱' },
  { id: 'cafe', label: 'カフェ', emoji: '☕' },
  { id: 'yakiniku', label: '焼肉', emoji: '🥩' },
  { id: 'izakaya', label: '居酒屋', emoji: '🍺' },
];

// ============================================
// PostTile
// ============================================
function PostTile({
  post,
  onPress,
}: {
  post: NearbyPost;
  onPress: (post: NearbyPost) => void;
}) {
  const hasImage = post.image_urls && post.image_urls.length > 0;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => onPress(post)}
      style={styles.tile}
    >
      {hasImage ? (
        <Image
          source={{ uri: post.image_urls[0] }}
          style={styles.tileImage}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.tileImage, { backgroundColor: '#DDD' }]}>
          <Text style={{ fontSize: 40 }}>🍽</Text>
        </View>
      )}

      {/* User badge */}
      <View style={styles.userBadge}>
        <View
          style={[
            styles.userAvatar,
            { backgroundColor: colors.primary },
          ]}
        >
          <Text style={styles.userAvatarText}>
            {post.display_name?.[0] ?? '?'}
          </Text>
        </View>
        <Text style={styles.userName} numberOfLines={1}>
          {post.display_name}
        </Text>
      </View>

      {/* Click count */}
      <View style={styles.clickBadge}>
        <Ionicons name="eye-outline" size={10} color="rgba(255,255,255,0.8)" />
        <Text style={styles.clickCount}>{post.click_count}</Text>
      </View>

      {/* Bottom gradient with dish info */}
      <View style={styles.tileGradient}>
        <Text style={styles.dishName} numberOfLines={1}>
          {post.dish_name}
        </Text>
        <Text style={styles.dishMeta}>
          {formatDistance(post.distance_meters)} · {formatPrice(post.price)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

// ============================================
// DetailSheet (Bottom Sheet)
// ============================================
function DetailSheet({
  post,
  onClose,
  onNavigate,
  onSave,
}: {
  post: NearbyPost | null;
  onClose: () => void;
  onNavigate: () => void;
  onSave: () => void;
}) {
  if (!post) return null;

  return (
    <View style={styles.sheetOverlay}>
      <TouchableOpacity
        style={styles.sheetBackdrop}
        activeOpacity={1}
        onPress={onClose}
      />
      <View style={styles.sheet}>
        <View style={styles.sheetHandle} />

        {/* Image */}
        <View style={styles.sheetImageWrap}>
          {post.image_urls?.[0] ? (
            <Image
              source={{ uri: post.image_urls[0] }}
              style={styles.sheetImage}
              resizeMode="cover"
            />
          ) : (
            <View style={[styles.sheetImage, { backgroundColor: '#DDD', justifyContent: 'center', alignItems: 'center' }]}>
              <Text style={{ fontSize: 60 }}>🍽</Text>
            </View>
          )}
        </View>

        <View style={styles.sheetContent}>
          {/* User row */}
          <View style={styles.userRow}>
            <View
              style={[styles.sheetAvatar, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.sheetAvatarText}>
                {post.display_name?.[0]}
              </Text>
            </View>
            <View>
              <Text style={styles.sheetUserName}>{post.display_name}</Text>
              <Text style={styles.sheetPosted}>
                {formatRelativeTime(post.created_at)}
              </Text>
            </View>
            <View style={styles.sheetClickPill}>
              <Ionicons name="eye-outline" size={12} color={colors.textSecondary} />
              <Text style={styles.sheetClickText}>{post.click_count}</Text>
            </View>
          </View>

          {/* Dish info */}
          <Text style={styles.sheetDish}>{post.dish_name}</Text>
          {post.caption && (
            <Text style={styles.sheetCaption}>{post.caption}</Text>
          )}

          {/* Restaurant card */}
          <View style={styles.restaurantCard}>
            <Ionicons name="location-outline" size={16} color={colors.textSecondary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.restaurantName}>{post.restaurant_name}</Text>
              <Text style={styles.restaurantMeta}>
                {formatDistance(post.distance_meters)} · {formatPrice(post.price)}
              </Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.navigateBtn}
              activeOpacity={0.85}
              onPress={onNavigate}
            >
              <Ionicons name="navigate" size={18} color="#fff" />
              <Text style={styles.navigateBtnText}>この店に行く</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn} onPress={onSave}>
              <Ionicons name="bookmark-outline" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.iconBtn}>
              <Ionicons name="share-outline" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
}

// ============================================
// FeedScreen (メイン)
// ============================================
export default function FeedScreen() {
  const { location, loading: locLoading, error: locError } = useLocation();
  const [genre, setGenre] = useState<string | null>(null);
  const [distIndex, setDistIndex] = useState(4); // default 2km
  const [selectedPost, setSelectedPost] = useState<NearbyPost | null>(null);

  const radiusMeters = DISTANCE_OPTIONS[distIndex].meters;

  const {
    posts,
    loading,
    refreshing,
    isDemoFeed,
    handleClick,
    loadMore,
    refresh,
  } = useFeed({
    location,
    genre,
    radiusMeters,
  });

  const onPostPress = useCallback(
    (post: NearbyPost) => {
      handleClick(post.id);
      setSelectedPost(post);
    },
    [handleClick]
  );

  const onNavigate = useCallback(async () => {
    if (!selectedPost || !location) return;

    await recordNavigation(selectedPost.id);

    const hasDest =
      selectedPost.dest_lat != null &&
      selectedPost.dest_lng != null &&
      !Number.isNaN(selectedPost.dest_lat) &&
      !Number.isNaN(selectedPost.dest_lng);

    await openGoogleMapsWalkingDirections(
      { lat: location.lat, lng: location.lng },
      hasDest
        ? { lat: selectedPost.dest_lat!, lng: selectedPost.dest_lng! }
        : null,
      selectedPost.restaurant_name
    );
    setSelectedPost(null);
  }, [selectedPost, location]);

  // Loading state
  if (locLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>位置情報を取得中...</Text>
      </View>
    );
  }

  if (locError) {
    return (
      <View style={styles.center}>
        <Ionicons name="location-outline" size={48} color={colors.textTertiary} />
        <Text style={styles.errorText}>{locError}</Text>
      </View>
    );
  }

  const renderHeader = () => (
    <View>
      {/* Location + Distance */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.locIcon}>
            <Ionicons name="location" size={16} color="#fff" />
          </View>
          <View>
            <Text style={styles.headerTitle}>周辺のごはん</Text>
            <Text style={styles.headerSub}>
              {DISTANCE_OPTIONS[distIndex].label}圏内 · {posts.length}件の投稿
            </Text>
          </View>
        </View>
      </View>

      {/* Distance slider */}
      <View style={styles.sliderRow}>
        <Ionicons name="globe-outline" size={14} color={colors.textTertiary} />
        <Slider
          style={{ flex: 1, height: 24 }}
          minimumValue={0}
          maximumValue={DISTANCE_OPTIONS.length - 1}
          step={1}
          value={distIndex}
          onValueChange={(v: number) => setDistIndex(Math.round(v))}
          minimumTrackTintColor={colors.primary}
          maximumTrackTintColor={colors.border}
          thumbTintColor={colors.primary}
        />
        <Text style={styles.distLabel}>
          {DISTANCE_OPTIONS[distIndex].label}
        </Text>
      </View>

      {/* Genre filter */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.genreBar}
      >
        {GENRES_LOCAL.map((g) => {
          const active = genre === null ? g.id === 'all' : genre === g.id;
          return (
            <TouchableOpacity
              key={g.id}
              onPress={() => setGenre(g.id === 'all' ? null : g.id)}
              style={[
                styles.genreChip,
                active && styles.genreChipActive,
              ]}
            >
              <Text style={{ fontSize: 13 }}>{g.emoji}</Text>
              <Text
                style={[
                  styles.genreLabel,
                  active && styles.genreLabelActive,
                ]}
              >
                {g.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Sort indicator */}
      <View style={styles.sortRow}>
        <Ionicons name="trending-up" size={12} color={colors.textHint} />
        <Text style={styles.sortText}>人気順に表示</Text>
      </View>

      {isDemoFeed ? (
        <View style={styles.demoBanner}>
          <Ionicons name="information-circle" size={16} color={colors.primary} />
          <Text style={styles.demoBannerText}>
            現在地付近に投稿がないため、デモデータ（東京・秋葉原エリア）を表示しています
          </Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        numColumns={COLUMNS}
        columnWrapperStyle={{ gap: GRID_GAP }}
        contentContainerStyle={{ gap: GRID_GAP, paddingBottom: 100 }}
        ListHeaderComponent={renderHeader}
        renderItem={({ item, index }) => (
          <PostTile post={item} onPress={onPostPress} />
        )}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={refresh}
            tintColor={colors.primary}
          />
        }
        ListFooterComponent={
          loading ? (
            <ActivityIndicator
              style={{ padding: 20 }}
              color={colors.primary}
            />
          ) : null
        }
        ListEmptyComponent={
          !loading ? (
            <View style={styles.empty}>
              <Text style={{ fontSize: 40, marginBottom: 16 }}>🍽</Text>
              <Text style={styles.emptyTitle}>
                この付近に投稿がありません
              </Text>
              <Text style={styles.emptyDesc}>
                範囲を広げるか、ジャンルを変えてみてください。{'\n'}
                初回は Supabase の SQL Editor で{' '}
                <Text style={{ fontWeight: '600' }}>004_seed_demo_posts.sql</Text>{' '}
                も実行するとデモ投稿が入ります。
              </Text>
            </View>
          ) : null
        }
      />

      {/* Detail Sheet */}
      {selectedPost && (
        <DetailSheet
          post={selectedPost}
          onClose={() => setSelectedPost(null)}
          onNavigate={onNavigate}
          onSave={() => {
            // TODO: toggleSave
          }}
        />
      )}
    </View>
  );
}

// ============================================
// Styles
// ============================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    gap: 12,
  },
  loadingText: {
    color: colors.textTertiary,
    fontSize: 14,
  },
  errorText: {
    color: colors.textSecondary,
    fontSize: 14,
    marginTop: 8,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: 56,
    paddingBottom: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  locIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    ...typography.title,
    color: colors.text,
  },
  headerSub: {
    ...typography.small,
    color: colors.textTertiary,
  },

  // Slider
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: 8,
    marginBottom: 4,
  },
  distLabel: {
    ...typography.small,
    color: colors.textTertiary,
    minWidth: 32,
    textAlign: 'right',
  },

  // Genre bar
  genreBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: 6,
  },
  genreChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  genreChipActive: {
    borderColor: 'transparent',
    backgroundColor: colors.text,
  },
  genreLabel: {
    ...typography.caption,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  genreLabelActive: {
    color: '#fff',
  },

  // Sort
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  sortText: {
    ...typography.small,
    color: colors.textHint,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.primaryLight,
    borderRadius: radius.md,
  },
  demoBannerText: {
    flex: 1,
    ...typography.caption,
    color: colors.textSecondary,
  },

  // Tile
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: '#EEE',
  },
  tileImage: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 20,
    paddingVertical: 2,
    paddingRight: 8,
    paddingLeft: 2,
  },
  userAvatar: {
    width: 18,
    height: 18,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userAvatarText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '700',
  },
  userName: {
    color: '#fff',
    fontSize: 10,
    fontWeight: '500',
    maxWidth: 60,
  },
  clickBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 10,
    paddingVertical: 2,
    paddingHorizontal: 7,
  },
  clickCount: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 10,
    fontWeight: '500',
  },
  tileGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: 28,
    paddingHorizontal: 8,
    paddingBottom: 7,
    backgroundColor: 'transparent',
    // Note: LinearGradient is better but using semi-transparent overlay for simplicity
    // Replace with expo-linear-gradient in production
  },
  dishName: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  dishMeta: {
    color: 'rgba(255,255,255,0.65)',
    fontSize: 10,
    marginTop: 1,
    textShadowColor: 'rgba(0,0,0,0.6)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },

  // Empty
  empty: {
    paddingVertical: 80,
    alignItems: 'center',
  },
  emptyTitle: {
    ...typography.title,
    color: colors.textTertiary,
  },
  emptyDesc: {
    ...typography.caption,
    color: colors.textHint,
    marginTop: 8,
  },

  // Detail Sheet
  sheetOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 100,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.overlay,
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '75%',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D4D2CC',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  sheetImageWrap: {
    height: 220,
    overflow: 'hidden',
  },
  sheetImage: {
    width: '100%',
    height: '100%',
  },
  sheetContent: {
    padding: spacing.xl,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  sheetAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetAvatarText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  sheetUserName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  sheetPosted: {
    fontSize: 11,
    color: colors.textTertiary,
  },
  sheetClickPill: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 16,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  sheetClickText: {
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '500',
  },
  sheetDish: {
    ...typography.heading,
    color: colors.text,
    marginBottom: 4,
  },
  sheetCaption: {
    ...typography.body,
    color: colors.textSecondary,
    lineHeight: 22,
    marginBottom: 14,
  },
  restaurantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceSecondary,
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  restaurantName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  restaurantMeta: {
    fontSize: 12,
    color: colors.textTertiary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  navigateBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.lg,
    paddingVertical: 15,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
  navigateBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  iconBtn: {
    width: 50,
    height: 50,
    borderRadius: radius.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
