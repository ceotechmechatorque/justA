import { useEffect, useState } from 'react';
import { api, rupees, dateTime } from '../api.js';

export default function Customers() {
  const [items, setItems] = useState(null);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { api.customers().then(setItems).catch((e) => setError(e.message)); }, []);

  const shown = (items || []).filter((c) => !q || `${c.name} ${c.phone} ${c.email}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <div className="page-head"><h1>Customers {items && <span className="muted">({items.length})</span>}</h1></div>
      <input className="search" placeholder="Search name, mobile or email…" value={q} onChange={(e) => setQ(e.target.value)} />
      {error && <div className="alert">{error}</div>}
      {!items ? <p className="muted">Loading…</p> : shown.length === 0 ? <div className="panel empty">No customers yet. They appear here after logging in with OTP.</div> : (
        <div className="panel no-pad">
          <table className="table">
            <thead><tr><th>Name</th><th>Mobile</th><th>Email</th><th>Orders</th><th>Total spent</th><th>Joined</th><th>Last login</th></tr></thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td className="strong">{c.name || <span className="muted">—</span>}</td>
                  <td>+91 {c.phone}</td>
                  <td>{c.email || <span className="muted">—</span>}</td>
                  <td>{c.order_count}</td>
                  <td>{rupees(c.total_spent)}</td>
                  <td className="muted">{dateTime(c.created_at)}</td>
                  <td className="muted">{c.last_login_at ? dateTime(c.last_login_at) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
