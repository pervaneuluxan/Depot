import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useToast } from '../../context/ToastContext';
import { formatPrice } from '../../utils/format';
import { useTitle } from '../../utils/hooks';
import { getCategories } from '../../utils/Models';
import { createProduct, deleteProduct, errorMessage, fieldErrors, getProduct, updateProduct } from '../api';
import { bindField, Field, fieldMessage, ImageField, LoadFailed, Loading, PageHead } from '../ui';
import { useLoad } from '../useLoad';
import { validateProduct } from '../validate';

const EMPTY = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  featured: '',
  price: '',
  stock: '1',
  materials: '',
  dimensions: '',
  weight: '',
  discount: '0',
  discount_start_date: '',
  discount_end_date: '',
  categories: [],
};

const fromProduct = (p) => ({
  title: p.title,
  slug: p.slug,
  excerpt: p.excerpt ?? '',
  content: p.content ?? '',
  featured: p.featured ?? '',
  price: String(p.metas.price ?? ''),
  stock: String(p.metas.stock ?? 0),
  materials: p.metas.materials ?? '',
  dimensions: p.metas.dimensions ?? '',
  weight: p.metas.weight == null ? '' : String(p.metas.weight),
  discount: String(p.metas.discount ?? 0),
  discount_start_date: p.metas.discount_start_date ?? '',
  discount_end_date: p.metas.discount_end_date ?? '',
  categories: p.categories.map((c) => c.slug),
});

const ERROR_ORDER = Object.keys(EMPTY);

export default function ProductEdit() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const { notify } = useToast();
  const categories = useLoad(() => getCategories('product'), []);
  const product = useLoad(() => (isNew ? Promise.resolve({ data: null }) : getProduct(id)), [id]);

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  // After a save attempt finds problems, fields are re-checked as they change.
  const [checking, setChecking] = useState(false);
  useTitle(isNew ? 'Add product' : values.title || 'Edit product');

  useEffect(() => {
    setValues(product.data ? fromProduct(product.data) : EMPTY);
    setErrors({});
    setFormError('');
    setChecking(false);
  }, [product.data]);

  const setValue = (name, value) => {
    const next = { ...values, [name]: value };
    setValues(next);
    if (checking) {
      const found = validateProduct(next);
      setErrors(found);
      if (Object.keys(found).length === 0) setFormError('');
    } else if (errors[name]) {
      setErrors((e) => ({ ...e, [name]: undefined }));
    }
  };

  const showProblems = (found, message) => {
    setErrors(found);
    setFormError(message);
    const first = ERROR_ORDER.find((name) => found[name]);
    if (first) document.getElementById(first)?.focus();
  };
  const bind = (name) => bindField(name, values, errors, setValue);

  const toggleCategory = (slug) =>
    setValue(
      'categories',
      values.categories.includes(slug) ? values.categories.filter((c) => c !== slug) : [...values.categories, slug],
    );

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validateProduct(values);
    if (Object.keys(found).length > 0) {
      setChecking(true);
      const count = Object.keys(found).length;
      showProblems(found, `${count === 1 ? 'One field needs' : `${count} fields need`} a fix before saving.`);
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const payload = { ...values, slug: isNew ? values.slug : values.slug || values.title };
      if (isNew) {
        const { data } = await createProduct(payload);
        notify(`Added “${data.title}” to the shop.`);
        navigate(`/admin/products/${data.id}`, { replace: true });
      } else {
        const { data } = await updateProduct(id, payload);
        product.setData(data);
        notify('Changes saved.');
      }
    } catch (err) {
      showProblems(fieldErrors(err), errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!window.confirm(`Delete “${product.data.title}”? It will disappear from the shop and can’t be restored.`))
      return;
    try {
      await deleteProduct(id);
      notify(`Deleted “${product.data.title}”.`);
      navigate('/admin/products');
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };

  if (product.error) return <LoadFailed error={product.error} onRetry={product.reload} />;
  if (!isNew && !product.data) return <Loading />;

  const price = Number(values.price) || 0;
  const discount = Number(values.discount) || 0;

  return (
    <>
      <PageHead title={isNew ? 'Add product' : product.data.title}>
        <Link to="/admin/products" className="ad-link">
          All products
        </Link>
        {!isNew && (
          <a href={`/shop_item/${product.data.slug}`} target="_blank" rel="noreferrer" className="ad-link">
            View in shop
          </a>
        )}
      </PageHead>

      <form className="ad-form" onSubmit={onSubmit} noValidate>
        <div className="ad-form-main">
          <section className="ad-panel">
            <h2 className="ad-heading">Description</h2>
            <Field label="Name" id="title" error={errors.title}>
              <input className="ad-input" required maxLength={160} {...bind('title')} />
            </Field>
            <Field
              label="Web address"
              id="slug"
              error={errors.slug}
              hint={`/shop_item/${values.slug || 'made-from-the-name'}${isNew ? '. Leave empty to use the name.' : ''}`}
            >
              <input className="ad-input" maxLength={160} {...bind('slug')} />
            </Field>
            <Field
              label="Short description"
              id="excerpt"
              error={errors.excerpt}
              hint="Shown under the name in the shop."
            >
              <textarea className="ad-input" rows={2} maxLength={500} {...bind('excerpt')} />
            </Field>
            <Field label="Full description" id="content" error={errors.content}>
              <textarea className="ad-input" rows={6} {...bind('content')} />
            </Field>
            <ImageField
              label="Photo"
              value={values.featured}
              onChange={(url) => setValue('featured', url)}
              error={errors.featured}
            />
          </section>

          <section className="ad-panel">
            <h2 className="ad-heading">Details</h2>
            <div className="ad-grid">
              <Field label="Materials" id="materials" error={errors.materials}>
                <input className="ad-input" {...bind('materials')} />
              </Field>
              <Field label="Dimensions" id="dimensions" error={errors.dimensions} hint="For example 80 × 80 × 72 cm">
                <input className="ad-input" {...bind('dimensions')} />
              </Field>
              <Field label="Weight (kg)" id="weight" error={errors.weight}>
                <input className="ad-input" type="number" min="0" step="0.1" inputMode="decimal" {...bind('weight')} />
              </Field>
            </div>
            <fieldset className="ad-fieldset">
              <legend>Categories</legend>
              {categories.data?.map((c) => (
                <label key={c.slug} className="ad-check">
                  <input
                    type="checkbox"
                    checked={values.categories.includes(c.slug)}
                    onChange={() => toggleCategory(c.slug)}
                  />
                  {c.title}
                </label>
              ))}
              {errors.categories && (
                <span className="field-error">{fieldMessage('Categories', errors.categories)}</span>
              )}
            </fieldset>
          </section>
        </div>

        <aside className="ad-form-side">
          <section className="ad-panel">
            <h2 className="ad-heading">Price and stock</h2>
            <Field label="Price (USD)" id="price" error={errors.price}>
              <input
                className="ad-input"
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                required
                {...bind('price')}
              />
            </Field>
            <Field label="In stock" id="stock" error={errors.stock} hint="Set to 0 to show the piece as sold out.">
              <input
                className="ad-input"
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                required
                {...bind('stock')}
              />
            </Field>
          </section>

          <section className="ad-panel">
            <h2 className="ad-heading">Sale</h2>
            <Field
              label="Discount (%)"
              id="discount"
              error={errors.discount}
              hint={
                discount > 0 && price > 0
                  ? `Sells for ${formatPrice(Math.round(price * (100 - discount)) / 100)} during the sale.`
                  : 'Leave at 0 for no sale.'
              }
            >
              <input
                className="ad-input"
                type="number"
                min="0"
                max="90"
                step="1"
                inputMode="numeric"
                {...bind('discount')}
              />
            </Field>
            {discount > 0 && (
              <div className="ad-grid ad-grid--2">
                <Field label="Sale starts" id="discount_start_date" error={errors.discount_start_date}>
                  <input className="ad-input" type="date" {...bind('discount_start_date')} />
                </Field>
                <Field
                  label="Sale ends"
                  id="discount_end_date"
                  error={errors.discount_end_date}
                  hint="The sale runs through this day."
                >
                  <input className="ad-input" type="date" {...bind('discount_end_date')} />
                </Field>
              </div>
            )}
          </section>

          <div className="ad-save">
            {formError && (
              <p className="field-error" role="alert">
                {formError}
              </p>
            )}
            <button type="submit" className="ad-button ad-button--block" disabled={saving}>
              {saving ? 'Saving…' : isNew ? 'Add to shop' : 'Save changes'}
            </button>
            {!isNew && (
              <button type="button" className="plain-button ad-link ad-danger" onClick={onDelete}>
                Delete product
              </button>
            )}
          </div>
        </aside>
      </form>
    </>
  );
}
