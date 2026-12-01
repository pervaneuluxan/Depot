import { Link } from 'react-router';
import { formatPrice } from '../../utils/format';
import { useTitle } from '../../utils/hooks';
import { getProducts, getSummary } from '../api';
import { formatDateTime, LoadFailed, Loading, PageHead, Status } from '../ui';
import { useLoad } from '../useLoad';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function Overview() {
  useTitle('Overview');
  const summary = useLoad(getSummary, []);
  const products = useLoad(getProducts, []);

  if (summary.error) return <LoadFailed error={summary.error} onRetry={summary.reload} />;
  if (!summary.data) return <Loading />;

  const { orders, messages, recentOrders, recentMessages } = summary.data;
  const lowStock = (products.data ?? []).filter((p) => p.stock <= 2).sort((a, b) => a.stock - b.stock);

  return (
    <>
      <PageHead
        title="Overview"
        lead={`${plural(orders.total, 'order')} so far, ${formatPrice(orders.revenue)} in sales (cancelled orders not counted).`}
      />

      <div className="ad-columns">
        <section className="ad-panel" aria-labelledby="ov-orders">
          <div className="ad-panel-head">
            <h2 id="ov-orders" className="ad-heading">
              {orders.awaiting > 0 ? `${plural(orders.awaiting, 'order')} to confirm` : 'No new orders'}
            </h2>
            <Link to="/admin/orders" className="ad-link">
              All orders
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="ad-hint">Orders placed at checkout will show up here.</p>
          ) : (
            <ul className="ad-rows">
              {recentOrders.map((order) => (
                <li key={order.id}>
                  <Link to={`/admin/orders#order-${order.id}`} className="ad-row-link">
                    <span>
                      <strong>
                        {order.customer.firstName} {order.customer.lastName}
                      </strong>
                      <span className="ad-hint">
                        No. {order.id}, {formatDateTime(order.createdAt)}
                      </span>
                    </span>
                    <span className="ad-row-end">
                      <span className="ad-num">{formatPrice(order.total)}</span>
                      <Status status={order.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ad-panel" aria-labelledby="ov-messages">
          <div className="ad-panel-head">
            <h2 id="ov-messages" className="ad-heading">
              {messages.unread > 0 ? `${plural(messages.unread, 'unread message')}` : 'No unread messages'}
            </h2>
            <Link to="/admin/messages" className="ad-link">
              All messages
            </Link>
          </div>
          {recentMessages.length === 0 ? (
            <p className="ad-hint">Offers and questions sent from the Visit page arrive here.</p>
          ) : (
            <ul className="ad-rows">
              {recentMessages.map((m) => (
                <li key={m.id}>
                  <Link to="/admin/messages" className="ad-row-link">
                    <span>
                      <strong>{m.name}</strong>
                      <span className="ad-hint ad-clamp">{m.message}</span>
                    </span>
                    <span className="ad-hint">{formatDateTime(m.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ad-panel ad-panel--wide" aria-labelledby="ov-stock">
          <div className="ad-panel-head">
            <h2 id="ov-stock" className="ad-heading">
              {lowStock.length > 0 ? 'Running low' : 'Stock is fine'}
            </h2>
            <Link to="/admin/products/new" className="ad-link">
              Add product
            </Link>
          </div>
          {lowStock.length === 0 ? (
            <p className="ad-hint">Every piece has at least three in stock.</p>
          ) : (
            <ul className="ad-rows">
              {lowStock.map((p) => (
                <li key={p.id}>
                  <Link to={`/admin/products/${p.id}`} className="ad-row-link">
                    <span className="ad-row-product">
                      {p.featured && <img src={p.featured} alt="" width="40" height="40" />}
                      <strong>{p.title}</strong>
                    </span>
                    <span className={p.stock === 0 ? 'ad-stock ad-stock--out' : 'ad-stock'}>
                      {p.stock === 0 ? 'Sold out' : `${p.stock} left`}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
