import { useState } from 'react';
import { CONTACT_RULES } from '../../shared/formRules.js';
import { ErrorSummary, FormField } from '../components/Form';
import { PageIntro, PageSkeleton } from '../components/layout/Chrome';
import { useLanguage } from '../context/LanguageContext';
import { useApi, useTitle } from '../utils/hooks';
import { apiErrorMessage, getPage, getPostsByType, sendContactMessage } from '../utils/Models';
import { useForm } from '../utils/useForm';

const EMPTY = { name: '', email: '', phone: '', message: '' };
const LABELS = { name: 'Name', email: 'Email', phone: 'Phone', message: 'Message' };

export default function Contact() {
  const { t } = useLanguage();
  const page = useApi(() => getPage('contact'), []);
  const addresses = useApi(() => getPostsByType('address'), []);
  const [status, setStatus] = useState('idle'); // idle | sending | sent
  const [serverError, setServerError] = useState('');
  useTitle('Visit', page.data?.content);

  const form = useForm({
    initial: EMPTY,
    rules: CONTACT_RULES,
    idPrefix: 'contact-',
    onValid: (values) => {
      setStatus('sending');
      setServerError('');
      sendContactMessage(values)
        .then(() => {
          form.reset();
          setStatus('sent');
        })
        .catch((error) => {
          form.setServerErrors(error?.response?.data?.details);
          setServerError(apiErrorMessage(error));
          setStatus('idle');
        });
    },
  });

  // Hold the page until its intro and contact details are in, so they don't
  // push the map and form down when they arrive.
  if ([page, addresses].some((part) => part.loading && !part.data)) {
    return (
      <div className="wrap page">
        <PageSkeleton />
      </div>
    );
  }

  return (
    <div className="wrap page">
      <PageIntro title={page.data?.title || 'Visit'} lead={page.data?.content} />

      <div className="visit">
        <dl className="visit-details">
          {page.data?.excerpt && (
            <div>
              <dt className="caption">Opening hours</dt>
              <dd>{page.data.excerpt}</dd>
            </div>
          )}
          {(addresses.data?.data ?? []).map((item) => (
            <div key={item.id}>
              <dt className="caption">{item.title}</dt>
              <dd>
                {item.title === 'Email' ? (
                  <a href={`mailto:${item.content}`}>{item.content}</a>
                ) : item.title === 'Phone' ? (
                  <a href={`tel:${item.content.replace(/\s/g, '')}`}>{item.content}</a>
                ) : (
                  item.content
                )}
              </dd>
            </div>
          ))}
        </dl>

        <iframe
          className="visit-map"
          title="Showroom location"
          src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3040.281725670966!2d49.83306591476041!3d40.35827716711747!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x40307dffd00e6133%3A0x137483827cf83c8c!2sD%C9%99niz%20Mall!5e0!3m2!1saz!2s!4v1625319029171!5m2!1saz!2s"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>

      <section className="section contact-form">
        <h2 className="heading">Write to us</h2>
        <form onSubmit={form.handleSubmit} noValidate onChange={() => status === 'sent' && setStatus('idle')}>
          <ErrorSummary form={form} labels={LABELS} />
          <div className="form-grid">
            <FormField form={form} name="name" label={LABELS.name} autoComplete="name" maxLength={120} />
            <FormField
              form={form}
              name="email"
              label={LABELS.email}
              type="email"
              inputMode="email"
              autoComplete="email"
              maxLength={200}
            />
            <FormField
              form={form}
              name="phone"
              label={LABELS.phone}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              maxLength={40}
              hint="With the country code, like +994 50 123 45 67."
            />
            <FormField
              form={form}
              name="message"
              label={LABELS.message}
              as="textarea"
              className="span-2"
              hint="An order number, a piece you're asking about, or the room you're furnishing all help."
              counter={{ max: 5000 }}
            />
          </div>
          {serverError && (
            <p className="field-error form-error" role="alert">
              {serverError}
            </p>
          )}
          <div className="form-actions">
            <button type="submit" className="button" disabled={status === 'sending'}>
              {status === 'sending' ? t('sending', 'Sending…') : t('send_message', 'Send message')}
            </button>
            {status === 'sent' && (
              <p className="caption" role="status">
                Message sent. We’ll reply within one business day.
              </p>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
