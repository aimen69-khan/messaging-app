import { useEffect, useRef, useState } from 'react';
import { Search, Loader2, Camera, X, Users, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../../common/Modal';
import Avatar from '../../common/Avatar';
import useDebounce from '../../../hooks/useDebounce';
import api from '../../../api/client';
import { useChat } from '../../../context/ChatContext';

/**
 * Create a group chat: name, description, optional picture and a
 * multi-select member picker backed by the user search API.
 */
export default function NewGroupModal({ open, onClose }) {
  const { createGroup } = useChat();
  const fileInput = useRef(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query, 250);
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
      setAvatarFile(null);
      setAvatarPreview(null);
      setQuery('');
      setResults([]);
      setSelected([]);
    }
  }, [open]);

  useEffect(() => {
    if (debounced.trim().length < 2) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    setSearching(true);
    api
      .get('/users/search', { params: { q: debounced.trim() } })
      .then(({ data }) => !cancelled && setResults(data.users))
      .catch(() => !cancelled && setResults([]))
      .finally(() => !cancelled && setSearching(false));
    return () => {
      cancelled = true;
    };
  }, [debounced]);

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Picture must be under 5 MB.');
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const toggleMember = (u) => {
    setSelected((prev) =>
      prev.some((p) => p._id === u._id) ? prev.filter((p) => p._id !== u._id) : [...prev, u]
    );
  };

  const submit = async () => {
    if (name.trim().length < 3) return toast.error('Group name must be at least 3 characters.');
    if (selected.length < 1) return toast.error('Select at least one member.');

    setSubmitting(true);
    const formData = new FormData();
    formData.append('name', name.trim());
    formData.append('description', description.trim());
    formData.append('participantIds', JSON.stringify(selected.map((u) => u._id)));
    if (avatarFile) formData.append('avatar', avatarFile);

    const conversation = await createGroup(formData);
    setSubmitting(false);
    if (conversation) onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Create group" width={480}>
      <div className="group-form">
        <div className="avatar-picker-row">
          <button type="button" className="avatar-picker" onClick={() => fileInput.current?.click()} aria-label="Group picture">
            {avatarPreview ? (
              <img src={avatarPreview} alt="Group preview" />
            ) : (
              <>
                <Avatar name={name || 'G'} id="group-new" size={64} />
                <span className="avatar-picker-overlay">
                  <Camera size={16} />
                </span>
              </>
            )}
          </button>
          <div className="avatar-picker-hint">
            <strong>Group picture</strong>
            <span>Optional — JPG or PNG</span>
            {avatarPreview && (
              <button type="button" className="remove-avatar" onClick={() => { setAvatarFile(null); setAvatarPreview(null); }}>
                <X size={12} /> Remove
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickAvatar} />
        </div>

        <div className="form-field">
          <label htmlFor="group-name">Group name</label>
          <input
            id="group-name"
            type="text"
            placeholder="e.g. Design Team"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
          />
        </div>

        <div className="form-field">
          <label htmlFor="group-desc">Description (optional)</label>
          <textarea
            id="group-desc"
            placeholder="What is this group about?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={300}
            rows={2}
          />
        </div>

        {selected.length > 0 && (
          <div className="selected-chips">
            {selected.map((u) => (
              <span key={u._id} className="chip-member">
                {u.fullName}
                <button type="button" onClick={() => toggleMember(u)} aria-label={`Remove ${u.fullName}`}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="input-wrap">
          <Search size={15} className="input-icon" />
          <input
            type="text"
            placeholder="Search people to add…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="user-pick-list">
          {searching ? (
            <div className="user-pick-loading">
              <Loader2 size={16} className="spin" />
            </div>
          ) : results.length === 0 ? (
            <p className="panel-empty">{query.trim().length >= 2 ? 'No users found' : 'Type at least 2 characters'}</p>
          ) : (
            results
              .filter((u) => !selected.some((s) => s._id === u._id))
              .map((u) => (
                <button key={u._id} type="button" className="user-pick-row" onClick={() => toggleMember(u)}>
                  <Avatar src={u.avatar} name={u.fullName} id={u._id} size={38} online={Boolean(u.isOnline)} />
                  <span className="member-info">
                    <strong>{u.fullName}</strong>
                    <small>@{u.username}</small>
                  </span>
                  <span className="pick-check">
                    <Check size={14} />
                  </span>
                </button>
              ))
          )}
        </div>

        <button type="button" className="btn btn-primary btn-block" onClick={submit} disabled={submitting}>
          {submitting ? <Loader2 size={16} className="spin" /> : <Users size={15} />}
          Create group{selected.length ? ` · ${selected.length + 1} members` : ''}
        </button>
      </div>
    </Modal>
  );
}
