/**
 * Safely escape HTML strings before interpolating into templates.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/**
 * Generate a short unique id for entities.
 */
export function uid(prefix = 'id') {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Format file bytes into human-readable Russian string.
 */
export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

/**
 * Russian pluralization helper: pluralRu(3, ['область', 'области', 'областей'])
 */
export function pluralRu(count, forms) {
  const n = Math.abs(count) % 100;
  const n1 = n % 10;
  if (n > 10 && n < 20) return `${count} ${forms[2]}`;
  if (n1 > 1 && n1 < 5) return `${count} ${forms[1]}`;
  if (n1 === 1) return `${count} ${forms[0]}`;
  return `${count} ${forms[2]}`;
}

/**
 * Infer clean file badge label & accent tone from filename.
 */
export function getFileMetaBadge(filename = '') {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  if (ext === 'fig') return { label: 'FIG', tone: 'purple' };
  if (ext === 'pdf') return { label: 'PDF', tone: 'rose' };
  if (['doc', 'docx', 'rtf'].includes(ext)) return { label: 'DOC', tone: 'blue' };
  if (['md', 'txt', 'csv', 'json'].includes(ext)) return { label: ext.toUpperCase(), tone: 'emerald' };
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) return { label: 'IMG', tone: 'amber' };
  return { label: ext ? ext.toUpperCase().slice(0, 4) : 'FILE', tone: 'slate' };
}

/**
 * Shared flowing liquid aurora shader markup for AI surfaces.
 */
export function renderAuroraFx(variant = '') {
  return `
    <div class="ai-aurora-fx ${escapeHtml(variant)}" aria-hidden="true">
      <span class="aurora-blob blob-a"></span>
      <span class="aurora-blob blob-b"></span>
      <span class="aurora-blob blob-c"></span>
      <span class="aurora-sheen"></span>
      <span class="aurora-scrim"></span>
      <span class="aurora-grain"></span>
    </div>
  `;
}

/**
 * Inline SVG icons and official Rapper swirl mark.
 */
export const ICONS = {
  rapperSwirl: `
    <svg width="18" height="18" viewBox="0 0 76 82" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M58.223 0.643383C67.3936 2.81016 73.3306 10.2104 73.3306 19.9751C73.3306 39.2859 52.0311 57.4609 28.158 58.628C28.0384 58.6439 27.9175 58.6553 27.7942 58.6588C27.7529 58.666 27.7107 58.6677 27.6685 58.6695L27.6646 58.6694L27.66 58.6697C23.4679 58.8303 19.0856 60.3988 15.703 62.7566C14.2921 63.74 13.2001 64.7714 12.5804 65.6378C12.5416 65.692 12.5062 65.7434 12.4744 65.7914C13.2541 67.2338 15.817 68.7624 20.0875 69.6128C25.9917 70.7886 33.5181 70.2718 40.6932 68.0156C50.5283 64.9145 58.6666 59.2627 62.0948 53.1183C63.4607 50.6701 63.8865 48.6301 63.4705 46.9091C66.4456 44.1579 68.9902 41.1011 70.9897 37.8315C75.4369 43.3359 76.0278 50.8104 71.7577 58.4638C66.7882 67.3706 56.3376 74.6283 44.0261 78.5103C25.203 84.4291 5.03361 80.644 1.67986 68.2543C1.56292 67.9687 1.47431 67.6667 1.41132 67.3531C1.38877 67.2407 1.27508 66.6762 1.24244 66.5135C1.17401 66.1726 1.11777 65.8897 1.06338 65.6116C0.312147 61.7724 -0.0482481 58.9203 0.00517964 55.8886C0.0493079 53.3817 0.406721 51.0267 1.14901 48.8094L1.20612 48.6472C7.57533 31.4331 15.9106 20.021 30.1639 8.66704C39.3154 1.47309 49.564 -1.40249 58.223 0.643383ZM37.0415 17.2841C31.7202 21.5229 27.3761 25.7038 23.748 30.2871C34.6479 27.3082 46.4139 26.988 55.8679 29.3359C53.5029 32.9106 49.9233 36.2496 45.5773 38.8724C36.1056 38.3086 24.847 40.2927 15.985 44.9371C15.5015 45.1904 14.9976 45.3654 14.4874 45.4632C13.4726 47.5929 12.5328 49.8828 11.6322 52.3188C16.1983 49.6609 21.7696 47.8896 27.1865 47.675C27.1995 47.6725 27.2131 47.6719 27.2267 47.6713C45.7957 46.9318 62.2765 32.9706 62.2765 19.9751C62.2765 10.0098 49.9885 7.10642 37.0415 17.2841Z" fill="currentColor"/>
    </svg>
  `,
  frame: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="M5 2v12M11 2v12M2 5h12M2 11h12" stroke-linecap="round"/>
    </svg>
  `,
  group: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/>
      <rect x="9" y="9" width="4.5" height="4.5" rx="1"/>
      <path d="M9 4.5h3.5v2M4.5 9v3.5h2" stroke-linecap="round" stroke-dasharray="1.5 1.5"/>
    </svg>
  `,
  page: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <rect x="3" y="2.5" width="10" height="11" rx="1.8"/>
      <path d="M5.5 6h5M5.5 8.8h3.5" stroke-linecap="round"/>
    </svg>
  `,
  chevronRight: `
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7">
      <path d="M6 4l4 4-4 4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  chevronDown: `
    <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7">
      <path d="M4 6l4 4 4-4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  plus: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6">
      <path d="M8 3v10M3 8h10" stroke-linecap="round"/>
    </svg>
  `,
  cursor: `
    <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor">
      <path d="M3.2 2.2l9.4 4.5-4.1 1.5-1.6 4.1-3.7-10.1z"/>
    </svg>
  `,
  hand: `
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="M5 8V3.8a1 1 0 112 0V7M7 7V2.8a1 1 0 112 0V7M9 7V3.5a1 1 0 112 0V8M11 8V5.2a1 1 0 112 0V10a4 4 0 01-4 4H7.5a3.5 3.5 0 01-3.1-1.9L3.1 9.5a1 1 0 011.7-1L5 9" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  note: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="M3 4.5h10M3 8h10M3 11.5h6.5" stroke-linecap="round"/>
    </svg>
  `,
  file: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="M4.5 2.5h5l3 3v8a1 1 0 01-1 1h-7a1 1 0 01-1-1v-10a1 1 0 011-1z" stroke-linejoin="round"/>
      <path d="M9.5 2.5v3h3"/>
    </svg>
  `,
  chat: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="M3 3.5h10a1 1 0 011 1v6a1 1 0 01-1 1H6.5L3.5 14v-2.5H3a1 1 0 01-1-1v-6a1 1 0 011-1z" stroke-linejoin="round"/>
    </svg>
  `,
  mcp: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <circle cx="8" cy="8" r="2.2"/>
      <path d="M8 2.2v2.2M8 11.6v2.2M2.2 8h2.2M11.6 8h2.2" stroke-linecap="round"/>
    </svg>
  `,
  link: `
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="M6.8 9.2l2.4-2.4M5.3 10.7a2.6 2.6 0 010-3.7l1.5-1.5a2.6 2.6 0 013.7 3.7l-.5.5M10.7 5.3a2.6 2.6 0 010 3.7l-1.5 1.5a2.6 2.6 0 01-3.7-3.7l.5-.5" stroke-linecap="round"/>
    </svg>
  `,
  connect: `
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <circle cx="3.5" cy="11.5" r="1.8"/>
      <circle cx="12.5" cy="4.5" r="1.8"/>
      <path d="M5.2 10.8C8 10 8 6 10.8 5.2" stroke-linecap="round"/>
    </svg>
  `,
  gitBranch: `
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
      <circle cx="5" cy="3.5" r="1.5"/>
      <circle cx="5" cy="12.5" r="1.5"/>
      <circle cx="11.5" cy="6" r="1.5"/>
      <path d="M5 5v6M5 9.5c0-2 6.5-1 6.5-2" stroke-linecap="round"/>
    </svg>
  `,
  send: `
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7">
      <path d="M8 12.5V3.5M4.5 7L8 3.5 11.5 7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `,
  close: `
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6">
      <path d="M4 4l8 8M12 4l-8 8" stroke-linecap="round"/>
    </svg>
  `,
  spark: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <path d="M8 1.8l1.4 3.8L13.2 7 9.4 8.4 8 12.2 6.6 8.4 2.8 7l3.8-1.4L8 1.8z" stroke-linejoin="round"/>
    </svg>
  `,
  grid: `
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4">
      <rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/>
      <rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/>
      <rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/>
      <rect x="9" y="9" width="4.5" height="4.5" rx="1"/>
    </svg>
  `,
};
