import { useRef, useState } from 'react';
import { Eye, EyeOff, Mail, Lock, User, AtSign, Loader2, Camera, X } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import AuthLayout from '../components/auth/AuthLayout';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/common/Avatar';

const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

export default function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();
  const fileInput = useRef(null);

  const [form, setForm] = useState({
    fullName: '',
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Profile picture must be under 5 MB.');
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const clearAvatar = () => {
    setAvatarFile(null);
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarPreview(null);
    if (fileInput.current) fileInput.current.value = '';
  };

  const validate = () => {
    const next = {};
    if (form.fullName.trim().length < 2) next.fullName = 'Please enter your full name (2+ characters).';
    if (!USERNAME_RE.test(form.username.trim().toLowerCase()))
      next.username = '3-20 characters: lowercase letters, numbers, dot or underscore.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Please enter a valid email address.';
    if (form.password.length < 6) next.password = 'Password must be at least 6 characters.';
    if (form.confirmPassword !== form.password) next.confirmPassword = 'Passwords do not match.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);

    const formData = new FormData();
    formData.append('fullName', form.fullName.trim());
    formData.append('username', form.username.trim().toLowerCase());
    formData.append('email', form.email.trim().toLowerCase());
    formData.append('password', form.password);
    if (avatarFile) formData.append('avatar', avatarFile);

    try {
      const user = await signup(formData);
      toast.success(`Welcome to PulseChat, ${user.fullName.split(' ')[0]}! 🎉`);
      navigate('/', { replace: true });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Signup failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Join PulseChat and start chatting in seconds.">
      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="avatar-picker-row">
          <button type="button" className="avatar-picker" onClick={() => fileInput.current?.click()} aria-label="Upload profile picture (optional)">
            {avatarPreview ? (
              <img src={avatarPreview} alt="Profile preview" />
            ) : (
              <>
                <Avatar name={form.fullName || '?'} id={form.username || 'new'} size={64} />
                <span className="avatar-picker-overlay">
                  <Camera size={16} />
                </span>
              </>
            )}
          </button>
          <div className="avatar-picker-hint">
            <strong>Profile picture</strong>
            <span>Optional — JPG or PNG, max 5 MB</span>
            {avatarPreview && (
              <button type="button" className="remove-avatar" onClick={clearAvatar}>
                <X size={12} /> Remove
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickAvatar} />
        </div>

        <div className="form-field">
          <label htmlFor="fullName">Full name</label>
          <div className="input-wrap">
            <User size={17} className="input-icon" />
            <input
              id="fullName"
              type="text"
              autoComplete="name"
              placeholder="Ada Lovelace"
              value={form.fullName}
              onChange={set('fullName')}
              className={errors.fullName ? 'invalid' : ''}
            />
          </div>
          {errors.fullName && <p className="field-error">{errors.fullName}</p>}
        </div>

        <div className="form-field">
          <label htmlFor="username">Username</label>
          <div className="input-wrap">
            <AtSign size={17} className="input-icon" />
            <input
              id="username"
              type="text"
              autoComplete="username"
              placeholder="ada"
              value={form.username}
              onChange={(e) => setForm((f) => ({ ...f, username: e.target.value.toLowerCase() }))}
              className={errors.username ? 'invalid' : ''}
            />
          </div>
          {errors.username && <p className="field-error">{errors.username}</p>}
        </div>

        <div className="form-field">
          <label htmlFor="email">Email</label>
          <div className="input-wrap">
            <Mail size={17} className="input-icon" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={set('email')}
              className={errors.email ? 'invalid' : ''}
            />
          </div>
          {errors.email && <p className="field-error">{errors.email}</p>}
        </div>

        <div className="form-field">
          <label htmlFor="password">Password</label>
          <div className="input-wrap">
            <Lock size={17} className="input-icon" />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="At least 6 characters"
              value={form.password}
              onChange={set('password')}
              className={errors.password ? 'invalid' : ''}
            />
            <button
              type="button"
              className="eye-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {errors.password && <p className="field-error">{errors.password}</p>}
        </div>

        <div className="form-field">
          <label htmlFor="confirmPassword">Confirm password</label>
          <div className="input-wrap">
            <Lock size={17} className="input-icon" />
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repeat your password"
              value={form.confirmPassword}
              onChange={set('confirmPassword')}
              className={errors.confirmPassword ? 'invalid' : ''}
            />
          </div>
          {errors.confirmPassword && <p className="field-error">{errors.confirmPassword}</p>}
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
          {submitting ? <Loader2 size={18} className="spin" /> : 'Create account'}
        </button>
      </form>

      <p className="auth-switch">
        Already have an account? <Link to="/login">Log in</Link>
      </p>
    </AuthLayout>
  );
}
