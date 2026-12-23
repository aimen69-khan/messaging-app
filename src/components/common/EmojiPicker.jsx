import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Clock } from 'lucide-react';

const CATEGORIES = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😀',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩',
      '😘', '😗', '😚', '😙', '🥲', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐',
      '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '😮', '😯', '😴', '🤤', '😪', '😵', '🤐', '🥴',
      '😎', '🤓', '🧐', '😕', '😟', '🙁', '😮', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢',
      '😭', '😱', '😖', '😣', '😞', '😓', '😩', '😫', '🥱', '😤', '😡', '🤯', '😳', '🥵', '🥶', '😏',
    ],
  },
  {
    id: 'gestures',
    label: 'People',
    icon: '👍',
    emojis: [
      '👍', '👎', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '👇', '☝️', '👋',
      '🤚', '🖐️', '✋', '🖖', '👏', '🙌', '🤲', '🤝', '🙏', '✍️', '💪', '🦾', '🫶', '🤌', '👊', '✊',
      '🫰', '🫵', '👀', '👁️', '🧠', '🫀', '🫁', '🦷', '👶', '🧑', '👨', '👩', '🧓', '👴', '👵', '👴',
      '🙌', '🙆', '🙅', '💁', '🙋', '🧏', '🤦', '🤷', '💃', '🕺', '👯', '🧘', '🏃', '🚶', '🧎', '🏃‍♀️',
    ],
  },
  {
    id: 'hearts',
    label: 'Hearts',
    icon: '❤️',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖',
      '💘', '💝', '💟', '♥️', '😍', '🥰', '😘', '💋', '😻', '😽', '🫂', '🫂', '💐', '🌹', '🥀', '🌷',
    ],
  },
  {
    id: 'animals',
    label: 'Animals',
    icon: '🐶',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🙈',
      '🙉', '🙊', '🐒', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🪱', '🐛', '🦋', '🐌',
      '🐞', '🐜', '🦂', '🐢', '🐍', '🦎', '🐙', '🦑', '🦐', '🦞', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳',
      '🐋', '🦈', '🐊', '🐅', '🐆', '🦓', '🦍', '🐘', '🦛', '🐪', '🐫', '🦒', '🦘', '🐃', '🐄', '🐎',
    ],
  },
  {
    id: 'food',
    label: 'Food',
    icon: '🍕',
    emojis: [
      '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥',
      '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🫒', '🧄', '🧅', '🥔', '🍠',
      '🍞', '🥐', '🥖', '🫓', '🥨', '🧀', '🥚', '🍳', '🧇', '🥞', '🧈', '🍗', '🍖', '🌭', '🍔', '🍟',
      '🍕', '🥪', '🌮', '🌯', '🫔', '🥙', '🧆', '🍜', '🍝', '🍣', '🍱', '🍛', '🍚', '🍘', '🍥', '🥟',
    ],
  },
  {
    id: 'activities',
    label: 'Activity',
    icon: '⚽',
    emojis: [
      '⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🪀', '🏓', '🏸', '🥊', '🥋', '🎽',
      '🛹', '🛼', '🛷', '⛸️', '🥌', '🎿', '⛷️', '🏂', '🚴', '🚵', '🧗', '🏇', '🏊', '🏄', '🤽', '🚣',
      '🏆', '🥇', '🥈', '🥉', '🏅', '🎖️', '🎗️', '🎯', '🎮', '🕹️', '🎲', '🧩', '🎰', '🎨', '🎤', '🎧',
    ],
  },
  {
    id: 'objects',
    label: 'Objects',
    icon: '💡',
    emojis: [
      '⌚', '📱', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '💾', '💿', '📀', '📷', '📸', '📹', '🎥', '📞', '☎️',
      '📟', '📠', '📺', '📻', '🎙️', '⏰', '🕰️', '⌛', '⏳', '📡', '🔋', '🔌', '💡', '🔦', '🕯️', '🧯',
      '🗑️', '📦', '📁', '📂', '🗂️', '📔', '📚', '📖', '📓', '📃', '📄', '📜', '📊', '📈', '📉', '🗒️',
      '🗓️', '📆', '📌', '📍', '📎', '🖇️', '📏', '📐', '✂️', '🗃️', '🗄️', '🗑️', '🔒', '🔓', '🔑', '🗝️',
    ],
  },
  {
    id: 'symbols',
    label: 'Symbols',
    icon: '✨',
    emojis: [
      '✨', '⭐', '🌟', '💫', '⚡', '🔥', '💥', '☄️', '🌈', '☀️', '🌤️', '⛅', '🌦️', '🌧️', '⛈️', '🌩️',
      '❄️', '☃️', '⛄', '🌬️', '💨', '💧', '💦', '🌊', '🌙', '🌚', '🌛', '🌜', '🌞', '📚', '✅', '☑️',
      '✔️', '❌', '❎', '➕', '➖', '➗', '✖️', '♾️', '‼️', '⁉️', '❓', '❔', '❕', '❗', '〰️', '💱',
      '♻️', '🔐', '⚠️', '🚸', '🔱', '⚜️', '🔰', '✳️', '✴️', '💠', '🔁', '🔛', '🔝', '🔜', '🔙', '🔚',
    ],
  },
];

const RECENT_KEY = 'pulsechat_recent_emojis';

function loadRecent() {
  try {
    return JSON.parse(localStorage.getItem(RECENT_KEY)) || [];
  } catch (err) {
    return [];
  }
}

/**
 * Lightweight emoji picker — categories, search and a recents row,
 * all without external dependencies.
 */
export default function EmojiPicker({ onSelect, onClose }) {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('smileys');
  const [recent, setRecent] = useState(loadRecent);
  const ref = useRef(null);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onClose?.();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [onClose]);

  const allEmojis = useMemo(() => CATEGORIES.flatMap((c) => c.emojis), []);

  const results = query
    ? allEmojis.filter((e) => e.includes(query.trim()))
    : CATEGORIES.find((c) => c.id === activeCategory)?.emojis || [];

  const handleSelect = (emoji) => {
    onSelect?.(emoji);
    const next = [emoji, ...recent.filter((e) => e !== emoji)].slice(0, 16);
    setRecent(next);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  };

  return (
    <div className="emoji-picker" ref={ref} role="dialog" aria-label="Emoji picker">
      <div className="emoji-search">
        <Search size={14} />
        <input
          type="text"
          placeholder="Search emoji…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
        />
        {query && (
          <button type="button" className="emoji-clear" onClick={() => setQuery('')}>
            ✕
          </button>
        )}
      </div>

      {!query && recent.length > 0 && (
        <div className="emoji-section">
          <div className="emoji-section-title">
            <Clock size={11} /> Recent
          </div>
          <div className="emoji-grid">
            {recent.map((emoji) => (
              <button key={`recent-${emoji}`} type="button" onClick={() => handleSelect(emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="emoji-section">
        <div className="emoji-section-title">
          {query ? `Results (${results.length})` : CATEGORIES.find((c) => c.id === activeCategory)?.label}
        </div>
        <div className="emoji-grid">
          {results.map((emoji, i) => (
            <button key={`${activeCategory}-${i}-${emoji}`} type="button" onClick={() => handleSelect(emoji)}>
              {emoji}
            </button>
          ))}
          {results.length === 0 ? <span className="emoji-empty">No emoji found</span> : null}
        </div>
      </div>

      <div className="emoji-tabs">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={activeCategory === cat.id && !query ? 'active' : ''}
            title={cat.label}
            onClick={() => {
              setActiveCategory(cat.id);
              setQuery('');
            }}
          >
            {cat.icon}
          </button>
        ))}
      </div>
    </div>
  );
}
