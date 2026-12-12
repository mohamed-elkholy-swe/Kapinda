export function isGoogleMapsUrl(value: string) {
  try {
    const u = new URL(value.trim());
    return u.protocol === 'https:' && !u.username && !u.password && (!u.port || u.port === '443') && (
      u.hostname === 'maps.app.goo.gl' && u.pathname.length > 1 ||
      u.hostname === 'goo.gl' && u.pathname.startsWith('/maps/') ||
      ['google.com', 'www.google.com', 'maps.google.com', 'google.com.eg', 'www.google.com.eg', 'maps.google.com.eg'].includes(u.hostname) && (u.hostname.startsWith('maps.') || u.pathname === '/maps' || u.pathname.startsWith('/maps/'))
    );
  } catch { return false; }
}
export function restaurantPinUrl(lat: number, lng: number) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(lat + ',' + lng); }

export function restaurantPinFromUrl(value: string) {
  if (!isGoogleMapsUrl(value)) return null;
  const url = new URL(value.trim());
  const pair = /^(\-?\d+(?:\.\d+)?)\s*,\s*(\-?\d+(?:\.\d+)?)$/;
  const match = url.searchParams.get('q')?.trim().match(pair)
    ?? url.searchParams.get('query')?.trim().match(pair)
    ?? url.pathname.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)(?=!|\/|$)/);
  if (!match) return null;
  const lat = Number(match[1]), lng = Number(match[2]);
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? { lat, lng, label: '' } : null;
}
export function localizedRestaurantAddress(details: { address?: string | null; addressAr?: string | null; addressEn?: string | null } | null | undefined, language: string) {
  return (language === 'ar' ? details?.addressAr : details?.addressEn)?.trim() || details?.address?.trim() || (language === 'ar' ? details?.addressEn : details?.addressAr)?.trim() || '';
}
