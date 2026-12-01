import { Link } from 'react-router';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { useWishlist } from '../context/WishlistContext';
import { formatPrice } from '../utils/format';
import { roomOf } from '../utils/rooms';
import Picture from './Picture';

export function Price({ item }) {
  const { t } = useLanguage();
  if (item.has_discount) {
    return (
      <span className="price price--sale">
        <span className="sale-tag">{t('sale', 'Sale')}</span>
        <span className="visually-hidden">price </span>
        {formatPrice(item.discount_price)}
        <del>
          <span className="visually-hidden">was </span>
          {formatPrice(item.price)}
        </del>
      </span>
    );
  }
  return <span className="price">{formatPrice(item.price)}</span>;
}

export function HeartIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z" />
    </svg>
  );
}

/** A piece in its room: the photo framed in its category's colour, the label underneath. */
/**
 * `priority`: "high" for the card most likely to be the page's largest image
 * (the first one), "eager" for the rest of the first row, otherwise lazy.
 */
export default function ProductCard({ item, showRoom = true, priority }) {
  const { add } = useCart();
  const { isSaved, toggle } = useWishlist();
  const { t } = useLanguage();
  const href = `/shop_item/${item.slug}`;
  const saved = isSaved(item.id);
  const soldOut = item.stock < 1;
  const room = roomOf(item);
  const roomTitle = item.categories?.find((c) => c.slug === room)?.title;

  return (
    <article className="piece" data-room={room}>
      <div className="piece-frame">
        <Link to={href} className="piece-image" tabIndex={-1} aria-hidden="true">
          {item.featured && (
            <Picture
              src={item.featured}
              sizes="(max-width: 520px) 100vw, (max-width: 960px) 50vw, 440px"
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority === 'high' ? 'high' : undefined}
            />
          )}
        </Link>
        {showRoom && roomTitle && <span className="piece-room">{roomTitle}</span>}
        <button
          type="button"
          className="piece-save"
          aria-pressed={saved}
          aria-label={`${saved ? t('saved', 'Saved') : t('save', 'Save')}: ${item.title}`}
          onClick={() => toggle(item.id)}
        >
          <HeartIcon />
        </button>
      </div>
      <div className="piece-label">
        <h3 className="piece-title">
          <Link to={href}>{item.title}</Link>
        </h3>
        <span className="piece-price">
          <Price item={item} />
        </span>
        {item.metas?.materials && <p className="piece-meta">{item.metas.materials}</p>}
      </div>
      <div className="piece-actions">
        <button type="button" className="piece-add" onClick={() => add(item.id, 1)} disabled={soldOut}>
          {soldOut ? t('sold_out', 'Sold out') : t('add_to_cart', 'Add to cart')}
        </button>
      </div>
    </article>
  );
}
