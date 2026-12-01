import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router';
import { useCart } from '../../context/CartContext';
import { useLanguage } from '../../context/LanguageContext';
import { useWishlist } from '../../context/WishlistContext';
import { getMenu } from '../../utils/Models';
import Logo from '../Logo';
import { HeartIcon } from '../ProductCard';
import SiteMenu from './SiteMenu';

const FALLBACK_MENU = [
  { id: 'shop', title: 'Shop', link: '/shop' },
  { id: 'gallery', title: 'Gallery', link: '/gallery' },
  { id: 'journal', title: 'Journal', link: '/blog' },
  { id: 'about', title: 'About', link: '/about' },
  { id: 'visit', title: 'Visit', link: '/contact' },
];

// Older databases store the gallery as /galery and include a Home item.
const normaliseMenu = (items) =>
  items
    .filter((item) => item.link !== '/')
    .map((item) => ({
      ...item,
      link: item.link === '/galery' ? '/gallery' : item.link,
    }));

export default function Header() {
  const { count: cartCount } = useCart();
  const { ids: wishlistIds } = useWishlist();
  const { lang, setLang, t } = useLanguage();
  const [menu, setMenu] = useState(FALLBACK_MENU);
  const [open, setOpen] = useState(false);
  const [origin, setOrigin] = useState(null);
  const toggle = useRef(null);
  const location = useLocation();

  useEffect(() => {
    getMenu('main')
      .then((res) => Array.isArray(res.data) && res.data.length && setMenu(normaliseMenu(res.data)))
      .catch(() => {});
  }, []);

  const openMenu = () => {
    const rect = toggle.current?.getBoundingClientRect();
    if (rect)
      setOrigin({
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
    setOpen(true);
  };

  const closeMenu = useCallback(() => setOpen(false), []);

  // Navigating (including Back and Forward) closes the menu.
  useEffect(() => setOpen(false), [location.pathname, location.search]);

  const navClass = ({ isActive }) => (isActive ? 'active' : undefined);
  const savedLabel = t('saved_pieces', 'Saved');

  return (
    <>
      <header className="site-header">
        <div className="wrap">
          <Link to="/" className="wordmark" aria-label="Depot, home">
            <Logo />
          </Link>

          <nav className="main-nav" aria-label="Main">
            {menu.map((item) => (
              <NavLink key={item.id} to={item.link} className={navClass}>
                {item.title}
              </NavLink>
            ))}
          </nav>

          <div className="header-tools">
            <Link to="/wishlist" className="saved-link">
              <HeartIcon />
              {savedLabel} {wishlistIds.length > 0 && <span className="count">{wishlistIds.length}</span>}
            </Link>
            <Link to="/cart" className="cart-link" aria-label={`${t('cart', 'Cart')}, ${cartCount}`}>
              {t('cart', 'Cart')}
              {cartCount > 0 && <span className="cart-count">{cartCount}</span>}
            </Link>
            <select
              className="lang-select"
              value={lang}
              onChange={(e) => setLang(e.target.value)}
              aria-label="Language"
            >
              <option value="az">AZ</option>
              <option value="en">EN</option>
            </select>
            <button
              ref={toggle}
              type="button"
              className="menu-toggle"
              aria-expanded={open}
              aria-controls="site-menu"
              aria-haspopup="dialog"
              onClick={openMenu}
            >
              <span className="menu-toggle-icon" aria-hidden="true">
                <span />
                <span />
              </span>
              Menu
            </button>
          </div>
        </div>
      </header>
      <SiteMenu open={open} onClose={closeMenu} items={menu} origin={origin} returnFocusTo={toggle} />
    </>
  );
}
