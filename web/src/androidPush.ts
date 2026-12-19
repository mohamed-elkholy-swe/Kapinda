import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';

export const usesAndroidPush = Capacitor.getPlatform() === 'android';
export let androidPermission: NotificationPermission = 'default';

export async function readAndroidPushPermission(ask: boolean): Promise<NotificationPermission> {
  const { receive } = await (ask ? PushNotifications.requestPermissions() : PushNotifications.checkPermissions());
  androidPermission = receive === 'granted' || receive === 'denied' ? receive : 'default';
  return androidPermission;
}

export async function androidPushToken() {
  let accept!: (token: string) => void;
  let fail!: (reason: Error) => void;
  const error = new Error('تعذر تسجيل الجهاز للإشعارات. | Could not register this device for notifications.');
  const token = new Promise<string>((resolve, reject) => { accept = resolve; fail = reject; });
  const success = await PushNotifications.addListener('registration', ({ value }) => accept(value));
  try {
    const failure = await PushNotifications.addListener('registrationError', () => fail(error));
    const timer = setTimeout(() => fail(error), 15_000);
    try {
      void PushNotifications.register().catch(() => fail(error));
      return await token;
    } finally {
      clearTimeout(timer);
      await failure.remove();
    }
  } finally {
    await success.remove();
  }
}

export function listenForAndroidPushActions() {
  if (!usesAndroidPush) return;
  const listener = PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
    const restaurantId = notification.data?.offerRestaurantId;
    const route = new URLSearchParams({ page: 'notifications' });
    if (typeof restaurantId === 'string' && restaurantId) {
      route.set('page', 'restaurant');
      route.set('restaurant', restaurantId);
      route.set('restaurantOffers', '1');
    }
    window.location.hash = route.toString();
  });
  void listener.catch(() => {});
  return () => { void listener.then(handle => handle.remove()).catch(() => {}); };
}
