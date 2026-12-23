import { useEffect, useState } from 'react';
import { avatarGradient, initials } from '../../utils/format';
import { fileUrl } from '../../api/client';

/**
 * Avatar shows EXACTLY ONE of: the uploaded picture, a custom icon, or the
 * initials/gradient fallback — never two at once. If the picture fails to
 * load, it falls back to the initials automatically.
 */
export default function Avatar({ src, name = '', id = '', size = 40, online = null, icon = null, className = '' }) {
  const [failed, setFailed] = useState(false);

  // A new upload gets a fresh error state so a previously broken image retries
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const showImage = Boolean(src) && !failed;
  const style = { width: size, height: size, fontSize: Math.max(11, size * 0.38) };

  return (
    <span className={`avatar-wrap ${className}`} style={{ width: size, height: size }}>
      {showImage ? (
        <img
          src={fileUrl(src)}
          alt={name || 'avatar'}
          style={style}
          className="avatar-img"
          draggable={false}
          onError={() => setFailed(true)}
        />
      ) : (
        <span
          className={`avatar-fallback ${icon ? 'avatar-icon' : ''}`}
          style={{ ...style, background: avatarGradient(id || name) }}
        >
          {icon || initials(name)}
        </span>
      )}
      {online !== null && <span className={online ? 'avatar-dot online' : 'avatar-dot offline'} />}
    </span>
  );
}
