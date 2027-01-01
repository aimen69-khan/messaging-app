import { useEffect, useState } from 'react';
import { X, Download, ImageOff } from 'lucide-react';

/** Fullscreen image lightbox with download. */
export default function ImageViewer({ src, onClose }) {
  const [broken, setBroken] = useState(false);

  // A different image means a fresh error state — retry loading it
  useEffect(() => {
    setBroken(false);
  }, [src]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  if (!src) return null;

  const fileName = src.split('/').pop();

  return (
    <div className="image-viewer" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="image-viewer-bar">
        <a className="icon-btn" href={src} download={fileName} target="_blank" rel="noreferrer" aria-label="Download image">
          <Download size={18} />
        </a>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close viewer">
          <X size={20} />
        </button>
      </div>
      <img
        src={src}
        alt={fileName}
        onClick={onClose}
        onError={() => setBroken(true)}
        style={broken ? { display: 'none' } : undefined}
      />
      {broken && (
        <div className="image-viewer-broken" onClick={onClose}>
          <ImageOff size={28} />
          <span>This image is no longer available</span>
        </div>
      )}
    </div>
  );
}
