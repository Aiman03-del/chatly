/**
 * Widget styles, embedded so the script-tag and npm builds are truly
 * one-line installs with no separate CSS import.
 */
export const CHATLY_CSS = `/* Chatly widget styles. Warm, quiet, hand-made feel. No gradients, no neon. */

.ch-root {
  --ch-accent: #9a3b26;
  --ch-accent-ink: #ffffff;
  --ch-bg: #fffdf8;
  --ch-surface: #ffffff;
  --ch-ink: #262019;
  --ch-muted: #7a6f61;
  --ch-border: #e8ddcb;
  --ch-user-bg: #9a3b26;
  --ch-user-ink: #ffffff;
  --ch-shop-bg: #f5eedd;
  --ch-chip-bg: #ffffff;
  --ch-shadow: 0 18px 50px rgba(62, 44, 24, 0.22), 0 4px 14px rgba(62, 44, 24, 0.12);
  --ch-radius: 18px;
  font-family: ui-sans-system, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: var(--ch-ink);
  z-index: 2147483000;
}

.ch-theme-green {
  --ch-accent: #1d5c3f;
  --ch-user-bg: #1d5c3f;
  --ch-shop-bg: #e9f2ea;
  --ch-border: #d7e4d8;
  --ch-bg: #fbfdfb;
}

.ch-theme-ink {
  --ch-accent: #23201c;
  --ch-user-bg: #23201c;
  --ch-shop-bg: #f0ede8;
  --ch-border: #e2ddd4;
  --ch-bg: #fdfcf9;
}

@media (prefers-color-scheme: dark) {
  .ch-scheme-auto {
    --ch-bg: #1d1915;
    --ch-surface: #272119;
    --ch-ink: #f3ead9;
    --ch-muted: #b3a58d;
    --ch-border: #3d3427;
    --ch-shop-bg: #2e2719;
    --ch-chip-bg: #272119;
    --ch-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
  }
  .ch-scheme-auto.ch-theme-green { --ch-shop-bg: #1e2e24; --ch-border: #2f4234; }
  .ch-scheme-auto.ch-theme-ink { --ch-accent: #f3ead9; --ch-accent-ink: #23201c; --ch-user-bg: #f3ead9; --ch-user-ink: #23201c; }
}

.ch-scheme-dark {
  --ch-bg: #1d1915;
  --ch-surface: #272119;
  --ch-ink: #f3ead9;
  --ch-muted: #b3a58d;
  --ch-border: #3d3427;
  --ch-shop-bg: #2e2719;
  --ch-chip-bg: #272119;
  --ch-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
}

.ch-sr-only {
  position: absolute;
  width: 1px; height: 1px;
  padding: 0; margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.ch-launcher {
  position: fixed;
  z-index: 2147483000;
  bottom: 22px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 13px 18px;
  border: none;
  border-radius: 999px;
  background: var(--ch-accent);
  color: var(--ch-accent-ink);
  font: inherit;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: var(--ch-shadow);
  transition: transform 160ms ease, filter 160ms ease;
}
.ch-pos-bottom-right .ch-launcher { right: 22px; }
.ch-pos-bottom-left .ch-launcher { left: 22px; }
.ch-launcher:hover { transform: translateY(-2px); filter: brightness(1.06); }
.ch-launcher:focus-visible,
.ch-close:focus-visible,
.ch-send:focus-visible,
.ch-chip:focus-visible,
.ch-lead-btn:focus-visible,
.ch-card-add:focus-visible,
.ch-card-order:focus-visible {
  outline: 3px solid var(--ch-accent);
  outline-offset: 2px;
}

.ch-panel {
  position: fixed;
  z-index: 2147483000;
  bottom: 88px;
  width: min(384px, calc(100vw - 32px));
  height: min(600px, calc(100dvh - 120px));
  display: flex;
  flex-direction: column;
  background: var(--ch-bg);
  border: 1px solid var(--ch-border);
  border-radius: var(--ch-radius);
  box-shadow: var(--ch-shadow);
  overflow: hidden;
  animation: ch-rise 220ms ease both;
}
.ch-pos-bottom-right .ch-panel { right: 22px; }
.ch-pos-bottom-left .ch-panel { left: 22px; }

@keyframes ch-rise {
  from { opacity: 0; transform: translateY(14px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.ch-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;
  background: var(--ch-surface);
  border-bottom: 1px solid var(--ch-border);
}
.ch-avatar {
  width: 42px; height: 42px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: var(--ch-accent);
  color: var(--ch-accent-ink);
  font-family: Georgia, "Times New Roman", serif;
  font-size: 19px;
  font-weight: 700;
}
.ch-header-text { flex: 1; min-width: 0; }
.ch-shop-name {
  font-family: Georgia, "Times New Roman", serif;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ch-shop-status {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
  font-size: 12.5px;
  color: var(--ch-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ch-dot {
  width: 8px; height: 8px;
  flex: none;
  border-radius: 50%;
  background: #2e9e5b;
}
.ch-close {
  flex: none;
  width: 34px; height: 34px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: var(--ch-muted);
  cursor: pointer;
}
.ch-close:hover { background: var(--ch-shop-bg); color: var(--ch-ink); }

.ch-messages {
  flex: 1;
  overflow-y: auto;
  padding: 18px 16px 8px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ch-row { display: flex; flex-direction: column; gap: 8px; max-width: 88%; }
.ch-row-user { align-self: flex-end; align-items: flex-end; }
.ch-row-shop { align-self: flex-start; align-items: flex-start; }

.ch-bubble {
  padding: 11px 14px;
  border-radius: 16px;
  font-size: 14.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.ch-bubble-shop {
  background: var(--ch-shop-bg);
  border-bottom-left-radius: 5px;
}
.ch-bubble-user {
  background: var(--ch-user-bg);
  color: var(--ch-user-ink);
  border-bottom-right-radius: 5px;
}
.ch-line { display: block; }
.ch-line + .ch-line { margin-top: 2px; }

.ch-typing { display: inline-flex; gap: 5px; padding: 14px 16px; }
.ch-typing span {
  width: 7px; height: 7px;
  border-radius: 50%;
  background: var(--ch-muted);
  animation: ch-blink 1.1s infinite ease-in-out;
}
.ch-typing span:nth-child(2) { animation-delay: 0.15s; }
.ch-typing span:nth-child(3) { animation-delay: 0.3s; }
@keyframes ch-blink {
  0%, 80%, 100% { opacity: 0.25; transform: translateY(0); }
  40% { opacity: 1; transform: translateY(-2px); }
}

.ch-cards { display: flex; flex-direction: column; gap: 8px; width: 100%; }
.ch-card {
  display: flex;
  gap: 12px;
  padding: 12px;
  background: var(--ch-surface);
  border: 1px solid var(--ch-border);
  border-radius: 14px;
}
.ch-card-img {
  width: 56px; height: 56px;
  flex: none;
  object-fit: cover;
  border-radius: 10px;
}
.ch-card-body { flex: 1; min-width: 0; }
.ch-card-top {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  align-items: baseline;
}
.ch-card-name { font-size: 14px; font-weight: 650; line-height: 1.35; }
.ch-card-price { font-size: 14.5px; font-weight: 750; color: var(--ch-accent); white-space: nowrap; }
.ch-card-meta { margin-top: 3px; font-size: 12.5px; color: var(--ch-muted); }
.ch-badge {
  display: inline-block;
  margin-top: 7px;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 650;
}
.ch-badge-in { background: #e2f2e5; color: #1d5c3f; }
.ch-badge-out { background: #f7e3dc; color: #9a3b26; }
.ch-card-order {
  display: inline-block;
  margin-top: 9px;
  margin-left: 8px;
  font-size: 13px;
  font-weight: 650;
  color: var(--ch-accent);
  text-decoration: none;
  border-bottom: 1.5px solid currentColor;
}
.ch-card-order:hover { filter: brightness(1.15); }
.ch-card-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 9px;
}
.ch-card-actions .ch-card-order { margin: 0; }
.ch-card-add {
  padding: 6px 13px;
  border: 1.5px solid var(--ch-accent);
  border-radius: 999px;
  background: transparent;
  color: var(--ch-accent);
  font: inherit;
  font-size: 13px;
  font-weight: 650;
  cursor: pointer;
}
.ch-card-add:hover { background: var(--ch-shop-bg); }
.ch-card-add-done { background: var(--ch-accent); color: var(--ch-accent-ink); }

.ch-lead {
  width: 100%;
  padding: 12px;
  background: var(--ch-surface);
  border: 1px solid var(--ch-border);
  border-radius: 14px;
  box-sizing: border-box;
}
.ch-lead-row { display: flex; gap: 8px; }
.ch-lead-input {
  flex: 1;
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--ch-border);
  border-radius: 10px;
  background: var(--ch-bg);
  color: var(--ch-ink);
  font: inherit;
  font-size: 14px;
}
.ch-lead-input:focus-visible { outline: 3px solid var(--ch-accent); outline-offset: 1px; }
.ch-lead-btn {
  width: 100%;
  margin-top: 9px;
  padding: 11px;
  border: none;
  border-radius: 10px;
  background: #1d5c3f;
  color: #fff;
  font: inherit;
  font-size: 14px;
  font-weight: 650;
  cursor: pointer;
}
.ch-lead-btn:hover { filter: brightness(1.08); }

.ch-order-product {
  margin: 0 0 4px;
  font-size: 13.5px;
  font-weight: 650;
  line-height: 1.45;
}
.ch-order-label {
  display: block;
  margin-top: 10px;
  font-size: 12.5px;
  font-weight: 650;
  color: var(--ch-muted);
}
.ch-order-input {
  display: block;
  width: 100%;
  margin-top: 4px;
  box-sizing: border-box;
}
.ch-order-done {
  margin: 0;
  font-size: 14px;
  line-height: 1.55;
}
.ch-order-summary {
  margin-top: 9px;
  padding: 10px 12px;
  background: var(--ch-bg);
  border: 1px solid var(--ch-border);
  border-radius: 10px;
  font-size: 13.5px;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.ch-order-contact {
  margin-top: 9px;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--ch-muted);
  overflow-wrap: anywhere;
}

.ch-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  padding: 10px 16px 2px;
}
.ch-chip {
  padding: 7px 12px;
  border: 1px solid var(--ch-border);
  border-radius: 999px;
  background: var(--ch-chip-bg);
  color: var(--ch-ink);
  font: inherit;
  font-size: 13px;
  cursor: pointer;
  transition: border-color 140ms ease, background 140ms ease;
}
.ch-chip:hover { border-color: var(--ch-accent); background: var(--ch-shop-bg); }

.ch-composer {
  display: flex;
  gap: 9px;
  padding: 12px 14px 6px;
}
.ch-input {
  flex: 1;
  min-width: 0;
  padding: 12px 15px;
  border: 1px solid var(--ch-border);
  border-radius: 999px;
  background: var(--ch-surface);
  color: var(--ch-ink);
  font: inherit;
  font-size: 14.5px;
}
.ch-input::placeholder { color: var(--ch-muted); }
.ch-input:focus-visible { outline: 3px solid var(--ch-accent); outline-offset: 1px; }
.ch-send {
  flex: none;
  width: 45px; height: 45px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: var(--ch-accent);
  color: var(--ch-accent-ink);
  cursor: pointer;
  transition: filter 140ms ease, opacity 140ms ease;
}
.ch-send:hover:not(:disabled) { filter: brightness(1.08); }
.ch-send:disabled { opacity: 0.4; cursor: default; }

.ch-powered {
  padding: 4px 16px 12px;
  text-align: center;
  font-size: 11.5px;
  color: var(--ch-muted);
}

@media (max-width: 560px) {
  .ch-panel {
    inset: 0;
    width: 100%;
    height: 100dvh;
    border: none;
    border-radius: 0;
  }
  .ch-pos-bottom-right .ch-panel,
  .ch-pos-bottom-left .ch-panel { right: 0; left: 0; }
  .ch-launcher { bottom: 16px; }
  .ch-pos-bottom-right .ch-launcher { right: 16px; }
  .ch-pos-bottom-left .ch-launcher { left: 16px; }
  .ch-row { max-width: 92%; }
  .ch-open .ch-launcher { display: none; }
}

@media (prefers-reduced-motion: reduce) {
  .ch-panel { animation: none; }
  .ch-messages { scroll-behavior: auto; }
  .ch-typing span { animation: none; opacity: 0.7; }
  .ch-launcher { transition: none; }
  .ch-launcher:hover { transform: none; }
}
`;

export function ensureChatlyStyles(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('chatly-styles')) return;
  const style = document.createElement('style');
  style.id = 'chatly-styles';
  style.textContent = CHATLY_CSS;
  document.head.appendChild(style);
}
