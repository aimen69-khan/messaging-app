/** Scrolls to a message inside the chat and flashes it. */
export function scrollToMessage(messageId) {
  if (!messageId) return false;
  const el = document.querySelector(`[data-mid="${messageId}"]`);
  if (!el) return false;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('flash-highlight');
  setTimeout(() => el.classList.remove('flash-highlight'), 1600);
  return true;
}
