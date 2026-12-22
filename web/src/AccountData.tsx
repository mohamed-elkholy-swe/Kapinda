import { useEffect, useState } from 'react';
import { api } from './api';
import type { Translate } from './Orders';

type Props = {
  view: 'privacy' | 'delete-account';
  t: Translate;
  signedIn: boolean;
  accountReady: boolean;
  onContinue: () => void;
  onDeleteAccount: () => void;
};

export default function AccountData({ view, t, signedIn, accountReady, onContinue, onDeleteAccount }: Props) {
  const [supportPhone, setSupportPhone] = useState('');
  useEffect(() => {
    const request = new AbortController();
    api<{ supportPhone: string }>('/settings', { signal: request.signal })
      .then(settings => setSupportPhone(settings.supportPhone || ''))
      .catch(() => {});
    return () => request.abort();
  }, []);

  const deleting = view === 'delete-account';
  const supportNumber = supportPhone.replace(/[^+0-9]/g, '');

  return <section className="page" aria-labelledby="account-data-title">
    <h1 id="account-data-title">{deleting
      ? t('حذف حساب كابيندا', 'Delete your Kapinda account')
      : t('سياسة خصوصية كابيندا', 'Kapinda privacy policy')}</h1>
    <div className="panel form">
      {deleting ? <>
        <p>{t(
          'سجّل الدخول هنا برقم الموبايل المرتبط بحسابك. افتح حسابي، ثم اختر حذف الحساب وأكّد الحذف.',
          'Sign in here with the mobile number on your account. Open My account, choose Delete account, and confirm.',
        )}</p>
        <p>{t(
          'يُحذف ملفك الشخصي ومفضلاتك وأماكنك المحفوظة، ويتوقف إرسال الإشعارات إلى أجهزتك المسجّلة. تحتفظ كابيندا بسجلات الطلبات. حذف الحساب نهائي.',
          'Deletion removes your profile, favorites, and saved locations and stops push notifications to your registered devices. Kapinda retains order records. Account deletion is permanent.',
        )}</p>
        <button type="button" className="primary" disabled={signedIn && !accountReady} onClick={onContinue}>
          {signedIn ? t('افتح حسابي', 'Open My account') : t('سجّل الدخول لحذف الحساب', 'Sign in to delete account')}
        </button>
      </> : <>
        <h2>{t('البيانات التي تستخدمها كابيندا', 'Information Kapinda uses')}</h2>
        <p>{t(
          'تستخدم كابيندا رقم موبايلك للتحقق من تسجيل الدخول عبر الرسائل النصية. نخزّن بيانات حسابك والطلبات والعناوين التي تحفظها. نستخدم موقع جهازك عند اختيار الموقع الحالي، ونستخدم الموقع الذي تختاره لحساب التوصيل وتنفيذ طلبك. عند تفعيل الإشعارات، نسجّل معرّف جهازك لإرسالها.',
          'Kapinda uses your mobile number to verify sign-in by SMS. We store your account details, orders, and saved locations. We use your device location when you choose Current location and use the delivery point you select to quote and fulfill your order. If you enable push notifications, we register your device to send them.',
        )}</p>
        <h2>{t('مشاركة البيانات', 'Who receives information')}</h2>
        <p>{t(
          'تتلقى المتاجر ومندوبي التوصيل البيانات اللازمة لتنفيذ الطلبات. تستخدم كابيندا مزوّدي الاستضافة والرسائل النصية والتحقق والإشعارات والخرائط والمسارات لتشغيل الخدمة. قد يظهر تقييمك أو تعليقك واسم حسابك في تقييمات المتجر.',
          'Stores and couriers receive the details needed to fulfill orders. Kapinda uses hosting, SMS, authentication, notification, map and routing providers to operate the service. Your rating or review and account name may appear in a store’s reviews.',
        )}</p>
        <h2>{t('حذف الحساب والاحتفاظ بالبيانات', 'Account deletion and retention')}</h2>
        <p>{t(
          'يمكنك حذف ملفك الشخصي ومفضلاتك وأماكنك المحفوظة من حسابك. تحتفظ كابيندا بسجلات الطلبات. تواصل معنا للاستفسار عن البيانات المرتبطة بحسابك.',
          'You can delete your profile, favorites, and saved locations from your account. Kapinda retains order records. Contact us about information associated with your account.',
        )}</p>
        <button type="button" className="text-button" onClick={onDeleteAccount}>{t('حذف الحساب', 'Delete account')}</button>
      </>}
      {supportNumber && <p>
        {deleting
          ? t('لو لم يعد رقم موبايلك متاحًا، تواصل مع دعم كابيندا لطلب الحذف.', 'If you no longer have access to your mobile number, contact Kapinda support to request deletion.')
          : t('للاستفسار عن الخصوصية، تواصل مع دعم كابيندا.', 'For privacy questions, contact Kapinda support.')}{' '}
        <a href={`tel:${supportNumber}`}><bdi>{supportPhone}</bdi></a>
      </p>}
    </div>
  </section>;
}
