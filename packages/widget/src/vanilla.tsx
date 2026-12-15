import { createRoot } from 'react-dom/client';
import { ChatlyWidget, type ChatlyWidgetProps } from './ChatlyWidget';
import { ensureChatlyStyles } from './styles';

/**
 * Vanilla / script-tag entry.
 *
 * Zero-config — Chatly reads the page it sits on:
 *   <script src="https://unpkg.com/chatly-widget/dist/chatly.global.js"></script>
 *   <script>Chatly.mount();</script>
 *
 * Only the WhatsApp number is worth passing, and only when your site
 * doesn't already show one:
 *   <script>Chatly.mount({ whatsapp: '+15551234567' });</script>
 */
export function mount(props: ChatlyWidgetProps = {}, container?: HTMLElement): () => void {
  ensureChatlyStyles();
  const host = container ?? document.createElement('div');
  if (!container) document.body.appendChild(host);
  const root = createRoot(host);
  root.render(<ChatlyWidget {...props} />);
  return () => {
    root.unmount();
    if (!container) host.remove();
  };
}

export { answerQuestion } from './engine';
export type { ChatlyConfig, ShopProduct } from './types';
export type { ChatlyWidgetProps } from './ChatlyWidget';
