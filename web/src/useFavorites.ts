import { useEffect, useRef, useState } from 'react';
import { api, auth } from './api';
export default function useFavorites(uid?: string) {
  const [value, setValue] = useState<{ uid?: string; ids: string[] }>({ uid, ids: [] }), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const version = useRef(0);
  useEffect(() => {    
const request = ++version.current; setValue({ uid, ids: [] }); setError(''); if (!uid) return;
    api<string[]>('/account/me/favorites', {}, true).then(ids => { if (version.current === request && auth?.currentUser?.uid === uid) setValue({ uid, ids }) }).catch(() => { if (version.current === request) setError('Could not load favorites / تعذر تحميل المفضلة') });
    return () => { version.current++ };
  }, [uid]);
  async function toggle(id: string) {    
if (!uid || busy || auth?.currentUser?.uid !== uid) return; const request = version.current; setBusy(true); setError('');
    try {
      const ids = await api<string[]>(`/account/me/favorites/${encodeURIComponent(id)}?saved=${!value.ids.includes(id)}`, { method: 'PUT' }, true);
      if (request === version.current && auth?.currentUser?.uid === uid) setValue({ uid, ids })
    }
    catch { if (request === version.current) setError('Could not save favorite / تعذر حفظ المفضلة') }
    finally { setBusy(false) }
  }
  return { favorites: value.uid === uid ? value.ids : [], toggle, error, busy };
}
