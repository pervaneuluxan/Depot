import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { useLanguage } from '../../context/LanguageContext';
import { useToast } from '../../context/ToastContext';

/** Scrolls to the top on every page change (but not on filter changes within a page). */
export function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

/** Short confirmation shown after an action such as adding to the cart. */
export function Toast() {
  const { toast } = useToast();
  if (!toast) return null;
  return (
    <div className="toast" role="status" key={toast.id}>
      {toast.message}
      {toast.link && <Link to={toast.link.to}>{toast.link.label}</Link>}
    </div>
  );
}

/** Page heading with breadcrumbs and an optional lead paragraph. */
export function PageIntro({ title, lead, crumbs = [], room, children }) {
  const { t } = useLanguage();
  return (
    <header className="intro" data-room={room}>
      <nav aria-label="Breadcrumb">
        <ol className="crumbs">
          <li>
            <Link to="/">{t('home_title', 'Home')}</Link>
          </li>
          {crumbs.map((crumb) => (
            <li key={crumb.label}>{crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : crumb.label}</li>
          ))}
        </ol>
      </nav>
      <h1 className="title">{title}</h1>
      {lead && <p className="lead">{lead}</p>}
      {children}
    </header>
  );
}

/**
 * Stands in for a page's intro while its content loads, at the same size, so
 * the real intro replaces it instead of pushing the page down.
 */
export function PageSkeleton() {
  return (
    <div className="intro skeleton-intro" aria-busy="true">
      <span className="visually-hidden">Loading…</span>
      <span className="skeleton skeleton-crumbs" />
      <span className="skeleton skeleton-title" />
      <span className="skeleton skeleton-line" />
      <span className="skeleton skeleton-line skeleton-line--short" />
    </div>
  );
}

export function Loading() {
  return <p className="loading state">Loading…</p>;
}

export function LoadError() {
  return (
    <div className="state notice">
      <h2 className="heading">This couldn’t be loaded.</h2>
      <p className="caption">The store server didn’t respond. Check your connection and reload the page.</p>
    </div>
  );
}
