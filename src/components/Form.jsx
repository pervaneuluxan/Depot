/**
 * A labelled form field. Pass `form` (from useForm) and the field `name`;
 * everything else is optional:
 * - `hint` explains what's expected (hidden while an error shows);
 * - `counter` shows how many characters are left near the limit;
 * - `as="textarea"` for long text.
 */
export function FormField({ form, name, label, hint, as = 'input', counter, className = '', ...inputProps }) {
  const props = form.bind(name);
  const error = form.errors[name];
  const required = props['aria-required'] === 'true';
  const Control = as;
  const max = counter?.max;
  const length = props.value.trim().length;
  const hintId = hint && !error ? `${props.id}-hint` : undefined;
  const describedBy = [props['aria-describedby'], hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`field ${className}`}>
      <label htmlFor={props.id}>
        {label}
        {!required && <span className="field-optional"> (optional)</span>}
      </label>
      <Control className="input" {...props} {...inputProps} aria-describedby={describedBy} />
      <div className="field-foot">
        {error ? (
          <span id={`${props.id}-error`} className="field-error">
            {error}
          </span>
        ) : (
          hint && (
            <span id={hintId} className="field-hint">
              {hint}
            </span>
          )
        )}
        {max && (
          <span className={`field-count${length > max ? ' is-over' : ''}`} aria-live="polite">
            {length > max * 0.8 ? `${length} / ${max}` : ''}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Shown after a submit that found problems: says how many, and links to each
 * field so keyboard and screen-reader users can jump straight to it.
 */
export function ErrorSummary({ form, labels }) {
  const names = Object.keys(labels).filter((name) => form.errors[name]);
  if (form.submitCount === 0 || names.length === 0) return null;

  const jump = (e, name) => {
    e.preventDefault();
    document.getElementById(form.idFor(name))?.focus();
  };

  return (
    <div className="error-summary" role="alert">
      <p className="error-summary-title">
        {names.length === 1 ? 'One field needs a fix' : `${names.length} fields need a fix`} before you can continue:
      </p>
      <ul>
        {names.map((name) => (
          <li key={name}>
            <a href={`#${form.idFor(name)}`} onClick={(e) => jump(e, name)}>
              {labels[name]}: {form.errors[name]}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
