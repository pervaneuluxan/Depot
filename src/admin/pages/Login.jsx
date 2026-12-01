import { useState } from 'react';
import { LogoMark } from '../../components/Logo';
import { useTitle } from '../../utils/hooks';
import { useAdminSession } from '../AdminSession';
import { errorMessage } from '../api';

export default function Login() {
  const { signIn } = useAdminSession();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useTitle('Sign in');

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('Enter the admin password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signIn(password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <main className="ad-login">
      <form className="ad-login-card" onSubmit={onSubmit} noValidate>
        <LogoMark className="ad-login-mark" />
        <h1 className="ad-title">Depot back room</h1>
        <p className="ad-lead">Sign in to manage products, orders, messages and pages.</p>
        <div className="ad-field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className="ad-input"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error ? 'true' : undefined}
            aria-describedby={error ? 'password-error' : undefined}
            autoFocus
          />
          {error && (
            <span id="password-error" className="field-error" role="alert">
              {error}
            </span>
          )}
        </div>
        <button type="submit" className="ad-button" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <a href="/" className="ad-link">
          Back to the shop
        </a>
      </form>
    </main>
  );
}
