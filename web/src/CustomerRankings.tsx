import { useEffect, useState } from 'react';
import { api } from './api';
import type { Translate } from './Orders';

type RankingPage = {
  customers: { uid: string; displayName: string | null; email: string; deliveredOrders: number }[];
  hasNext: boolean;
};

export default function CustomerRankings({ t, onOpenUser }: { t: Translate; onOpenUser: (uid: string) => void }) {
  const [ascending, setAscending] = useState(false);
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<RankingPage>();
  const [error, setError] = useState('');
  const number = new Intl.NumberFormat(t('ar-EG', 'en-EG'));

  useEffect(() => {
    let active = true;
    api<RankingPage>(`/admin/users/customer-rankings?ascending=${ascending}&page=${page}`, {}, true)
      .then(data => {
        if (active) setResult(data);
      })
      .catch(err => {
        if (active) setError((err as Error).message);
      });
    return () => { active = false; };
  }, [ascending, page]);

  function goToPage(next: number) {
    setResult(undefined);
    setError('');
    setPage(next);
  }

  return <section className="panel customer-rankings">
    <div className="managed-list-toolbar">
      <div>
        <h2>{t('ترتيب العملاء حسب الطلبات المُسلّمة', 'Customers ranked by delivered orders')}</h2>
        <p className="muted">{t('كل الفترات', 'All time')}</p>
      </div>
      <label>{t('الترتيب', 'Sort order')} <select value={ascending ? 'asc' : 'desc'} onChange={event => {
        goToPage(0);
        setAscending(event.target.value === 'asc');
      }}>
        <option value="desc">{t('الأكثر أولًا', 'Most first')}</option>
        <option value="asc">{t('الأقل أولًا', 'Fewest first')}</option>
      </select></label>
    </div>
    {error ? <p className="alert" role="alert">{error}</p> : !result
      ? <p role="status">{t('جاري تحميل ترتيب العملاء…', 'Loading customer rankings…')}</p>
      : !result.customers.length ? <p className="muted">{t('لا يوجد عملاء في هذه الصفحة.', 'No customers on this page.')}</p>
        : <table>
          <thead><tr>
            <th scope="col">{t('العميل', 'Customer')}</th>
            <th scope="col">{t('الطلبات المُسلّمة', 'Delivered orders')}</th>
          </tr></thead>
          <tbody>{result.customers.map(customer => <tr key={customer.uid}>
            <td><button type="button" className="text-button ranking-user-link" onClick={() => onOpenUser(customer.uid)}><strong><bdi>{customer.displayName || customer.email || t('بدون اسم', 'Unnamed account')}</bdi></strong></button>
              {customer.displayName && customer.email && <small><bdi>{customer.email}</bdi></small>}</td>
            <td>{number.format(customer.deliveredOrders)}</td>
          </tr>)}</tbody>
        </table>}
    {(page > 0 || result?.hasNext) && <div className="button-row" role="navigation" aria-label={t('صفحات ترتيب العملاء', 'Customer ranking pages')}>
      <button type="button" disabled={page === 0 || (!result && !error)} onClick={() => goToPage(page - 1)}>{t('السابق', 'Previous')}</button>
      <span>{t('صفحة', 'Page')} {number.format(page + 1)}</span>
      <button type="button" disabled={!result?.hasNext} onClick={() => goToPage(page + 1)}>{t('التالي', 'Next')}</button>
    </div>}
  </section>;
}
