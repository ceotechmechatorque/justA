import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, rupees, dateTime } from '../api.js';
import { StatusPill } from '../components.jsx';

export default function Dashboard() {
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api.stats().then(setS).catch((e) => setError(e.message)); }, []);

  if (error) return <div className="alert">{error}</div>;
  if (!s) return <p className="muted">Loading…</p>;
  return (
    <>
      <div className="page-head"><h1>Dashboard</h1><Link to="/products/new" className="btn btn-black">+ Add Product</Link></div>
      <div className="stats">
        <div className="stat"><span>Revenue</span><b>{rupees(s.revenue)}</b></div>
        <div className="stat"><span>Orders</span><b>{s.orders}</b><small>{s.pending_orders} awaiting confirmation</small></div>
        <div className="stat"><span>Products</span><b>{s.products}</b><small>{s.active_products} live on store</small></div>
        <div className="stat"><span>Customers</span><b>{s.customers}</b><small>{s.units_in_stock} units in stock</small></div>
        <Link to="/custom-orders" className="stat"><span>Custom tees in production</span><b>{s.custom_in_production}</b><small>View custom T-shirt orders →</small></Link>
      </div>
      <div className="two-col">
        <div className="panel">
          <div className="panel-head"><h3>Recent orders</h3><Link to="/orders" className="link">View all</Link></div>
          {s.recent_orders.length === 0 ? <p className="muted">No orders yet.</p> : (
            <table className="table"><tbody>
              {s.recent_orders.map((o) => (
                <tr key={o.id}>
                  <td><Link to={`/orders/${o.id}`} className="link">{o.order_number}</Link><div className="muted small">{dateTime(o.created_at)}</div></td>
                  <td>{o.customer_name}</td>
                  <td>{rupees(o.total)}</td>
                  <td><StatusPill status={o.status} /></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
        <div className="panel">
          <div className="panel-head"><h3>Low stock (3 or fewer)</h3></div>
          {s.low_stock.length === 0 ? <p className="muted">All sizes are well stocked.</p> : (
            <table className="table"><tbody>
              {s.low_stock.map((v, i) => (
                <tr key={i}>
                  <td><Link to={`/products/${v.id}`} className="link">{v.title}</Link></td>
                  <td>Size {v.size}</td>
                  <td><span className={v.stock === 0 ? 'red' : 'orange'}>{v.stock === 0 ? 'Sold out' : `${v.stock} left`}</span></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
      </div>
    </>
  );
}
