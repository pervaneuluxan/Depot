import { NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { LogoMark } from '../components/Logo';
import { Toast } from '../components/layout/Chrome';
import { AdminSessionProvider, useAdminSession } from './AdminSession';
import { getSummary } from './api';
import { useLoad } from './useLoad';
import Login from './pages/Login';
import Overview from './pages/Overview';
import Products from './pages/Products';
import ProductEdit from './pages/ProductEdit';
import Orders from './pages/Orders';
import Messages from './pages/Messages';
import Pages from './pages/Pages';
import './admin.css';

export default function AdminApp() {
  return (
    <AdminSessionProvider>
      <Gate />
      <Toast />
    </AdminSessionProvider>
  );
}

function Gate() {
  const { signedIn } = useAdminSession();
  if (!signedIn) return <Login />;
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Overview />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<ProductEdit />} />
        <Route path="products/:id" element={<ProductEdit />} />
        <Route path="orders" element={<Orders />} />
        <Route path="messages" element={<Messages />} />
        <Route path="pages/:slug?" element={<Pages />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}

function Layout() {
  const { signOut } = useAdminSession();
  const { pathname } = useLocation();
  // Refreshed on every page change so the counts follow what was just done.
  const { data: summary, reload: refreshCounts } = useLoad(getSummary, [pathname]);

  const links = [
    { to: '/admin', label: 'Overview', end: true },
    { to: '/admin/products', label: 'Products' },
    { to: '/admin/orders', label: 'Orders', count: summary?.orders.awaiting, countLabel: 'new' },
    { to: '/admin/messages', label: 'Messages', count: summary?.messages.unread, countLabel: 'unread' },
    { to: '/admin/pages', label: 'Pages' },
  ];

  return (
    <div className="ad">
      <a href="#ad-main" className="visually-hidden">
        Skip to content
      </a>
      <aside className="ad-rail">
        <NavLink to="/admin" end className="ad-brand">
          <LogoMark className="ad-brand-mark" />
          <span>
            Depot <span className="ad-brand-sub">Back room</span>
          </span>
        </NavLink>
        <nav aria-label="Admin">
          <ul className="ad-nav">
            {links.map(({ to, label, end, count, countLabel }) => (
              <li key={to}>
                <NavLink to={to} end={end}>
                  {label}
                  {count > 0 && (
                    <span className="ad-count">
                      {count}
                      <span className="visually-hidden"> {countLabel}</span>
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ad-rail-foot">
          <a href="/" target="_blank" rel="noreferrer">
            Open the shop
          </a>
          <button type="button" className="plain-button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </aside>
      <main id="ad-main" className="ad-main">
        <Outlet context={{ refreshCounts }} />
      </main>
    </div>
  );
}
