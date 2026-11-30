import { isBackendEnabled } from '../api/client.js';
import {
  closeProjectTab,
  createProjectInstant,
  getState,
  isBoardAiLive,
  openProjectTab,
  renameProject,
  setModal,
  setView,
  toggleCursors,
} from '../state/store.js';
import { escapeHtml, ICONS, pluralRu, renderAuroraFx } from '../utils/dom.js';

export function renderTopBar() {
  const state = getState();
  const isBoard = state.view === 'board';

  const openTabsHtml = state.openTabIds
    .map((pid) => {
      const proj = state.projects.find((p) => p.id === pid);
      if (!proj) return '';
      const isActive = isBoard && state.activeProjectId === proj.id;
      return `
        <div class="project-tab ${isActive ? 'active' : ''}" data-tab-project="${escapeHtml(proj.id)}" title="Двойной клик для переименования">
          <span class="tab-icon">${ICONS.frame}</span>
          <span class="tab-label" data-tab-label="${escapeHtml(proj.id)}">${escapeHtml(proj.name)}</span>
          <button class="tab-close" data-close-tab="${escapeHtml(proj.id)}" title="Закрыть вкладку">
            ${ICONS.close}
          </button>
        </div>
      `;
    })
    .join('');

  const avatarsHtml = state.team
    .map(
      (member) =>
        `<span class="avatar-chip" title="${escapeHtml(member.name)}">${escapeHtml(member.initials)}</span>`
    )
    .join('');

  const backendLive = isBackendEnabled();

  return `
    <header class="topbar">
      <div class="topbar-left">
        <button
          class="brand-pill"
          data-action="go-projects"
          title="${backendLive ? 'Режим: Фронт + Бэк (SQLite)' : 'Режим: Только фронт (демо в браузере)'}"
        >
          ${ICONS.rapperSwirl}
          <span>rapper</span>
          <span class="brand-mode-tag ${backendLive ? 'is-server' : ''}">${backendLive ? 'БД' : 'Демо'}</span>
        </button>

        <div class="tab-strip" role="tablist" aria-label="Вкладки проектов">
          <button
            class="project-tab ${!isBoard ? 'active' : ''}"
            role="tab"
            aria-selected="${!isBoard}"
            data-action="go-projects"
          >
            <span class="tab-icon">${ICONS.grid}</span>
            <span>Все проекты</span>
          </button>
          ${openTabsHtml}
          <button class="tab-add-btn" data-action="instant-new-project" title="Создать новый проект">
            ${ICONS.plus}
          </button>
        </div>
      </div>

      ${
        isBoard
          ? `
        <div class="topbar-right">
          <button
            class="ai-presence-pill ${isBoardAiLive(state) ? 'is-live' : ''}"
            data-action="toggle-ai-presence"
            title="Переключить живые курсоры ИИ на доске"
          >
            ${isBoardAiLive(state) ? renderAuroraFx() : ''}
            <span class="pulse-dot"></span>
            <span>${state.showCursors ? 'Курсоры ИИ · вкл' : isBoardAiLive(state) ? 'ИИ активен' : 'ИИ · тишина'}</span>
          </button>
          <div class="avatar-stack">${avatarsHtml}</div>
          <button class="topbar-btn" data-action="open-agents" title="Подключённые ИИ-агенты и MCP">
            ${ICONS.mcp}
            <span>MCP</span>
          </button>
          <button class="topbar-btn" data-action="open-history" title="История решений и запусков">
            История
          </button>
          <button class="topbar-btn-primary" data-action="open-share">
            Поделиться
          </button>
        </div>
      `
          : `<div class="topbar-right"></div>`
      }
    </header>
  `;
}

export function bindTopBarEvents(root) {
  root.querySelectorAll('[data-action="go-projects"]').forEach((el) => {
    el.addEventListener('click', () => setView('projects'));
  });

  root.querySelector('[data-action="instant-new-project"]')?.addEventListener('click', () => {
    createProjectInstant();
  });

  root.querySelectorAll('[data-tab-project]').forEach((tab) => {
    tab.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-tab]') || e.target.tagName === 'INPUT') return;
      openProjectTab(tab.dataset.tabProject);
    });

    tab.addEventListener('dblclick', (e) => {
      if (e.target.closest('[data-close-tab]')) return;
      const pid = tab.dataset.tabProject;
      const labelEl = tab.querySelector(`[data-tab-label="${pid}"]`);
      if (!labelEl) return;
      const current = labelEl.textContent || '';
      const input = document.createElement('input');
      input.className = 'tab-rename-input';
      input.value = current;
      labelEl.replaceWith(input);
      input.focus();
      input.select();

      const commit = () => renameProject(pid, input.value || current);
      input.addEventListener('blur', commit);
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commit();
        } else if (ev.key === 'Escape') {
          openProjectTab(pid);
        }
      });
    });
  });

  root.querySelectorAll('[data-close-tab]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeProjectTab(btn.dataset.closeTab);
    });
  });

  root.querySelector('[data-action="toggle-ai-presence"]')?.addEventListener('click', () => {
    toggleCursors();
  });

  root.querySelector('[data-action="open-agents"]')?.addEventListener('click', () => {
    setModal({ type: 'agents' });
  });
  root.querySelector('[data-action="open-history"]')?.addEventListener('click', () => {
    setModal({ type: 'history' });
  });
  root.querySelector('[data-action="open-share"]')?.addEventListener('click', () => {
    setModal({ type: 'share' });
  });
}
