import { bindCanvasEvents, renderCanvas } from './components/Canvas.js';
import { bindChatPanelEvents, renderChatPanel } from './components/ChatPanel.js';
import { bindModalEvents, renderModal } from './components/Modals.js';
import { bindProjectsViewEvents, renderProjectsView } from './components/ProjectsView.js';
import { bindSidebarEvents, renderSidebar } from './components/Sidebar.js';
import { bindTopBarEvents, renderTopBar } from './components/TopBar.js';
import {
  addInstantNoteCard,
  createAreaInstant,
  getState,
  groupSelectedCards,
  setModal,
  setTool,
  setViewport,
  subscribe,
} from './state/store.js';
import { escapeHtml } from './utils/dom.js';

const root = document.getElementById('app');

function render() {
  const state = getState();
  const previousInput = root.querySelector('#chat-input');
  const bodyHtml =
    state.view === 'projects'
      ? renderProjectsView()
      : `
        <div class="workspace-body">
          ${renderSidebar()}
          ${renderCanvas()}
          ${renderChatPanel()}
        </div>
      `;

  root.innerHTML = `
    ${renderTopBar()}
    ${bodyHtml}
    ${renderModal()}
    ${state.toast ? `<div class="toast">${escapeHtml(state.toast)}</div>` : ''}
  `;

  const input = root.querySelector('#chat-input');
  if (input && previousInput?.dataset.thread === input.dataset.thread) input.value = previousInput.value;
  bindTopBarEvents(root);
  if (state.view === 'projects') {
    bindProjectsViewEvents(root);
  } else {
    bindSidebarEvents(root);
    bindCanvasEvents(root);
    bindChatPanelEvents(root);
  }
  bindModalEvents(root);
}

subscribe(render);
render();

// Global keyboard shortcuts
window.addEventListener('keydown', (e) => {
  const activeTag = document.activeElement?.tagName;
  const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

  if (e.key === 'Escape') {
    if (getState().modal) setModal(null);
    return;
  }

  if (isTyping || getState().view !== 'board') return;

  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'g') {
    e.preventDefault();
    groupSelectedCards();
    return;
  }

  if (e.key.toLowerCase() === 'v') setTool('select');
  else if (e.key.toLowerCase() === 'h') setTool('hand');
  else if (e.key.toLowerCase() === 'f') createAreaInstant();
  else if (e.key.toLowerCase() === 'n') {
    const newCardId = addInstantNoteCard();
    if (newCardId) {
      requestAnimationFrame(() => {
        document.querySelector(`[data-card-id="${newCardId}"] [data-block-input]`)?.focus();
      });
    }
  } else if ((e.metaKey || e.ctrlKey) && e.key === '0') {
    e.preventDefault();
    setViewport({ x: 20, y: 38, zoom: 1 });
  }
});
