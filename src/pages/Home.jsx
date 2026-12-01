import { Link } from 'react-router';
import Hero from '../components/Hero';
import ProductCard from '../components/ProductCard';
import { useLanguage } from '../context/LanguageContext';
import { formatDate } from '../utils/format';
import { useApi, useTitle } from '../utils/hooks';
import { getCategories, getPage, getPostsByType } from '../utils/Models';
import { ROOM_SLUGS } from '../utils/rooms';
import Picture from '../components/Picture';

function HomeHero() {
  const { data } = useApi(() => getPostsByType('slide'), []);
  return <Hero slides={data?.data ?? []} />;
}

/** One tile per room: its colour, how many pieces it holds, and one of them. */
function Rooms() {
  const { t } = useLanguage();
  const categories = useApi(() => getCategories('product'), []);
  const products = useApi(() => getPostsByType('product', { limit: 100, sort: 'popular' }), []);
  const all = Array.isArray(products.data?.data) ? products.data.data : [];
  const list = Array.isArray(categories.data) ? categories.data : [];

  const rooms = ROOM_SLUGS.map((slug) => {
    const category = list.find((c) => c.slug === slug);
    const pieces = all.filter((p) => p.categories.some((c) => c.slug === slug));
    return category && { ...category, count: pieces.length, cover: pieces.find((p) => p.featured) };
  })
    .filter((room) => room && room.count > 0)
    // The fullest room gets the big tile.
    .sort((a, b) => b.count - a.count);

  if (rooms.length === 0) return null;

  return (
    <section className="section" aria-labelledby="rooms-title">
      <div className="section-head">
        <h2 id="rooms-title" className="heading">
          {t('shop_by_room', 'Shop by room')}
        </h2>
      </div>
      <ul className="rooms">
        {rooms.map((room, i) => (
          <li key={room.slug} data-room={room.slug}>
            <Link to={`/shop?category=${room.slug}`} className="room">
              <span className="room-name">{room.title}</span>
              <span className="room-count">
                {room.count} {room.count === 1 ? 'piece' : 'pieces'}
              </span>
              {room.cover && (
                <Picture
                  src={room.cover.featured}
                  // The first room is the big tile; its photo is about twice as wide.
                  sizes={i === 0 ? '(max-width: 860px) 45vw, 340px' : '(max-width: 860px) 22vw, 160px'}
                />
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function OnView() {
  const { t } = useLanguage();
  const { data } = useApi(() => getPostsByType('product', { limit: 6, sort: 'popular' }), []);
  const products = data?.data ?? [];

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="heading">{t('popular_now', 'Popular right now')}</h2>
        <Link to="/shop" className="text-link">
          {t('view_all', 'See every piece')}
        </Link>
      </div>
      <div className="grid">
        {products.map((item) => (
          <ProductCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

function AboutBand() {
  const { data: page } = useApi(() => getPage('about'), []);
  if (!page) return null;
  return (
    <section className="section band" data-room="tables">
      <Picture
        src="/assets/images/about_dispatch_img.jpg"
        className="band-image"
        sizes="(max-width: 760px) 100vw, 50vw"
      />
      <div className="band-text">
        <h2 className="heading">{page.title}</h2>
        <p>{page.content}</p>
        <Link to="/about" className="text-link">
          How we work
        </Link>
      </div>
    </section>
  );
}

function LatestJournal() {
  const { data } = useApi(() => getPostsByType('blog', { limit: 3, sort: 'newest' }), []);
  const posts = data?.data ?? [];
  if (posts.length === 0) return null;

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="heading">From the journal</h2>
        <Link to="/blog" className="text-link">
          All articles
        </Link>
      </div>
      <div className="journal-row">
        {posts.map((post) => (
          <article key={post.id} className="journal-card">
            <Link to={`/read_blog/${post.slug}`} className="journal-image" tabIndex={-1} aria-hidden="true">
              <Picture src={post.featured} sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, 440px" />
            </Link>
            <p className="caption">{formatDate(post.date)}</p>
            <h3 className="journal-title">
              <Link to={`/read_blog/${post.slug}`}>{post.title}</Link>
            </h3>
          </article>
        ))}
      </div>
    </section>
  );
}

function Partners() {
  const { data } = useApi(() => getPostsByType('partner'), []);
  const partners = data?.data ?? [];
  if (partners.length === 0) return null;

  return (
    <section className="section partners" aria-labelledby="partners-title">
      <h2 id="partners-title" className="caption">
        Makers we work with
      </h2>
      <ul>
        {partners.map((p) => (
          <li key={p.id}>
            <Picture src={p.featured} alt={p.title} sizes="160px" />
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Home() {
  useTitle('');
  return (
    <div className="wrap page page--home">
      <HomeHero />
      <Rooms />
      <OnView />
      <AboutBand />
      <LatestJournal />
      <Partners />
    </div>
  );
}
