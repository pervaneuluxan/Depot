import { useEffect, useState } from 'react';
import { useLocation, useOutletContext } from 'react-router';
import { useToast } from '../../context/ToastContext';
import { formatPrice } from '../../utils/format';
import { useTitle } from '../../utils/hooks';
import { errorMessage, getOrders, setOrderStatus } from '../api';
import { formatDateTime, LoadFailed, Loading, PageHead, Status, statusLabel } from '../ui';
import { useLoad } from '../useLoad';

const STATUSES = ['new', 'confirmed', 'shipped', 'completed', 'cancelled'];
// What an order can move to next. Cancelled is final.
const NEXT = {
  new: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['completed', 'cancelled'],
  completed: ['cancelled'],
  cancelled: [],
};
const ACTION_LABELS = {
  confirmed: 'Confirm order',
  shipped: 'Mark as shipped',
  completed: 'Mark as completed',
  cancelled: 'Cancel order',
};

export default function Orders() {
  useTitle('Orders');
  const { data, error, reload, setData } = useLoad(getOrders, []);
  const [filter, setFilter] = useState('all');
  const { hash } = useLocation();
  const openId = Number(hash.replace('#order-', '')) || null;

  useEffect(() => {
    if (openId && data) document.getElementById(`order-${openId}`)?.scrollIntoView({ block: 'start' });
  }, [openId, data]);

  const counts = Object.fromEntries(STATUSES.map((s) => [s, (data ?? []).filter((o) => o.status === s).length]));
  const orders = (data ?? []).filter((o) => filter === 'all' || o.status === filter);
  const replace = (order) => setData((list) => list.map((o) => (o.id === order.id ? order : o)));

  return (
    <>
      <PageHead title="Orders" lead="Orders from checkout. Customers pay on delivery, so confirm each one by phone or email." />

      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <div className="ad-tabs" role="group" aria-label="Show orders">
            {['all', ...STATUSES].map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={filter === s}
                onClick={() => setFilter(s)}
              >
                {s === 'all' ? 'All' : statusLabel(s)}
                <span className="ad-hint">{s === 'all' ? data.length : counts[s]}</span>
              </button>
            ))}
          </div>

          {orders.length === 0 ? (
            <p className="ad-state">
              {data.length === 0 ? 'No orders yet. They’ll appear here as soon as someone checks out.' : 'No orders with this status.'}
            </p>
          ) : (
            <ul className="ad-orders">
              {orders.map((order) => (
                <OrderRow key={order.id} order={order} open={order.id === openId} onChange={replace} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  );
}

function OrderRow({ order, open, onChange }) {
  const { notify } = useToast();
  const { refreshCounts } = useOutletContext();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { customer } = order;
  const count = order.items.reduce((n, i) => n + i.qty, 0);

  const move = async (status) => {
    if (
      status === 'cancelled' &&
      !window.confirm(`Cancel order ${order.id}? The pieces go back into stock, and a cancelled order can’t be reopened.`)
    ) {
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { data } = await setOrderStatus(order.id, status);
      onChange(data);
      refreshCounts();
      notify(`Order ${order.id}: ${statusLabel(status).toLowerCase()}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li id={`order-${order.id}`}>
      <details className="ad-order" open={open}>
        <summary>
          <span className="ad-order-who">
            <strong>
              {customer.firstName} {customer.lastName}
            </strong>
            <span className="ad-hint">
              No. {order.id}, {formatDateTime(order.createdAt)}, {count} {count === 1 ? 'piece' : 'pieces'}
            </span>
          </span>
          <span className="ad-row-end">
            <span className="ad-num">{formatPrice(order.total)}</span>
            <Status status={order.status} />
          </span>
        </summary>

        <div className="ad-order-body">
          <table className="ad-table ad-table--compact">
            <thead>
              <tr>
                <th scope="col">Piece</th>
                <th scope="col" className="ad-num">
                  Price
                </th>
                <th scope="col" className="ad-num">
                  Qty
                </th>
                <th scope="col" className="ad-num">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item) => (
                <tr key={item.productId}>
                  <td>{item.slug ? <a href={`/shop_item/${item.slug}`} target="_blank" rel="noreferrer">{item.title}</a> : item.title}</td>
                  <td data-label="Price" className="ad-num">{formatPrice(item.unitPrice)}</td>
                  <td data-label="Qty" className="ad-num">{item.qty}</td>
                  <td data-label="Total" className="ad-num">{formatPrice(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row" colSpan={3}>
                  Total, free delivery
                </th>
                <td className="ad-num">
                  <strong>{formatPrice(order.total)}</strong>
                </td>
              </tr>
            </tfoot>
          </table>

          <dl className="ad-contact">
            <div>
              <dt>Email</dt>
              <dd>
                <a href={`mailto:${customer.email}?subject=${encodeURIComponent(`Your Depot order ${order.id}`)}`}>{customer.email}</a>
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={`tel:${customer.phone.replace(/[^\d+]/g, '')}`}>{customer.phone}</a>
              </dd>
            </div>
            {customer.company && (
              <div>
                <dt>Company</dt>
                <dd>{customer.company}</dd>
              </div>
            )}
            <div>
              <dt>Deliver to</dt>
              <dd>
                {customer.country}, {customer.postCode}
              </dd>
            </div>
          </dl>

          <div className="ad-order-actions">
            {NEXT[order.status].length === 0 ? (
              <p className="ad-hint">Cancelled{order.updatedAt ? ` on ${formatDateTime(order.updatedAt)}` : ''}. The pieces went back into stock.</p>
            ) : (
              NEXT[order.status].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={status === 'cancelled' ? 'plain-button ad-link ad-danger' : 'ad-button'}
                  disabled={busy}
                  onClick={() => move(status)}
                >
                  {ACTION_LABELS[status]}
                </button>
              ))
            )}
            {error && (
              <p className="field-error" role="alert">
                {error}
              </p>
            )}
          </div>
        </div>
      </details>
    </li>
  );
}
