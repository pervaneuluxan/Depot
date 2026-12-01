import { useState } from 'react';
import { Link } from 'react-router';
import { formatPrice } from '../../utils/format';
import { useTitle } from '../../utils/hooks';
import { getProducts } from '../api';
import { LoadFailed, Loading, PageHead } from '../ui';
import { useLoad } from '../useLoad';

export default function Products() {
  useTitle('Products');
  const { data, error, reload } = useLoad(getProducts, []);
  const [query, setQuery] = useState('');

  const needle = query.trim().toLowerCase();
  const products = (data ?? []).filter(
    (p) => !needle || p.title.toLowerCase().includes(needle) || p.categories.some((c) => c.title.toLowerCase().includes(needle))
  );

  return (
    <>
      <PageHead title="Products" lead={data ? `${data.length} pieces in the shop, in the order they appear.` : null}>
        <Link to="/admin/products/new" className="ad-button">
          Add product
        </Link>
      </PageHead>

      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <div className="ad-toolbar">
            <label className="ad-search">
              <span className="visually-hidden">Search products</span>
              <input
                type="search"
                className="ad-input"
                placeholder="Search by name or category"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
          </div>

          {products.length === 0 ? (
            <p className="ad-state">No products match “{query}”.</p>
          ) : (
            <table className="ad-table">
              <thead>
                <tr>
                  <th scope="col">Piece</th>
                  <th scope="col">Category</th>
                  <th scope="col" className="ad-num">
                    Price
                  </th>
                  <th scope="col" className="ad-num">
                    Stock
                  </th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Link to={`/admin/products/${p.id}`} className="ad-row-product">
                        {p.featured ? <img src={p.featured} alt="" width="48" height="48" /> : <span className="ad-thumb" />}
                        <strong>{p.title}</strong>
                      </Link>
                    </td>
                    <td data-label="Category">{p.categories.map((c) => c.title).join(', ') || '—'}</td>
                    <td data-label="Price" className="ad-num">
                      {p.has_discount ? (
                        <span>
                          <span className="dot" aria-hidden="true" /> {formatPrice(p.discount_price)}{' '}
                          <del className="ad-hint">{formatPrice(p.price)}</del>
                        </span>
                      ) : (
                        formatPrice(p.price)
                      )}
                    </td>
                    <td data-label="Stock" className="ad-num">
                      <span className={p.stock === 0 ? 'ad-stock ad-stock--out' : p.stock <= 2 ? 'ad-stock ad-stock--low' : ''}>
                        {p.stock === 0 ? 'Sold out' : p.stock}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </>
  );
}
