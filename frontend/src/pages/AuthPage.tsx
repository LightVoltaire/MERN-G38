import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { setSession } from '../utils/session';
import { buildPath } from '../utils/buildPath';
import { CATEGORIES, categoryStyle } from '../utils/categories';

export default function AuthPage() {
  const [isRegister, setIsRegister] = useState(false);
  const [forgotStep, setForgotStep] = useState<0 | 1 | 2>(0); // 0 = login/register, 1 = email, 2 = code + new password
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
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

      if (isRegister) {
        setNotice(data.message || 'Account created! Please check your email to verify before logging in.');
        setIsRegister(false);
        setPassword('');
        return;
      }

      const userId = data.userId ?? data.id ?? data._id;
      if (!userId) {
        setError('The API response did not include a valid user id.');
        return;
      }

      setSession({ userId, username: data.username ?? username, role: data.role });
      navigate('/home');
    } catch {
      setError('Server connection error. Please ensure the backend is running.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendResetCode = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      const res = await fetch(buildPath('api/forgot-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: resetEmail.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not send reset code.');
        return;
      }
      setNotice(data.message || 'If that email exists, a 6-digit reset code has been sent.');
      setForgotStep(2);
    } catch {
      setError('Server connection error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);

    try {
      const res = await fetch(buildPath('api/reset-password'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: resetEmail.trim(),
          code: resetCode.trim(),
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Invalid or expired reset code.');
        return;
      }
      setNotice(data.message || 'Password updated! You can now log in.');
      setForgotStep(0);
      setIsRegister(false);
      setResetCode('');
      setNewPassword('');
    } catch {
      setError('Server connection error. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgotPassword = () => {
    setError('');
    setNotice('');
    setForgotStep(1);
  };

  const switchTo = (register: boolean) => {
    setForgotStep(0);
    setIsRegister(register);
    setError('');
    setNotice('');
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
          {forgotStep === 0 ? (
            <>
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
                {notice && <div className="alert alert-success mt-3 mb-0 py-2">{notice}</div>}
                {error && <div className="alert alert-danger mt-3 mb-0 py-2">{error}</div>}
              </form>
            </>
          ) : forgotStep === 1 ? (
            <form onSubmit={handleSendResetCode}>
              <h2 className="h5 mb-2">Reset password</h2>
              <p className="text-muted small mb-3">Enter your account email to receive a 6-digit reset code.</p>
              <div className="mb-4">
                <label className="form-label" htmlFor="reset-email">Email</label>
                <input
                  id="reset-email"
                  type="email"
                  className="form-control"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-gold w-100 py-2" disabled={busy}>
                {busy ? 'Sending…' : 'Send reset code'}
              </button>
              <button type="button" className="btn btn-link w-100 mt-2 text-decoration-none" onClick={() => switchTo(false)}>
                Back to log in
              </button>
              {error && <div className="alert alert-danger mt-3 mb-0 py-2">{error}</div>}
            </form>
          ) : (
            <form onSubmit={handleConfirmReset}>
              <h2 className="h5 mb-2">Enter reset code</h2>
              <p className="text-muted small mb-3">Enter the 6-digit code sent to <strong>{resetEmail}</strong> and choose a new password.</p>
              <div className="mb-3">
                <label className="form-label" htmlFor="reset-code">6-digit code</label>
                <input
                  id="reset-code"
                  type="text"
                  inputMode="numeric"
                  className="form-control"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  required
                />
              </div>
              <div className="mb-4">
                <label className="form-label" htmlFor="new-password">New password</label>
                <input
                  id="new-password"
                  type="password"
                  className="form-control"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <button type="submit" className="btn btn-gold w-100 py-2" disabled={busy}>
                {busy ? 'Updating…' : 'Update password'}
              </button>
              <button type="button" className="btn btn-link w-100 mt-2 text-decoration-none" onClick={() => switchTo(false)}>
                Back to log in
              </button>
              {notice && <div className="alert alert-success mt-3 mb-0 py-2">{notice}</div>}
              {error && <div className="alert alert-danger mt-3 mb-0 py-2">{error}</div>}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}