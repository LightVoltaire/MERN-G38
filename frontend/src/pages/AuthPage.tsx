import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { setSession } from '../utils/session';
import { buildPath } from '../utils/buildPath';
import { CATEGORIES, categoryStyle } from '../utils/categories';

export default function AuthPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);

    const endpoint = isRegister ? 'api/register' : 'api/login';
    const payload = isRegister
      ? { firstName, lastName, email, username, password }
      : { username, password };

    try {
      const res = await fetch(buildPath(endpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }

      const userId = data.userId ?? data.id ?? data._id;
      if (!userId) {
        setError('The API response did not include a valid user id.');
        return;
      }

      setSession({ userId, username: data.username ?? username });
      navigate('/home');
    } catch {
      setError('Server connection error. Please ensure the backend is running.');
    } finally {
      setBusy(false);
    }
  };

  // TODO: hook up the forgot-password flow (e.g. navigate to a reset page)
  const handleForgotPassword = () => {};

  const switchTo = (register: boolean) => {
    setIsRegister(register);
    setError('');
  };

  return (
    <div className="auth-page">
      {/* Floating category icons in the background */}
      <div className="auth-page__floaters" aria-hidden="true">
        {CATEGORIES.map((c, i) => {
          const s = categoryStyle(c);
          return (
            <span key={c} className={`floater floater--${i + 1}`} style={{ backgroundColor: s.color }}>
              <i className={`bi ${s.icon}`}></i>
            </span>
          );
        })}
      </div>

      <div className="auth-page__inner">
        <div className="text-center mb-4">
          <h1 className="auth-title">
            <i className="bi bi-box2-heart-fill text-gold me-2" aria-hidden="true"></i>
            Secret Shop
          </h1>
          <p className="auth-subtitle">The grand action figure repository &amp; marketplace</p>
        </div>

        <div className="auth-card">
          <div className="segmented" role="tablist">
            <button type="button" role="tab" aria-selected={!isRegister} className={!isRegister ? 'active' : ''} onClick={() => switchTo(false)}>
              Log in
            </button>
            <button type="button" role="tab" aria-selected={isRegister} className={isRegister ? 'active' : ''} onClick={() => switchTo(true)}>
              Create account
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <div className="row g-3 mb-3">
                  <div className="col-6">
                    <label className="form-label" htmlFor="first">First name</label>
                    <input id="first" type="text" className="form-control" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                  </div>
                  <div className="col-6">
                    <label className="form-label" htmlFor="last">Last name</label>
                    <input id="last" type="text" className="form-control" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                  </div>
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="email">Email</label>
                  <input id="email" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
              </>
            )}

            <div className="mb-3">
              <label className="form-label" htmlFor="username">Username</label>
              <input id="username" type="text" className="form-control" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} required />
            </div>

            <div className="mb-4">
              <div className="d-flex justify-content-between align-items-baseline">
                <label className="form-label" htmlFor="password">Password</label>
                {!isRegister && (
                  <button type="button" className="forgot-link" onClick={handleForgotPassword}>
                    Forgot password?
                  </button>
                )}
              </div>
              <input
                id="password"
                type="password"
                className="form-control"
                autoComplete={isRegister ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-gold w-100 py-2" disabled={busy}>
              {busy ? 'One moment…' : isRegister ? 'Create account' : 'Enter the shop'}
            </button>
            {error && <div className="alert alert-danger mt-3 mb-0 py-2">{error}</div>}
          </form>
        </div>
      </div>
    </div>
  );
}
