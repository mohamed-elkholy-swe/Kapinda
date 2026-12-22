import { Capacitor, registerPlugin } from '@capacitor/core';

export type LocationFailure = 'disabled' | 'denied' | 'unavailable';

export class LocationRequestError extends Error {
  constructor(readonly reason: LocationFailure) {
    super(reason);
  }
}

const locationSettings = registerPlugin<{
  isEnabled(): Promise<{ enabled: boolean }>;
  open(options: { appPermissions: boolean }): Promise<void>;
}>('LocationSettings');

export function hasAndroidLocationSettings() {
  return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('LocationSettings');
}

export function openAndroidLocationSettings(reason: 'disabled' | 'denied') {
  return locationSettings.open({ appPermissions: reason === 'denied' });
}

function readPosition(geolocation: Geolocation, options: PositionOptions) {
  return new Promise<GeolocationCoordinates>((resolve, reject) => {
    geolocation.getCurrentPosition(
      ({ coords }) => resolve(coords),
      error => reject(new LocationRequestError(error.code === 1 ? 'denied' : 'unavailable')),
      options,
    );
  });
}

export async function getCurrentLocation(signal: AbortSignal) {
  if (hasAndroidLocationSettings()) {
    const settings = await locationSettings.isEnabled().catch(() => undefined);
    if (settings?.enabled === false) throw new LocationRequestError('disabled');
  }
  signal.throwIfAborted();
  const geolocation = navigator.geolocation;
  if (!geolocation) throw new LocationRequestError('unavailable');

  try {
    return await readPosition(geolocation, { enableHighAccuracy: true, timeout: 10000 });
  } catch (error) {
    if (!(error instanceof LocationRequestError) || error.reason !== 'unavailable') throw error;
    signal.throwIfAborted();
    return readPosition(geolocation, { enableHighAccuracy: false, timeout: 6000, maximumAge: 30000 });
  }
}
