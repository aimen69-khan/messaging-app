import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  Camera,
  X,
  Loader2,
  Check,
  Moon,
  Sun,
  Volume2,
  Bell,
  MessageSquare,
  Eye,
  EyeOff,
  Lock,
  LogOut,
  UserRound,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useSettings } from '../context/SettingsContext';
import Avatar from '../components/common/Avatar';
import Toggle from '../components/common/Toggle';
import api from '../api/client';
import { playMessageSound } from '../utils/sound';
import { formatMemberSince } from '../utils/format';

/**
 * Settings hub: profile editing, appearance, notifications, privacy,
 * password change and logout.
 */
export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { settings, updateSetting, requestBrowserPermission } = useSettings();
  const fileInput = useRef(null);

  const [profile, setProfile] = useState({
    fullName: user?.fullName || '',
    username: user?.username || '',
    bio: user?.bio || '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Picture must be under 5 MB.');
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    e.target.value = ''; // allow picking the same file again later
  };

  /** Removes the saved custom picture on the server — the initials avatar comes back instantly. */
  const removePicture = async () => {
    setRemovingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('avatar', '__clear__');
      const { data } = await api.put('/users/me', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(data.user); // user.avatar is now '' — Avatar swaps to initials everywhere
      setAvatarFile(null);
      setAvatarPreview(null);
      toast.success('Picture removed');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove the picture.');
    } finally {
      setRemovingAvatar(false);
    }
  };

  const saveProfile = async () => {
    if (profile.fullName.trim().length < 2) return toast.error('Full name must be at least 2 characters.');
    if (!/^[a-z0-9_.]{3,20}$/.test(profile.username.trim())) {
      return toast.error('Username must be 3-20 characters: lowercase letters, numbers, dot or underscore.');
    }
    setSavingProfile(true);
    try {
      const formData = new FormData();
      formData.append('fullName', profile.fullName.trim());
      formData.append('username', profile.username.trim().toLowerCase());
      formData.append('bio', profile.bio.trim());
      if (avatarFile) formData.append('avatar', avatarFile);

      const { data } = await api.put('/users/me', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(data.user);
      setAvatarFile(null);
      setAvatarPreview(null);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async () => {
    if (pw.current.length < 1) return toast.error('Enter your current password.');
    if (pw.next.length < 6) return toast.error('New password must be at least 6 characters.');
    if (pw.next !== pw.confirm) return toast.error('New passwords do not match.');
    setSavingPw(true);
    try {
      await api.put('/users/password', { currentPassword: pw.current, newPassword: pw.next });
      setPw({ current: '', next: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not change password.');
    } finally {
      setSavingPw(false);
    }
  };

  const savePrivacy = async (hideOnlineStatus) => {
    try {
      const { data } = await api.put('/users/me', { hideOnlineStatus });
      updateUser(data.user);
      toast.success(hideOnlineStatus ? 'Your online status is now hidden' : 'Your online status is visible');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update privacy setting.');
    }
  };

  const handleBrowserNotifications = async (enable) => {
    if (!enable) {
      updateSetting('browserNotifications', false);
      return;
    }
    const permission = await requestBrowserPermission();
    if (permission === 'granted') toast.success('Browser notifications enabled');
    else if (permission === 'denied') toast.error('Notifications are blocked in your browser settings');
    else if (permission === 'unsupported') toast.error('This browser does not support notifications');
  };

  return (
    <div className="settings-page">
      <header className="settings-head">
        <Link to="/" className="icon-btn" aria-label="Back to chats">
          <ArrowLeft size={19} />
        </Link>
        <h2>Settings</h2>
      </header>

      <div className="settings-scroll">
        {/* ---------------- Profile ---------------- */}
        <section className="settings-card">
          <h3>
            <UserRound size={16} /> Profile
          </h3>
          <div className="avatar-picker-row">
            <button type="button" className="avatar-picker" onClick={() => fileInput.current?.click()} aria-label="Change picture">
              {avatarPreview ? (
                <img src={avatarPreview} alt="New picture" />
              ) : (
                <>
                  <Avatar src={user?.avatar} name={user?.fullName} id={user?._id} size={72} />
                  <span className="avatar-picker-overlay">
                    <Camera size={16} />
                  </span>
                </>
              )}
            </button>
            <div className="avatar-picker-hint">
              <strong>Profile picture</strong>
              <span>{user?.email}</span>
              <small>Member since {user ? formatMemberSince(user.createdAt) : ''}</small>
              {avatarPreview ? (
                <button
                  type="button"
                  className="remove-avatar"
                  onClick={() => {
                    setAvatarFile(null);
                    setAvatarPreview(null);
                  }}
                >
                  <X size={12} /> Cancel selection
                </button>
              ) : user?.avatar ? (
                <button type="button" className="remove-avatar" onClick={removePicture} disabled={removingAvatar}>
                  <X size={12} /> {removingAvatar ? 'Removing…' : 'Remove picture'}
                </button>
              ) : null}
            </div>
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickAvatar} />
          </div>

          <div className="form-field">
            <label htmlFor="set-fullname">Full name</label>
            <input
              id="set-fullname"
              type="text"
              value={profile.fullName}
              onChange={(e) => setProfile((p) => ({ ...p, fullName: e.target.value }))}
              maxLength={60}
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-username">Username</label>
            <input
              id="set-username"
              type="text"
              value={profile.username}
              onChange={(e) => setProfile((p) => ({ ...p, username: e.target.value.toLowerCase() }))}
              maxLength={20}
            />
          </div>
          <div className="form-field">
            <label htmlFor="set-bio">About / bio</label>
            <textarea
              id="set-bio"
              value={profile.bio}
              onChange={(e) => setProfile((p) => ({ ...p, bio: e.target.value }))}
              maxLength={200}
              rows={2}
              placeholder="Tell people a bit about yourself…"
            />
          </div>
          <button type="button" className="btn btn-primary" onClick={saveProfile} disabled={savingProfile}>
            {savingProfile ? <Loader2 size={15} className="spin" /> : <Check size={15} />} Save profile
          </button>
        </section>

        {/* ---------------- Appearance ---------------- */}
        <section className="settings-card">
          <h3>
            <Palette size={16} /> Appearance
          </h3>
          <div className="theme-picker">
            <button
              type="button"
              className={`theme-option ${theme === 'light' ? 'active' : ''}`}
              onClick={() => setTheme('light')}
            >
              <span className="theme-preview light">
                <Sun size={14} />
              </span>
              Light
            </button>
            <button
              type="button"
              className={`theme-option ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => setTheme('dark')}
            >
              <span className="theme-preview dark">
                <Moon size={14} />
              </span>
              Dark
            </button>
          </div>
        </section>

        {/* ---------------- Notifications ---------------- */}
        <section className="settings-card">
          <h3>
            <Bell size={16} /> Notifications
          </h3>
          <div className="settings-row">
            <div className="settings-row-info">
              <strong>
                <MessageSquare size={14} /> In-app toast notifications
              </strong>
              <span>Show a toast for new messages in other chats</span>
            </div>
            <Toggle
              checked={settings.toastNotifications}
              onChange={(v) => updateSetting('toastNotifications', v)}
              id="toggle-toast"
            />
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <strong>
                <Volume2 size={14} /> Notification sound
              </strong>
              <span>Play a chime when a new message arrives</span>
            </div>
            <div className="settings-row-controls">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => playMessageSound()}>
                Test
              </button>
              <Toggle checked={settings.soundEnabled} onChange={(v) => updateSetting('soundEnabled', v)} id="toggle-sound" />
            </div>
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <strong>
                <Bell size={14} /> Browser notifications
              </strong>
              <span>Desktop notifications even when the tab is in the background</span>
            </div>
            <Toggle
              checked={settings.browserNotifications}
              onChange={handleBrowserNotifications}
              id="toggle-browser"
            />
          </div>
          <div className="settings-row">
            <div className="settings-row-info">
              <strong>
                <Eye size={14} /> Message previews in toasts
              </strong>
              <span>Show message text in notifications</span>
            </div>
            <Toggle
              checked={settings.messagePreviewInToasts}
              onChange={(v) => updateSetting('messagePreviewInToasts', v)}
              id="toggle-preview"
            />
          </div>
        </section>

        {/* ---------------- Privacy ---------------- */}
        <section className="settings-card">
          <h3>
            <ShieldCheck size={16} /> Privacy
          </h3>
          <div className="settings-row">
            <div className="settings-row-info">
              <strong>
                <EyeOff size={14} /> Hide online status
              </strong>
              <span>Others will not see when you are online or your last seen time</span>
            </div>
            <Toggle
              checked={Boolean(user?.hideOnlineStatus)}
              onChange={savePrivacy}
              id="toggle-privacy"
            />
          </div>
        </section>

        {/* ---------------- Security ---------------- */}
        <section className="settings-card">
          <h3>
            <Lock size={16} /> Change password
          </h3>
          <div className="form-field">
            <label htmlFor="pw-current">Current password</label>
            <div className="input-wrap">
              <Lock size={16} className="input-icon" />
              <input
                id="pw-current"
                type={showPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={pw.current}
                onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))}
              />
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="pw-next">New password</label>
            <div className="input-wrap">
              <Lock size={16} className="input-icon" />
              <input
                id="pw-next"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={pw.next}
                onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))}
              />
              <button type="button" className="eye-btn" onClick={() => setShowPw((v) => !v)} aria-label="Toggle password visibility">
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          <div className="form-field">
            <label htmlFor="pw-confirm">Confirm new password</label>
            <div className="input-wrap">
              <Lock size={16} className="input-icon" />
              <input
                id="pw-confirm"
                type={showPw ? 'text' : 'password'}
                autoComplete="new-password"
                value={pw.confirm}
                onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))}
              />
            </div>
          </div>
          <button type="button" className="btn btn-primary" onClick={changePassword} disabled={savingPw}>
            {savingPw ? <Loader2 size={15} className="spin" /> : <Lock size={15} />} Update password
          </button>
        </section>

        {/* ---------------- Account ---------------- */}
        <section className="settings-card">
          <h3>Account</h3>
          <button
            type="button"
            className="btn btn-danger btn-block"
            onClick={async () => {
              await logout();
              toast.success('Logged out. See you soon!');
            }}
          >
            <LogOut size={15} /> Log out
          </button>
        </section>
      </div>
    </div>
  );
}
