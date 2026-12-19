import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { androidPermission, androidPushToken, readAndroidPushPermission, usesAndroidPush } from './androidPush';
import { api, auth, firebaseApp } from './api';
import { pushChangeEvent, rememberPushPreference } from './pushPreference';

const storageKey = 'kapinda.push';
type Registration = { uid: string; token: string };
function saved(): Registration | null {
  try { return JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch { return null; }
}
let pending: Promise<unknown> = Promise.resolve();
function serialize<T>(task: () => Promise<T>): Promise<T> {
  const next = pending.then(task, task); pending = next.catch(() => { }); return next;
}
export function pushEnabled(uid: string) {
  return saved()?.uid === uid && (usesAndroidPush ? androidPermission : globalThis.Notification?.permission) === 'granted';
}
export async function pushPermission(ask = false): Promise<NotificationPermission> {
  if (usesAndroidPush) return readAndroidPushPermission(ask);
  if (!('Notification' in window)) return 'denied';
  return ask ? Notification.requestPermission() : Notification.permission;
}
export async function pushSupported() {
  if (usesAndroidPush) return Capacitor.isPluginAvailable('PushNotifications');
  if (!window.isSecureContext || !('Notification' in window) || !('serviceWorker' in navigator)) return false;
  return (await import('firebase/messaging')).isSupported();
}
async function webToken() {
  if (!firebaseApp || !import.meta.env.VITE_FIREBASE_VAPID_KEY || !import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID)
    throw new Error('إعداد الإشعارات غير مكتمل · Notification configuration is missing.');
  const { getMessaging, getToken } = await import('firebase/messaging');
  const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
  await navigator.serviceWorker.ready;
  return getToken(getMessaging(firebaseApp), { vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY, serviceWorkerRegistration: registration });
}
export function enablePush(uid: string, ask = true) {
  // Invoke the permission prompt directly from the user's click, especially on iOS.
  const permission = pushPermission(ask);
  return serialize(async () => {
    if (await permission !== 'granted') throw new Error('اسمح بالإشعارات من الإعدادات · Allow notifications in settings.');
    if (auth?.currentUser?.uid !== uid) return;
    const token = usesAndroidPush ? await androidPushToken() : await webToken();
    if (!token) throw new Error('تعذر تسجيل الجهاز · Could not register this device.');
    if (auth?.currentUser?.uid !== uid) return;
    const previous = saved();
    if (previous?.uid === uid && previous.token !== token)
      await api('/notifications/device', { method: 'DELETE', body: JSON.stringify({ token: previous.token }) }, true);
    await api('/notifications/device', { method: 'PUT', body: JSON.stringify({ token }) }, true);
    localStorage.setItem(storageKey, JSON.stringify({ uid, token }));
    rememberPushPreference(uid, 'enabled');
  });
}
export function disablePush(remember = true) {
  return serialize(async () => {
    const previous = saved();
    if (previous && auth?.currentUser?.uid === previous.uid)
      await api('/notifications/device', { method: 'DELETE', body: JSON.stringify({ token: previous.token }) }, true);
    localStorage.removeItem(storageKey);
    if (remember && auth?.currentUser) rememberPushPreference(auth.currentUser.uid, 'dismissed');
    window.dispatchEvent(new Event(pushChangeEvent));
    if (usesAndroidPush && await pushSupported()) {
      await PushNotifications.unregister();
    } else if (firebaseApp && await pushSupported()) {
      const { getMessaging, deleteToken } = await import('firebase/messaging');
      await deleteToken(getMessaging(firebaseApp));
    }
  });
}
