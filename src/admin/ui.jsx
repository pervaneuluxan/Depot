import { useId, useRef, useState } from 'react';
import { errorMessage, uploadImage } from './api';

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

/** SQLite stores UTC as "2026-11-20 09:15:00". */
export function formatDateTime(value) {
  const date = new Date(String(value).replace(' ', 'T') + (String(value).endsWith('Z') ? '' : 'Z'));
  return Number.isNaN(date.getTime()) ? '' : dateTime.format(date);
}

export function PageHead({ title, lead, children }) {
  return (
    <header className="ad-head">
      <div>
        <h1 className="ad-title">{title}</h1>
        {lead && <p className="ad-lead">{lead}</p>}
      </div>
      {children && <div className="ad-head-actions">{children}</div>}
    </header>
  );
}

/** The API says "is required"; the form shows "Price is required". */
export const fieldMessage = (label, error) => `${label.replace(/\s*\(.*\)$/, '')} ${error}`;

export function Field({ label, error, hint, id, children, className = '' }) {
  return (
    <div className={`ad-field ${className}`}>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && !error && <span className="ad-hint">{hint}</span>}
      {error && (
        <span id={`${id}-error`} className="field-error">
          {fieldMessage(label, error)}
        </span>
      )}
    </div>
  );
}

/** Props for an input wired to a form state object and its errors. */
export function bindField(name, values, errors, setValue) {
  return {
    id: name,
    name,
    value: values[name] ?? '',
    onChange: (e) => setValue(name, e.target.value),
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  };
}

export function Loading() {
  return <p className="ad-state">Loading…</p>;
}

export function LoadFailed({ error, onRetry }) {
  return (
    <div className="ad-state" role="alert">
      <p>{errorMessage(error)}</p>
      {onRetry && (
        <button type="button" className="ad-button ad-button--quiet" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

const STATUS_LABELS = {
  new: 'New',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  completed: 'Completed',
  cancelled: 'Cancelled',
  read: 'Read',
  archived: 'Archived',
};

export const statusLabel = (status) => STATUS_LABELS[status] ?? status;

/** New things carry the gallery's red dot. */
export function Status({ status }) {
  return (
    <span className={`ad-status ad-status--${status}`}>
      {status === 'new' && <span className="dot" aria-hidden="true" />}
      {statusLabel(status)}
    </span>
  );
}

/** Photo picker: uploads the chosen file and reports its URL. */
export function ImageField({
  label,
  value,
  onChange,
  error,
  hint = 'JPEG, PNG or WebP, up to 15 MB; it’s resized and compressed for the web. Square photos on a light grey ground suit the shop.',
}) {
  const id = useId();
  const input = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('Choose an image under 15 MB.');
      return;
    }
    setUploading(true);
    setUploadError('');
    try {
      const { data } = await uploadImage(file);
      onChange(data.url);
    } catch (err) {
      setUploadError(errorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="ad-field ad-image-field">
      <span className="ad-label" id={`${id}-label`}>
        {label}
      </span>
      <div className="ad-image-row">
        <div className="ad-image-preview">
          {value ? <img src={value} alt="" /> : <span className="ad-hint">No photo yet</span>}
        </div>
        <div className="ad-image-actions">
          <input
            ref={input}
            id={id}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="visually-hidden"
            onChange={onFile}
            aria-labelledby={`${id}-label`}
          />
          <button type="button" className="ad-button ad-button--quiet" onClick={() => input.current?.click()} disabled={uploading}>
            {uploading ? 'Uploading…' : value ? 'Replace photo' : 'Upload photo'}
          </button>
          {value && (
            <button type="button" className="plain-button ad-link" onClick={() => onChange('')}>
              Remove photo
            </button>
          )}
          <span className="ad-hint">{hint}</span>
          {(uploadError || error) && (
            <span className="field-error" role="alert">
              {uploadError || fieldMessage(label, error)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
