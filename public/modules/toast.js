/**
 * ORGINTEL - Toast messages.
 * Short confirmations and errors shown in the corner of the screen instead of a blocking
 * browser alert. Errors stay until dismissed; everything else fades after a few seconds.
 */

const ICONS = { success: 'fa-circle-check', error: 'fa-circle-exclamation', warn: 'fa-triangle-exclamation', info: 'fa-circle-info' };

function stack() {
  let el = document.getElementById('orgintel-toasts');
  if (!el) {
    el = document.createElement('div');
    el.id = 'orgintel-toasts';
    el.className = 'xt-stack';
    document.body.appendChild(el);
  }
  return el;
}

export function toast(message, tone = 'info', { duration } = {}) {
  const kind = ICONS[tone] ? tone : 'info';
  const el = document.createElement('div');
  el.className = `xt-toast ${kind}`;
  // Errors interrupt a screen reader; confirmations wait their turn
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  el.innerHTML = `<i class="fas ${ICONS[kind]}" aria-hidden="true"></i><span></span><button class="xb-close" aria-label="Dismiss">&times;</button>`;
  el.querySelector('span').textContent = message;

  const close = () => { el.classList.add('leaving'); setTimeout(() => el.remove(), 250); };
  el.querySelector('.xb-close').addEventListener('click', close);
  stack().appendChild(el);

  const ms = duration ?? (kind === 'error' ? 0 : 5000);
  if (ms > 0) setTimeout(close, ms);
  return el;
}

export const toastSuccess = (message, opts) => toast(message, 'success', opts);
export const toastError = (message, opts) => toast(message, 'error', opts);
