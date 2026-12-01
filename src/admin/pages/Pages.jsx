import { useEffect, useState } from 'react';
import { NavLink, useParams } from 'react-router';
import { useToast } from '../../context/ToastContext';
import { useTitle } from '../../utils/hooks';
import { errorMessage, fieldErrors, getPages, updatePage } from '../api';
import { bindField, Field, ImageField, LoadFailed, Loading, PageHead } from '../ui';
import { useLoad } from '../useLoad';
import { validatePage } from '../validate';

// Pages whose text the shop reads, where it shows up, and which fields it uses.
// (Cart, checkout and saved-pieces headings come from the translations.)
const PAGE_INFO = {
  about: { path: '/about', note: 'The About page, and the band on the home page.', fields: ['content', 'featured'] },
  shop: { path: '/shop', note: 'The intro at the top of the shop.', fields: ['content'] },
  blog: { path: '/blog', note: 'The intro at the top of the Journal.', fields: ['content'] },
  gallery: { path: '/gallery', note: 'The intro at the top of the gallery.', fields: ['content'] },
  contact: { path: '/contact', note: 'The Visit page.', fields: ['content', 'excerpt'], excerptLabel: 'Opening hours' },
};

export default function Pages() {
  const { slug } = useParams();
  const { data, error, reload, setData } = useLoad(getPages, []);
  useTitle('Pages');

  const pages = (data ?? []).filter((p) => PAGE_INFO[p.slug]);
  const current = pages.find((p) => p.slug === (slug ?? pages[0]?.slug));

  return (
    <>
      <PageHead title="Pages" lead="Titles and text for the shop’s fixed pages." />
      {error ? (
        <LoadFailed error={error} onRetry={reload} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className="ad-split">
          <nav aria-label="Pages">
            <ul className="ad-subnav">
              {pages.map((p) => (
                <li key={p.slug}>
                  <NavLink
                    to={`/admin/pages/${p.slug}`}
                    aria-current={p === current ? 'page' : undefined}
                    className={p === current ? 'active' : ''}
                  >
                    {p.title}
                    <span className="ad-hint">{PAGE_INFO[p.slug].path}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          {current ? (
            <PageForm
              key={current.slug}
              page={current}
              onSaved={(page) => setData((list) => list.map((p) => (p.slug === page.slug ? page : p)))}
            />
          ) : (
            <p className="ad-state">There’s no page called “{slug}”.</p>
          )}
        </div>
      )}
    </>
  );
}

function PageForm({ page, onSaved }) {
  const { notify } = useToast();
  const [values, setValues] = useState(() => ({
    title: page.title,
    excerpt: page.excerpt ?? '',
    content: page.content ?? '',
    featured: page.featured ?? '',
  }));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const info = PAGE_INFO[page.slug];

  useEffect(() => setFormError(''), [values]);

  const [checking, setChecking] = useState(false);

  const setValue = (name, value) => {
    const next = { ...values, [name]: value };
    setValues(next);
    if (checking) setErrors(validatePage(next));
    else if (errors[name]) setErrors((e) => ({ ...e, [name]: undefined }));
  };
  const bind = (name) => bindField(name, values, errors, setValue);

  const onSubmit = async (e) => {
    e.preventDefault();
    const found = validatePage(values);
    if (Object.keys(found).length > 0) {
      setChecking(true);
      setErrors(found);
      document.getElementById(Object.keys(found)[0])?.focus();
      return;
    }
    setSaving(true);
    try {
      const { data } = await updatePage(page.slug, values);
      onSaved(data);
      notify(`Saved “${data.title}”.`);
    } catch (err) {
      setChecking(true);
      setErrors(fieldErrors(err));
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="ad-panel ad-page-form" onSubmit={onSubmit} noValidate>
      <div className="ad-panel-head">
        <h2 className="ad-heading">{page.title}</h2>
        <a href={info.path} target="_blank" rel="noreferrer" className="ad-link">
          View page
        </a>
      </div>
      <p className="ad-hint">{info.note}</p>
      <Field label="Title" id="title" error={errors.title}>
        <input className="ad-input" required maxLength={160} {...bind('title')} />
      </Field>
      {info.fields.includes('excerpt') && (
        <Field label={info.excerptLabel} id="excerpt" error={errors.excerpt}>
          <input className="ad-input" maxLength={500} {...bind('excerpt')} />
        </Field>
      )}
      <Field label="Text" id="content" error={errors.content}>
        <textarea className="ad-input" rows={6} {...bind('content')} />
      </Field>
      {info.fields.includes('featured') && (
        <ImageField
          label="Image"
          hint="JPEG, PNG or WebP, up to 15 MB; it’s resized and compressed for the web. Wide photos work best."
          value={values.featured}
          onChange={(url) => setValue('featured', url)}
          error={errors.featured}
        />
      )}
      <div className="ad-save ad-save--inline">
        {formError && (
          <p className="field-error" role="alert">
            {formError}
          </p>
        )}
        <button type="submit" className="ad-button" disabled={saving}>
          {saving ? 'Saving…' : 'Save page'}
        </button>
      </div>
    </form>
  );
}
