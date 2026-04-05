import { Linking, Platform } from 'react-native';

/** アプリ未インストール時・Expo Go 等のフォールバック用 */
export function buildGoogleWalkingDirectionsUrl(params: {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
}): string {
  const { originLat, originLng, destLat, destLng } = params;
  const q = new URLSearchParams({
    api: '1',
    origin: `${originLat},${originLng}`,
    destination: `${destLat},${destLng}`,
    travelmode: 'walking',
  });
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

export function buildGoogleWalkingDirectionsUrlByName(params: {
  originLat: number;
  originLng: number;
  destinationName: string;
}): string {
  const { originLat, originLng, destinationName } = params;
  const q = new URLSearchParams({
    api: '1',
    origin: `${originLat},${originLng}`,
    destination: destinationName,
    travelmode: 'walking',
  });
  return `https://www.google.com/maps/dir/?${q.toString()}`;
}

function iosGoogleMapsAppUrl(params: {
  originLat: number;
  originLng: number;
  destLat?: number;
  destLng?: number;
  destinationName: string;
}): string {
  const saddr = `${params.originLat},${params.originLng}`;
  const daddr =
    params.destLat != null && params.destLng != null
      ? `${params.destLat},${params.destLng}`
      : encodeURIComponent(params.destinationName);
  return `comgooglemaps://?saddr=${saddr}&daddr=${daddr}&directionsmode=walking`;
}

/** Android: Google マップアプリ専用 intent（未インストール時はブラウザフォールバック） */
function androidGoogleMapsIntentUrl(webFallback: string, query: string): string {
  const encodedFallback = encodeURIComponent(webFallback);
  return `intent://www.google.com/maps/dir/?${query}#Intent;scheme=https;package=com.google.android.apps.maps;S.browser_fallback_url=${encodedFallback};end`;
}

/**
 * Google マップ**アプリ**で現在地からの徒歩ルートを開く。
 * アプリが無い・Expo Go で canOpenURL が使えない場合は HTTPS にフォールバック。
 */
export async function openGoogleMapsWalkingDirections(
  origin: { lat: number; lng: number },
  destCoords: { lat: number; lng: number } | null,
  destinationName: string
): Promise<void> {
  const webUrl = destCoords
    ? buildGoogleWalkingDirectionsUrl({
        originLat: origin.lat,
        originLng: origin.lng,
        destLat: destCoords.lat,
        destLng: destCoords.lng,
      })
    : buildGoogleWalkingDirectionsUrlByName({
        originLat: origin.lat,
        originLng: origin.lng,
        destinationName,
      });

  if (Platform.OS === 'ios') {
    const appUrl = iosGoogleMapsAppUrl({
      originLat: origin.lat,
      originLng: origin.lng,
      destLat: destCoords?.lat,
      destLng: destCoords?.lng,
      destinationName,
    });
    try {
      const supported = await Linking.canOpenURL(appUrl);
      if (supported) {
        await Linking.openURL(appUrl);
        return;
      }
    } catch {
      /* canOpenURL 不可環境 */
    }
    await Linking.openURL(webUrl);
    return;
  }

  if (Platform.OS === 'android') {
    const originStr = `${origin.lat},${origin.lng}`;
    const query =
      destCoords != null
        ? `api=1&origin=${originStr}&destination=${destCoords.lat},${destCoords.lng}&travelmode=walking`
        : `api=1&origin=${originStr}&destination=${encodeURIComponent(destinationName)}&travelmode=walking`;
    const intentUrl = androidGoogleMapsIntentUrl(webUrl, query);
    try {
      await Linking.openURL(intentUrl);
    } catch {
      await Linking.openURL(webUrl);
    }
    return;
  }

  await Linking.openURL(webUrl);
}
