import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { getCategories, getMenu, getPage, getPostsByType } from '../../utils/Models';
import { ROOM_SLUGS } from '../../utils/rooms';
import { useLanguage } from '../../context/LanguageContext';
import Logo from '../Logo';
import Picture from '../Picture';

const fixLink = (link) => (link === '/galery' ? '/gallery' : link || '/');

export default function Footer() {
  const [columns, setColumns] = useState([]);
  const [hours, setHours] = useState('');
  const [addresses, setAddresses] = useState([]);
  const [rooms, setRooms] = useState([]);
  const { t } = useLanguage();

  useEffect(() => {
    getMenu('footer')
      .then((res) => setColumns(res.data))
      .catch(() => {});
    getPage('contact')
      .then((res) => setHours(res.data.excerpt))
      .catch(() => {});
    getPostsByType('address')
      .then((res) => setAddresses(res.data.data))
      .catch(() => {});
    // One door per room: its colour, how many pieces it holds, and one of them.
    Promise.all([getCategories('product'), getPostsByType('product', { limit: 100, sort: 'popular' })])
      .then(([categories, products]) => {
        const list = Array.isArray(categories.data) ? categories.data : [];
        const pieces = Array.isArray(products.data?.data) ? products.data.data : [];
        setRooms(
          ROOM_SLUGS.map((slug) => {
            const category = list.find((c) => c.slug === slug);
            const inRoom = pieces.filter((p) => p.categories?.some((c) => c.slug === slug));
            return (
              category && {
                ...category,
                count: inRoom.length,
                cover: inRoom.find((p) => p.featured),
              }
            );
          }).filter((room) => room && room.count > 0),
        );
      })
      .catch(() => {});
  }, []);

  const street = addresses.find((a) => a.title === 'Address');
  const others = addresses.filter((a) => a !== street);

  return (
    <footer className="site-footer">
      {rooms.length > 0 && (
        <nav className="wrap doors" aria-labelledby="doors-title">
          <h2 id="doors-title" className="doors-title">
            {t('walk_into_room', 'Walk into a room')}
          </h2>
          <ul className="doors-row">
            {rooms.map((room) => (
              <li key={room.slug} data-room={room.slug}>
                <Link to={`/shop?category=${room.slug}`} className="door">
                  <span className="door-frame">
                    {room.cover && <Picture src={room.cover.featured} sizes="(max-width: 860px) 30vw, 180px" />}
                  </span>
                  <span className="door-name">{room.title}</span>
                  <span className="door-count">
                    {room.count} {room.count === 1 ? t('piece', 'piece') : t('pieces', 'pieces')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-visit">
            <Link to="/" className="footer-logo" aria-label="Depot, home">
              <Logo />
            </Link>
            <p>{street ? street.content : 'Depot showroom'}</p>
            {hours && <p>{hours}</p>}
            {others.map((item) => (
              <p key={item.id}>{item.content}</p>
            ))}
          </div>
          {columns.map((column) => (
            <div key={column.id} className="footer-col">
              <h2>{column.title}</h2>
              <ul>
                {column.subs.map((sub) => (
                  <li key={sub.id}>
                    <Link to={fixLink(sub.link)}>{sub.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Depot</p>
          <p>
            <a href="https://instagram.com" rel="noopener noreferrer" target="_blank">
              Instagram
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
