export { ChatlyWidget, ChatlyWidget as Chatly } from './ChatlyWidget';
export type { ChatlyWidgetProps } from './ChatlyWidget';
export {
  answerQuestion,
  detectIntent,
  detectLanguage,
  matchProducts,
  matchFaq,
  formatPrice,
  isInStock,
  whatsappLink,
  defaultChips,
} from './engine';
export {
  extractPageFacts,
  knowledgeFromHtml,
  extractKnowledgeFromDocument,
  extractWhatsapp,
  findPrices,
  parseAmount,
} from './extract';
export type { PageFacts } from './extract';
export { knowledgeToConfig, mergeKnowledge, summarizeKnowledge, currencySymbol } from './knowledge';
export type { ChatlyKnowledge, KnowledgeProduct, KnowledgeFaq } from './knowledge';
export { PRODUCT_NAME, PACKAGE_NAME, MCP_PACKAGE_NAME, TAGLINE } from './brand';
export type {
  ChatlyConfig,
  ShopProduct,
  DeliveryInfo,
  ShopAnswer,
  AnswerIntent,
  ChatContext,
  ChatlyLanguage,
  ChatlyLocale,
  DetectedLanguage,
  ChatlyTheme,
  ChatlyColorScheme,
} from './types';
