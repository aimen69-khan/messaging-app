import { useEffect, useRef, useState } from 'react';
import { Smile, Paperclip, Send, X, Image as ImageIcon, FileText, Check, Loader2, Reply, Pencil } from 'lucide-react';
import { useChat } from '../../context/ChatContext';
import EmojiPicker from '../common/EmojiPicker';
import Modal from '../common/Modal';
import { formatFileSize } from '../../utils/format';

const TYPING_THROTTLE = 1200; // ms between typing events while typing
const ALLOWED_EXT = '.jpg,.jpeg,.png,.gif,.webp,.avif,.pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.md,.zip,.mp3,.wav,.mp4,.webm,.json';

/**
 * Composer: emoji picker, attachments (image preview before sending),
 * reply/edit bars, auto-growing textarea, typing indicator emission.
 */
export default function MessageInput() {
  const { activeConversation, sendMessage, replyTo, setReplyTo, editing, setEditing, editMessage, emitTyping } = useChat();

  const [text, setText] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [imagePreview, setImagePreview] = useState(null); // { file, url }
  const [filePreview, setFilePreview] = useState(null); // { file }
  const [sending, setSending] = useState(false);

  const textareaRef = useRef(null);
  const imageInput = useRef(null);
  const fileInput = useRef(null);
  const lastTypingSent = useRef(0);
  const attachRef = useRef(null);

  const disabled = !activeConversation;

  // Seed text when entering edit mode
  useEffect(() => {
    if (editing) {
      setText(editing.content || '');
      textareaRef.current?.focus();
    }
  }, [editing]);

  // Refocus composer when switching edit off
  useEffect(() => {
    if (!editing && !replyTo) textareaRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeConversation?._id]);

  // Close attach menu on outside click
  useEffect(() => {
    if (!showAttachMenu) return undefined;
    const onDown = (e) => {
      if (attachRef.current && !attachRef.current.contains(e.target)) setShowAttachMenu(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [showAttachMenu]);

  const autoGrow = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  };

  const handleTextChange = (e) => {
    setText(e.target.value);
    autoGrow();
    const now = Date.now();
    if (e.target.value && now - lastTypingSent.current > TYPING_THROTTLE) {
      lastTypingSent.current = now;
      emitTyping(true);
    }
  };

  const insertEmoji = (emoji) => {
    const el = textareaRef.current;
    if (!el) {
      setText((t) => t + emoji);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = text.slice(0, start) + emoji + text.slice(end);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = el.selectionEnd = start + emoji.length;
    });
  };

  const handleSend = async () => {
    if (disabled || sending) return;
    const content = text.trim();

    if (editing) {
      if (content) await editMessage(editing, content);
      setEditing(null);
      setText('');
      return;
    }

    if (!content && !imagePreview && !filePreview) return;

    setSending(true);
    await sendMessage({
      content,
      file: imagePreview?.file || filePreview?.file || null,
      replyToId: replyTo?._id || null,
      replyToMessage: replyTo || null,
    });
    if (imagePreview) URL.revokeObjectURL(imagePreview.url);
    setImagePreview(null);
    setFilePreview(null);
    setText('');
    emitTyping(false);
    lastTypingSent.current = 0;
    autoGrow();
    setSending(false);
    textareaRef.current?.focus();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const pickImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowAttachMenu(false);
    if (!file.type.startsWith('image/')) {
      import('react-hot-toast').then(({ default: toast }) => toast.error('Please pick an image file.'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      import('react-hot-toast').then(({ default: toast }) => toast.error('Images must be under 10 MB.'));
      return;
    }
    setImagePreview({ file, url: URL.createObjectURL(file) });
    if (imageInput.current) imageInput.current.value = '';
  };

  const pickFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setShowAttachMenu(false);
    if (file.size > 10 * 1024 * 1024) {
      import('react-hot-toast').then(({ default: toast }) => toast.error('Files must be under 10 MB.'));
      return;
    }
    setFilePreview({ file });
    if (fileInput.current) fileInput.current.value = '';
  };

  const sendWithFile = async (caption = '') => {
    if (!imagePreview) return;
    setSending(true);
    await sendMessage({
      content: caption,
      file: imagePreview.file,
      replyToId: replyTo?._id || null,
      replyToMessage: replyTo || null,
    });
    URL.revokeObjectURL(imagePreview.url);
    setImagePreview(null);
    setReplyTo(null);
    setSending(false);
  };

  return (
    <div className="message-input-area">
      {replyTo && !editing && (
        <div className="context-bar">
          <Reply size={14} />
          <div className="context-bar-body">
            <strong>Replying to {replyTo.sender?.fullName || 'message'}</strong>
            <span>
              {replyTo.type === 'image'
                ? '📷 Photo'
                : replyTo.type === 'file'
                  ? `📎 ${replyTo.attachment?.name || 'File'}`
                  : replyTo.content?.slice(0, 90)}
            </span>
          </div>
          <button type="button" className="icon-btn" onClick={() => setReplyTo(null)} aria-label="Cancel reply">
            <X size={15} />
          </button>
        </div>
      )}

      {editing && (
        <div className="context-bar editing">
          <Pencil size={14} />
          <div className="context-bar-body">
            <strong>Editing message</strong>
            <span>{editing.content?.slice(0, 90)}</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              setEditing(null);
              setText('');
            }}
            aria-label="Cancel edit"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {filePreview && (
        <div className="context-bar file">
          <FileText size={14} />
          <div className="context-bar-body">
            <strong>{filePreview.file.name}</strong>
            <span>{formatFileSize(filePreview.file.size)} — ready to send</span>
          </div>
          <button type="button" className="icon-btn" onClick={() => setFilePreview(null)} aria-label="Remove file">
            <X size={15} />
          </button>
        </div>
      )}

      <div className={`composer ${disabled ? 'disabled' : ''}`}>
        <div className="composer-tools">
          <div className="emoji-tool-wrap">
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowEmoji((v) => !v)}
              disabled={disabled}
              aria-label="Insert emoji"
            >
              <Smile size={19} />
            </button>
            {showEmoji && (
              <EmojiPicker
                onSelect={insertEmoji}
                onClose={() => setShowEmoji(false)}
              />
            )}
          </div>

          <div className="attach-tool-wrap" ref={attachRef}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setShowAttachMenu((v) => !v)}
              disabled={disabled}
              aria-label="Attach file"
            >
              <Paperclip size={19} />
            </button>
            {showAttachMenu && (
              <div className="attach-menu">
                <button type="button" onClick={() => imageInput.current?.click()}>
                  <ImageIcon size={16} /> Photo
                </button>
                <button type="button" onClick={() => fileInput.current?.click()}>
                  <FileText size={16} /> Document
                </button>
              </div>
            )}
          </div>
          <input ref={imageInput} type="file" accept="image/*" hidden onChange={pickImage} />
          <input ref={fileInput} type="file" accept={ALLOWED_EXT} hidden onChange={pickFile} />
        </div>

        <textarea
          ref={textareaRef}
          rows={1}
          placeholder={disabled ? 'Select a conversation to start typing' : 'Type a message…'}
          value={text}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          aria-label="Message text"
          maxLength={4000}
        />

        <button
          type="button"
          className="send-btn"
          onClick={handleSend}
          disabled={disabled || sending || (!text.trim() && !imagePreview && !filePreview)}
          aria-label={editing ? 'Save edit' : 'Send message'}
        >
          {sending ? <Loader2 size={17} className="spin" /> : editing ? <Check size={18} /> : <Send size={18} />}
        </button>
      </div>

      {/* Image preview + caption before sending */}
      <Modal open={Boolean(imagePreview)} onClose={() => setImagePreview(null)} title="Send photo" width={420}>
        {imagePreview && (
          <div className="image-send-preview">
            <img src={imagePreview.url} alt="Selected" />
            <input
              type="text"
              id="image-caption"
              placeholder="Add a caption…"
              maxLength={4000}
              onKeyDown={(e) => e.key === 'Enter' && sendWithFile(e.target.value)}
            />
            <div className="image-send-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setImagePreview(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={sending}
                onClick={() => sendWithFile(document.getElementById('image-caption')?.value || '')}
              >
                {sending ? <Loader2 size={16} className="spin" /> : 'Send photo'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
