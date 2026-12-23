import { useState } from 'react';
import { Mail, Loader2, CheckCircle2, Link2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthLayout from '../components/auth/AuthLayout';
import api from '../api/client';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [devLink, setDevLink] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email: email.trim().toLowerCase() });
      setSent(true);
      setDevLink(data.devResetUrl || null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <AuthLayout title="Check your inbox" subtitle="We sent password reset instructions.">
        <div className="auth-success">
          <span className="success-icon">
            <CheckCircle2 size={40} />
          </span>
          <p>
            If an account exists for <b>{email}</b>, a reset link has been sent. The link is valid for
            15 minutes.
          </p>
          {devLink ? (
            <div className="dev-link-box">
              <div className="dev-link-title">
                <Link2 size={14} /> Development mode — SMTP is not configured
              </div>
              <p>Your reset link (also printed in the server console):</p>
              <a href={devLink} className="dev-link">
                {devLink}
              </a>
            </div>
          ) : null}
          <Link to="/login" className="btn btn-ghost btn-block">
            Back to login
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Forgot password?" subtitle="Enter your email and we'll send a reset link.">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="email">Email address</label>
          <div className="input-wrap">
            <Mail size={17} className="input-icon" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={error ? 'invalid' : ''}
            />
          </div>
          {error && <p className="field-error">{error}</p>}
        </div>
        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? <Loader2 size={18} className="spin" /> : 'Send reset link'}
        </button>
      </form>
      <p className="auth-switch">
        Remembered it? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
