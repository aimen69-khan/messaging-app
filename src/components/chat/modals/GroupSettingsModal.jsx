import { useEffect, useRef, useState } from 'react';
import { Camera, Loader2, LogOut, Shield, Trash2, X, Check } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../../common/Modal';
import Avatar from '../../common/Avatar';
import api from '../../../api/client';
import { useChat } from '../../../context/ChatContext';
import ConfirmDialog from '../../common/ConfirmDialog';

/**
 * Group settings: rename / edit description / picture (admin), member
 * management (add via search, remove), leave group.
 */
export default function GroupSettingsModal({ open, onClose, conversation }) {
  const { leaveGroup, isAdminOf } = useChat();
  const fileInput = useRef(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  useEffect(() => {
    if (open && conversation) {
      setName(conversation.name || '');
      setDescription(conversation.description || '');
      setAvatarFile(null);
    }
  }, [open, conversation]);

  if (!conversation) return null;
  const isAdmin = isAdminOf(conversation);

  const pickAvatar = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Picture must be under 5 MB.');
    setAvatarFile(file);
  };

  const save = async () => {
    if (name.trim().length < 3) return toast.error('Group name must be at least 3 characters.');
    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('description', description.trim());
      if (avatarFile) formData.append('avatar', avatarFile);
      await api.put(`/groups/${conversation._id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Group updated');
      setAvatarFile(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not update the group.');
    } finally {
      setSaving(false);
    }
  };

  const removeMember = async (userId) => {
    try {
      await api.delete(`/groups/${conversation._id}/members/${userId}`);
      toast.success('Member removed');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Could not remove member.');
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Group settings" width={480}>
      <div className="group-form">
        <div className="avatar-picker-row">
          <button
            type="button"
            className="avatar-picker"
            disabled={!isAdmin}
            onClick={() => fileInput.current?.click()}
            aria-label="Group picture"
          >
            {avatarFile ? (
              <img src={URL.createObjectURL(avatarFile)} alt="New group picture" />
            ) : (
              <>
                <Avatar src={conversation.avatar} name={conversation.name} id={conversation._id} size={64} />
                {isAdmin && (
                  <span className="avatar-picker-overlay">
                    <Camera size={16} />
                  </span>
                )}
              </>
            )}
          </button>
          <div className="avatar-picker-hint">
            <strong>Group picture</strong>
            <span>{isAdmin ? 'Optional — JPG or PNG' : 'Only admins can change it'}</span>
            {avatarFile && (
              <button type="button" className="remove-avatar" onClick={() => setAvatarFile(null)}>
                <X size={12} /> Remove
              </button>
            )}
          </div>
          <input ref={fileInput} type="file" accept="image/*" hidden onChange={pickAvatar} disabled={!isAdmin} />
        </div>

        <div className="form-field">
          <label htmlFor="gs-name">Group name</label>
          <input
            id="gs-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            disabled={!isAdmin}
            maxLength={60}
          />
        </div>

        <div className="form-field">
          <label htmlFor="gs-desc">Description</label>
          <textarea
            id="gs-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!isAdmin}
            maxLength={300}
            rows={2}
            placeholder="What is this group about?"
          />
        </div>

        {isAdmin && (
          <button type="button" className="btn btn-primary btn-block" onClick={save} disabled={saving}>
            {saving ? <Loader2 size={15} className="spin" /> : <Check size={15} />} Save changes
          </button>
        )}

        <div className="panel-section">
          <h4>Members ({conversation.participants?.length})</h4>
          <ul className="member-list">
            {(conversation.participants || []).map((p) => (
              <li key={p.user?._id} className="member-row-static">
                <Avatar src={p.user?.avatar} name={p.user?.fullName} id={p.user?._id} size={34} />
                <span className="member-info">
                  <strong>{p.user?.fullName}</strong>
                  <small>@{p.user?.username}</small>
                </span>
                {p.role === 'admin' && (
                  <span className="admin-badge">
                    <Shield size={10} /> Admin
                  </span>
                )}
                {isAdmin && p.role !== 'admin' && (
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => removeMember(p.user?._id)}
                    aria-label={`Remove ${p.user?.fullName}`}
                  >
                    <X size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <p className="group-hint">Add members from the info panel (➕ next to “Members”).</p>
        </div>

        <button type="button" className="btn btn-danger btn-block" onClick={() => setConfirmLeave(true)}>
          <LogOut size={15} /> Leave group
        </button>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        onClose={() => setConfirmLeave(false)}
        onConfirm={async () => {
          setConfirmLeave(false);
          onClose();
          await leaveGroup(conversation._id);
        }}
        title="Leave this group?"
        message="You will no longer receive messages from this group."
        confirmText="Leave group"
      />
    </Modal>
  );
}
