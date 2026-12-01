import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router';
import { useLanguage } from '../../context/LanguageContext';
import { useWishlist } from '../../context/WishlistContext';
import { getCategories, getPage, getPostsByType } from '../../utils/Models';
import { ROOM_SLUGS } from '../../utils/rooms';
import Logo from '../Logo';

const CLOSE_MS = 480;
const LANG_NAMES = { en: 'English', az: 'Azərbaycanca' };

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/** The elements outside the menu that must not be reachable while it is open. */
const outsideMenu = () => document.querySelectorAll('.site-header, #main, .site-footer, .skip-link');

/**
 * Full-screen site menu. It grows out of the Menu button as a circle, the links
 * rise in one after another, then the rooms. While it is open the rest of the
 * page is inert, focus stays inside, and Escape closes it.
 *
 * `origin` is the centre of the button that opened it, in viewport pixels.
 */
export default function SiteMenu({ open, onClose, items, origin, returnFocusTo }) {
  const { lang, setLang, t } = useLanguage();
  const { ids: savedIds } = useWishlist();
  const [phase, setPhase] = useState('closed'); // closed | open | closing
  const [rooms, setRooms] = useState([]);
  const [visit, setVisit] = useState({ hours: '', address: '' });
  const panel = useRef(null);
  const firstLink = useRef(null);

  useEffect(() => {
    if (open) setPhase('open');
    else setPhase((p) => (p === 'closed' ? 'closed' : 'closing'));
  }, [open]);

  // Let the closing animation finish before removing the menu.
  useEffect(() => {
    if (phase !== 'closing') return undefined;
    const timer = setTimeout(() => setPhase('closed'), prefersReducedMotion() ? 0 : CLOSE_MS);
    return () => clearTimeout(timer);
  }, [phase]);

  // Load what the menu shows the first time it opens.
  const loaded = useRef(false);
  useEffect(() => {
    if (!open || loaded.current) return;
    loaded.current = true;
    getCategories('product')
      .then((res) =>
        setRooms(
          Array.isArray(res.data)
            ? ROOM_SLUGS.map((slug) => res.data.find((c) => c.slug === slug)).filter(Boolean)
            : [],
        ),
      )
      .catch(() => {});
    Promise.all([getPage('contact'), getPostsByType('address')])
      .then(([page, addresses]) => {
        const street = (addresses.data?.data ?? []).find((a) => a.title === 'Address');
        setVisit({
          hours: page.data?.excerpt ?? '',
          address: street?.content ?? '',
        });
      })
      .catch(() => {});
  }, [open]);

  // While visible: lock scrolling, make the page behind inert, trap focus.
  const visible = phase !== 'closed';
  useEffect(() => {
    if (!visible) return undefined;
    const behind = [...outsideMenu()];
    behind.forEach((el) => el.setAttribute('inert', ''));
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    document.body.style.paddingRight = scrollbar ? `${scrollbar}px` : '';

    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab' && panel.current) {
        const focusable = panel.current.querySelectorAll('a[href], button:not([disabled])');
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      behind.forEach((el) => el.removeAttribute('inert'));
      // Hand focus back to the button that opened the menu.
      returnFocusTo?.current?.focus({ preventScroll: true });
      document.body.style.overflow = '';
      document.body.style.paddingRight = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [visible, onClose, returnFocusTo]);

  useEffect(() => {
    if (phase === 'open') firstLink.current?.focus({ preventScroll: true });
  }, [phase]);

  if (!visible) return null;

  const style = origin ? { '--menu-x': `${origin.x}px`, '--menu-y': `${origin.y}px` } : undefined;

  return (
    <div
      ref={panel}
      id="site-menu"
      className="site-menu"
      data-state={phase}
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      style={style}
    >
      <div className="wrap site-menu-bar">
        <Link to="/" className="wordmark" aria-label="Depot, home" onClick={onClose}>
          <Logo />
        </Link>
        <button type="button" className="menu-toggle" aria-expanded="true" aria-controls="site-menu" onClick={onClose}>
          <span className="menu-toggle-icon" data-open="true" aria-hidden="true">
            <span />
            <span />
          </span>
          Close
        </button>
      </div>

      <div className="wrap site-menu-body">
        <nav aria-label="Menu">
          <ul className="site-menu-links">
            {items.map((item, i) => (
              <li key={item.id} style={{ '--i': i }}>
                <NavLink to={item.link} ref={i === 0 ? firstLink : undefined} onClick={onClose}>
                  <span className="site-menu-link-text">{item.title}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <aside className="site-menu-side">
          {rooms.length > 0 && (
            <section aria-labelledby="menu-rooms">
              <h2 id="menu-rooms" className="site-menu-label">
                {t('shop_by_room', 'Shop by room')}
              </h2>
              <ul className="site-menu-rooms">
                {rooms.map((room, i) => (
                  <li key={room.slug} data-room={room.slug} style={{ '--i': i }}>
                    <Link to={`/shop?category=${room.slug}`} onClick={onClose}>
                      {room.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="site-menu-extra">
            <Link to="/wishlist" className="site-menu-saved" onClick={onClose}>
              {t('saved_pieces', 'Saved')}
              <span className="site-menu-saved-count">{savedIds.length}</span>
            </Link>
            <div className="site-menu-langs" role="group" aria-label="Language">
              {Object.entries(LANG_NAMES).map(([code, name]) => (
                <button key={code} type="button" lang={code} aria-pressed={lang === code} onClick={() => setLang(code)}>
                  {name}
                </button>
              ))}
            </div>
          </div>

          {(visit.address || visit.hours) && (
            <div className="site-menu-visit">
              {visit.address && <p>{visit.address}</p>}
              {visit.hours && <p className="site-menu-hours">{visit.hours}</p>}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
