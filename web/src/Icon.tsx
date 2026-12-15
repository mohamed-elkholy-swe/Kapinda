export type Name = 'inactive' | 'plus' | 'close' | 'save' | 'power' | 'clipboard' | 'alert' | 'sun' | 'moon' | 'food' | 'groceries' | 'pharmacy' | 'checkAll' | 'trash' | 'truck' | 'checkCircle' | 'gift' | 'megaphone' | 'bell' | 'home' | 'search' | 'orders' | 'user' | 'bag' | 'pin' | 'arrow' | 'filter' | 'heart' | 'clock' | 'grid' | 'chevron' | 'settings' | 'star' | 'edit' | 'lock' | 'phone' | 'logout';
const paths: Record<Name, string> = { inactive: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM5 5l14 14', plus: 'M12 5v14 M5 12h14', close: 'm6 6 12 12 M18 6 6 18', save: 'M4 4h13l3 3v13H4Z M8 4v6h8V4 M8 20v-6h8v6', power: 'M12 2v10 M6 5a9 9 0 1 0 12 0', clipboard: 'M8 5H4v16h16V5h-4 M8 3h8v5H8Z M8 13h8 M8 17h8', alert: 'M12 3 2 20h20Z M12 9v4 M12 16h.01', edit: 'M12 20h9 M16 4l4 4 M4 20l4-1 12-12a2.8 2.8 0 0 0-4-4L4 15Z', lock: 'M6 10h12v11H6Z M8 10V7a4 4 0 1 1 8 0v3 M12 14v3', phone: 'M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2a14 14 0 0 1-7-7l2-2Z', logout: 'M10 4H4v16h6 M9 12h12 m-4-4 4 4-4 4', sun: 'M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5 M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z', moon: 'M20.8 15.2A9 9 0 0 1 8.8 3.2 9.1 9.1 0 1 0 20.8 15.2Z', food: 'M4 3v6a3 3 0 0 0 6 0V3 M7 3v18 M10 3v6 M19 3c-3 1-4 5-4 9h4 M19 3v18', groceries: 'M2 3h3l3 12h11l3-9H6 M9 19a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3 M18 19a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3', pharmacy: 'M4 7h16a2 2 0 0 1 2 2v11H2V9a2 2 0 0 1 2-2Z M8 7V4h8v3 M9 13h6 M12 10v6', checkAll: 'm2 12 4 4L16 6 M9 16l2 2L22 7', trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7', truck: 'M2 4h13v13H2Z M15 8h4l3 4v5h-7 M5 19a2 2 0 1 0 4 0 2 2 0 0 0-4 0 M16 19a2 2 0 1 0 4 0 2 2 0 0 0-4 0', checkCircle: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M7 12l3 3 7-7', gift: 'M3 8h18v4H3Z M5 12v9h14v-9 M12 8v13 M12 8C3 8 6 1 9 3l3 5c8 0 6-7 3-5Z', megaphone: 'M3 10v4h5l12 5V5L8 10Z M8 14l2 6h4l-2-4', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9 M10 21h4', home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z', search: 'm21 21-5-5 M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0', orders: 'M8 4H5v17h14V4h-3 M9 2h6v4H9Z M8 11h8 M8 15h6', user: 'M20 21v-2a8 8 0 0 0-16 0v2Z M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0', bag: 'M3 7h18l-2 14H5Z M8 8V6a4 4 0 0 1 8 0v2', pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0', arrow: 'M4 12h16 m-6-6 6 6-6 6', filter: 'M3 6h18 M3 12h18 M3 18h18 M8 3v6 M16 9v6 M9 15v6', heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z', clock: 'M12 8v5l3 2 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', grid: 'M3 3h7v7H3Z M14 3h7v7h-7Z M3 14h7v7H3Z M14 14h7v7h-7Z', chevron: 'm6 9 6 6 6-6', settings: 'M4 6h16 M4 12h16 M4 18h16 M9 3v6 M15 9v6 M9 15v6', star: 'm12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z' };
const offerIcons = {
  grip: 'M9 5h.01 M15 5h.01 M9 12h.01 M15 12h.01 M9 19h.01 M15 19h.01',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z M15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  eyeOff: 'M3 3l18 18 M10 5a9 9 0 0 1 2 0c6 0 10 7 10 7a17 17 0 0 1-3 4 M6 6a18 18 0 0 0-4 6s4 7 10 7a9 9 0 0 0 4-1',
};
export type IconName = Name | keyof typeof offerIcons;
const allPaths = { ...paths, ...offerIcons };
export default function Icon({ name, size = 22, className = '' }: { name: IconName; size?: number; className?: string }) {
  return <svg
    className={className}
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  ><path d={allPaths[name]} /></svg>;
}
