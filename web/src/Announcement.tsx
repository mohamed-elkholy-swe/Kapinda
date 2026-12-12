import { useState } from 'react';
import Icon from './Icon';
import type { Translate } from './Orders';

export default function Announcement({ message, title, t }: { message: string; title?: string; t: Translate }) {
  const [paused, setPaused] = useState(false);
  if (!message.trim()) return null;
  return <aside className={`home-announcement ${title ? 'critical-announcement' : paused ? 'paused' : ''}`} role="status">
    <Icon name={title ? 'clock' : 'bell'} size={20} />
    {title ? <div className="critical-announcement-copy"><strong>{title}</strong><p>{message}</p></div> : <>
      <div className="announcement-window"><span>{message}</span></div>
      <button
        type="button"
        className="announcement-pause"
        onClick={() => setPaused(v => !v)}
        aria-label={paused ? t('استئناف الإعلان', 'Resume announcement') : t('إيقاف الإعلان مؤقتاً', 'Pause announcement')}
      >{paused ? '▶' : 'Ⅱ'}</button>
    </>}
  </aside>;
}
