import { useState } from 'react';
import { Link } from 'react-router';
import { ORDER_RULES } from '../../shared/formRules.js';
import { ErrorSummary, FormField } from '../components/Form';
import { Loading, PageIntro } from '../components/layout/Chrome';
import { useCart } from '../context/CartContext';
import { useLanguage } from '../context/LanguageContext';
import { formatPrice } from '../utils/format';
import { useTitle } from '../utils/hooks';
import { apiErrorMessage, clearApiCache, placeOrder } from '../utils/Models';
import { useForm } from '../utils/useForm';

const EMPTY = { firstName: '', lastName: '', email: '', phone: '', company: '', country: 'Azerbaijan', postCode: '' };

const FIELDS = [
  ['firstName', 'First name', { autoComplete: 'given-name', maxLength: 80 }],
  ['lastName', 'Last name', { autoComplete: 'family-name', maxLength: 80 }],
  ['email', 'Email', { type: 'email', inputMode: 'email', autoComplete: 'email', maxLength: 200 }],
  [
    'phone',
    'Phone',
    { type: 'tel', inputMode: 'tel', autoComplete: 'tel', maxLength: 40, hint: 'We call to arrange delivery.' },
  ],
  ['country', 'Country', { autoComplete: 'country-name', maxLength: 80 }],
  ['postCode', 'Postcode', { autoComplete: 'postal-code', maxLength: 20, hint: 'For example AZ1000.' }],
  ['company', 'Company', { autoComplete: 'organization', maxLength: 120, className: 'span-2' }],
];
const LABELS = Object.fromEntries(FIELDS.map(([name, label]) => [name, label]));

export default function Checkout() {
  const { lines: cart, loading: cartLoading, total, clear: clearCart } = useCart();
  const { t } = useLanguage();
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState('');
  const [order, setOrder] = useState(null);
  useTitle(t('checkout', 'Checkout'));

  const form = useForm({
    initial: EMPTY,
    rules: ORDER_RULES,
    onValid: (customer) => {
      setSubmitting(true);
      setServerError('');
      placeOrder(
        customer,
        cart.map((item) => ({ productId: item.id, qty: item.qty })),
      )
        .then((res) => {
          setOrder(res.data);
          clearCart();
          form.reset();
          // Stock just changed, so product lists must be fetched fresh.
          clearApiCache();
          window.scrollTo({ top: 0 });
        })
        .catch((error) => {
          form.setServerErrors(error?.response?.data?.details);
          setServerError(apiErrorMessage(error));
        })
        .finally(() => setSubmitting(false));
    },
  });

  if (order) {
    return (
      <div className="wrap page">
        <PageIntro title="Thank you" crumbs={[{ label: t('checkout', 'Checkout') }]} />
        <div className="notice">
          <p className="lead">
            Order {order.id} is confirmed. The total is {formatPrice(order.total)}, and we’ll contact you to arrange
            payment and delivery.
          </p>
          <Link to="/shop" className="button">
            {t('return_to_shop', 'Return to shop')}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap page">
      <PageIntro title={t('checkout', 'Checkout')} crumbs={[{ label: t('cart', 'Cart'), to: '/cart' }]} />

      {cartLoading && cart.length === 0 ? (
        <Loading />
      ) : cart.length === 0 ? (
        <div className="notice">
          <p className="lead">{t('empty_cart', 'Your cart is empty.')}</p>
          <Link to="/shop" className="button">
            {t('browse_shop', 'Browse the shop')}
          </Link>
        </div>
      ) : (
        <div className="checkout-layout">
          <form id="order-form" className="checkout-form" onSubmit={form.handleSubmit} noValidate>
            <h2 className="heading">Your details</h2>
            <ErrorSummary form={form} labels={LABELS} />
            <div className="form-grid">
              {FIELDS.map(([name, label, { hint, className, ...attrs }]) => (
                <FormField
                  key={name}
                  form={form}
                  name={name}
                  label={label}
                  hint={hint}
                  className={className}
                  {...attrs}
                />
              ))}
            </div>
            <p className="caption checkout-note">
              Delivery is free. We’ll contact you after you order to arrange payment and a delivery time.
            </p>
          </form>

          <aside className="summary" aria-label="Order summary">
            <ul className="summary-items">
              {cart.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.title} <span className="caption">× {item.qty}</span>
                  </span>
                  <span className="price">{formatPrice(item.sum)}</span>
                </li>
              ))}
            </ul>
            <dl>
              <div>
                <dt>{t('shipping', 'Delivery')}</dt>
                <dd>{t('shipping_free', 'Free')}</dd>
              </div>
              <div className="summary-total">
                <dt>{t('total', 'Total')}</dt>
                <dd className="price">{formatPrice(total)}</dd>
              </div>
            </dl>
            {serverError && (
              <p className="field-error" role="alert">
                {serverError}
              </p>
            )}
            <button type="submit" form="order-form" className="button button--block" disabled={submitting}>
              {submitting ? t('placing_order', 'Placing order…') : t('place_order', 'Place order')}
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
