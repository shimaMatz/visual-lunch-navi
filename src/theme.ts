export const colors = {
  primary: '#FF6B35',
  primaryLight: 'rgba(255, 107, 53, 0.12)',
  primaryShadow: 'rgba(255, 107, 53, 0.35)',

  background: '#FAFAF8',
  surface: '#FFFFFF',
  surfaceSecondary: '#F5F4F0',

  text: '#1A1918',
  textSecondary: '#6B6960',
  textTertiary: '#8A8780',
  textHint: '#B5B2AA',

  border: '#E0DED8',
  borderLight: 'rgba(0, 0, 0, 0.05)',

  rating: '#FFD700',
  success: '#4CAF50',
  danger: '#E53935',

  overlay: 'rgba(0, 0, 0, 0.5)',
  overlayLight: 'rgba(0, 0, 0, 0.45)',

  dark: '#141413',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 32,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 14,
  xl: 20,
  pill: 999,
} as const;

export const typography = {
  heading: {
    fontSize: 22,
    fontWeight: '700' as const,
  },
  title: {
    fontSize: 15,
    fontWeight: '700' as const,
  },
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
  },
  small: {
    fontSize: 10,
    fontWeight: '400' as const,
  },
} as const;

/** 距離スライダーのラベル (index → label & meters) */
export const DISTANCE_OPTIONS = [
  { label: '300m', meters: 300 },
  { label: '500m', meters: 500 },
  { label: '1km', meters: 1000 },
  { label: '1.5km', meters: 1500 },
  { label: '2km', meters: 2000 },
  { label: '3km', meters: 3000 },
  { label: '5km', meters: 5000 },
  { label: '7km', meters: 7000 },
  { label: '10km', meters: 10000 },
  { label: '15km', meters: 15000 },
  { label: '全域', meters: 50000 },
] as const;

/** 距離をフレンドリーな文字列に変換 */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `徒歩${Math.round(meters / 80)}分`;
  return `${(meters / 1000).toFixed(1)}km`;
}

/** 価格を表示用に変換 */
export function formatPrice(yen: number | null): string {
  if (!yen) return '';
  return `¥${yen.toLocaleString()}`;
}

/** 投稿日時を相対表示に変換 */
export function formatRelativeTime(isoDate: string): string {
  const diff = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'たった今';
  if (minutes < 60) return `${minutes}分前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}時間前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}日前`;
  return new Date(isoDate).toLocaleDateString('ja-JP');
}
