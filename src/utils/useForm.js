import { useCallback, useRef, useState } from 'react';
import { checkField, checkForm } from '../../shared/formRules.js';

/**
 * Form state with validation that stays out of the way until it's useful:
 * - a field is checked when you leave it (not while you're still typing it);
 * - once a field shows an error, it's re-checked on every keystroke, so the
 *   message disappears as soon as the value is right;
 * - submitting checks everything, focuses the first problem, and only calls
 *   `onValid(values)` (trimmed) when there is none.
 *
 * `idPrefix` keeps ids unique when two forms share field names.
 */
export function useForm({ initial, rules, onValid, idPrefix = '' }) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState({});
  const [submitCount, setSubmitCount] = useState(0);
  const touched = useRef(new Set());

  const idFor = useCallback((name) => `${idPrefix}${name}`, [idPrefix]);

  const checkOne = (name, value) => (rules[name] ? checkField(value, rules[name]) : '');

  const setError = (name, error) =>
    setErrors((prev) => {
      if ((prev[name] ?? '') === error) return prev;
      const next = { ...prev };
      if (error) next[name] = error;
      else delete next[name];
      return next;
    });

  const setValue = (name, value) => {
    setValues((v) => ({ ...v, [name]: value }));
    // Re-check live only for fields that already showed an error, or after a submit.
    if (errors[name] || submitCount > 0) setError(name, checkOne(name, value));
  };

  const bind = (name) => ({
    id: idFor(name),
    name,
    value: values[name] ?? '',
    onChange: (e) => setValue(name, e.target.value),
    onBlur: (e) => {
      // Ignore a blur that happens before anything was typed, so tabbing
      // through an empty form doesn't paint it red.
      if (!touched.current.has(name) && e.target.value === '') return;
      touched.current.add(name);
      setError(name, checkOne(name, e.target.value));
    },
    'aria-invalid': errors[name] ? 'true' : undefined,
    'aria-describedby': errors[name] ? `${idFor(name)}-error` : undefined,
    'aria-required': rules[name]?.required ? 'true' : undefined,
  });

  const focusFirst = (found) => {
    const first = Object.keys(rules).find((name) => found[name]);
    if (first) document.getElementById(idFor(first))?.focus();
  };

  const handleSubmit = (e) => {
    e?.preventDefault();
    setSubmitCount((n) => n + 1);
    const { values: clean, errors: found } = checkForm(values, rules);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      focusFirst(found);
      return;
    }
    onValid?.(clean);
  };

  /** Shows the API's field errors (422 details) next to the fields. */
  const setServerErrors = (details) => {
    if (!details || typeof details !== 'object') return;
    const found = Object.fromEntries(Object.entries(details).filter(([name]) => name in rules));
    if (Object.keys(found).length === 0) return;
    setErrors(found);
    focusFirst(found);
  };

  const reset = () => {
    setValues(initial);
    setErrors({});
    setSubmitCount(0);
    touched.current.clear();
  };

  return { values, errors, bind, setValue, handleSubmit, setServerErrors, reset, submitCount, idFor };
}
