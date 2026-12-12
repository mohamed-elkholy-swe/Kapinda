import { useEffect, useRef, useState } from 'react';
import { api, auth } from './api';

const endpoint = '/account/me/orders/favorites';

export default function useOrderFavorites(uid: string) {
  const [value, setValue] = useState<{ uid: string; ids: string[]; ready: boolean }>({ uid, ids: [], ready: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const version = useRef(0);
  const saving = useRef(false);
  const current = (request: number) => request === version.current && auth?.currentUser?.uid === uid;

  async function reload() {
    if (!uid || saving.current || auth?.currentUser?.uid !== uid) return;
    const request = ++version.current;
    try {
      const ids = await api<string[]>(endpoint, {}, true);
      if (current(request)) {
        setValue({ uid, ids, ready: true });
        setError(false);
      }
    } catch {
      if (current(request)) setError(true);
    }
  }

  useEffect(() => {
    saving.current = false;
    setBusy(false);
    setError(false);
    setValue({ uid, ids: [], ready: false });
    void reload();
    return () => { version.current++; };
  }, [uid]);

  async function toggle(id: string) {
    if (value.uid !== uid || !value.ready || saving.current || auth?.currentUser?.uid !== uid) return;
    const request = ++version.current;
    saving.current = true;
    setBusy(true);
    setError(false);
    try {
      const ids = await api<string[]>(`${endpoint}/${encodeURIComponent(id)}?saved=${!value.ids.includes(id)}`, { method: 'PUT' }, true);
      if (current(request)) setValue({ uid, ids, ready: true });
    } catch {
      if (current(request)) setError(true);
    } finally {
      if (request === version.current) {
        saving.current = false;
        setBusy(false);
      }
    }
  }

  return { favorites: value.uid === uid ? value.ids : [], busy: busy || value.uid !== uid || !value.ready, error, toggle, reload };
}
