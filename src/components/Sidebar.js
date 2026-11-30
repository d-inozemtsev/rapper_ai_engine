import {
  createAreaInstant,
  createPageInstant,
  getActiveArea,
  getActivePage,
  getActiveProject,
  getState,
  isBoardAiLive,
  isCardAiAlive,
  renameArea,
  renamePage,
  selectArea,
  selectCard,
  selectPage,
  setModal,
  toggleAreaExpanded,
} from '../state/store.js';
import { escapeHtml, ICONS } from '../utils/dom.js';

function getCardIcon(type) {
  if (type === 'note') return ICONS.note;
  if (type === 'chat') return ICONS.chat;
  if (type === 'file') return ICONS.file;
  if (type === 'git') return ICONS.gitBranch;
  if (type === 'mcp') return ICONS.mcp;
  return ICONS.note;
}

export function renderSidebar() {
  const state = getState();
  const project = getActiveProject(state);
  const page = getActivePage(state);
  const activeArea = getActiveArea(state);

  const pagesHtml = project.pages
    .map((pg) => {
      const isActive = pg.id === page.id;
      return `
        <button
          class="sidebar-item ${isActive ? 'active' : ''}"
          data-page-select="${escapeHtml(pg.id)}"
          data-page-dbl="${escapeHtml(pg.id)}"
          title="Клик — открыть страницу, двойной клик — переименовать"
        >
          <span class="sidebar-item-left">
            ${ICONS.page}
            <span class="sidebar-item-title">${escapeHtml(pg.name)}</span>
          </span>
          <span class="sidebar-badge">${pg.areas.length}</span>
        </button>
      `;
    })
    .join('');

  const areasHtml = page.areas
    .map((area) => {
      const isActive = activeArea?.id === area.id;
      const isExpanded = state.expandedAreaIds.includes(area.id);

      const renderCardRow = (card) => {
        const isSelected = state.selectedCardIds.includes(card.id);
        return `
          <button
            class="tree-child-btn ${isSelected ? 'selected' : ''}"
            data-tree-card="${escapeHtml(area.id)}:${escapeHtml(card.id)}"
            title="${escapeHtml(card.title)}"
          >
            <span class="tree-child-left">
              ${getCardIcon(card.type)}
              <span class="tree-child-title">${escapeHtml(card.title)}</span>
            </span>
            ${card.badge ? `<span style="font-size:9px;color:${isCardAiAlive(card, state) ? '#1ae6a3' : 'var(--text-muted)'}">●</span>` : ''}
          </button>
        `;
      };

      let childrenHtml = '';
      if (isExpanded) {
        const groups = area.groups || [];
        const ungrouped = area.cards.filter((c) => !c.groupId);
        const groupsHtml = groups
          .map((grp) => {
            const grpCards = area.cards.filter((c) => c.groupId === grp.id);
            return `
              <div style="margin-top:2px;">
                <div class="tree-group-header">
                  ${ICONS.group}
                  <span class="tree-child-title">${escapeHtml(grp.title)}</span>
                </div>
                <div class="tree-children" style="margin-left:8px;padding-left:6px;">
                  ${grpCards.map(renderCardRow).join('')}
                </div>
              </div>
            `;
          })
          .join('');

        childrenHtml = `
          <div class="tree-children">
            ${ungrouped.map(renderCardRow).join('')}
            ${groupsHtml}
          </div>
        `;
      }

      return `
        <div>
          <div class="sidebar-tree-row ${isActive ? 'active' : ''}">
            <button
              class="tree-toggle"
              data-toggle-expand="${escapeHtml(area.id)}"
              title="${isExpanded ? 'Свернуть' : 'Развернуть'}"
            >
              ${isExpanded ? ICONS.chevronDown : ICONS.chevronRight}
            </button>
            <button
              class="tree-area-btn"
              data-area-select="${escapeHtml(area.id)}"
              data-area-dbl="${escapeHtml(area.id)}"
              title="Клик — перейти к задаче, двойной клик — переименовать"
            >
              ${ICONS.frame}
              <span class="sidebar-item-title">${escapeHtml(area.title)}</span>
            </button>
          </div>
          ${childrenHtml}
        </div>
      `;
    })
    .join('');

  const looseHtml = page.looseCards.length
    ? `
      <div style="margin-top:4px;">
        <div class="sidebar-label" style="padding-top:6px;">На свободной доске</div>
        ${page.looseCards
          .map((card) => {
            const isSelected = state.selectedCardIds.includes(card.id);
            return `
              <button
                class="tree-child-btn ${isSelected ? 'selected' : ''}"
                data-tree-loose="${escapeHtml(card.id)}"
              >
                <span class="tree-child-left">
                  ${getCardIcon(card.type)}
                  <span class="tree-child-title">${escapeHtml(card.title)}</span>
                </span>
              </button>
            `;
          })
          .join('')}
      </div>
    `
    : '';

  return `
    <aside class="sidebar">
      <div class="sidebar-section">
        <div class="sidebar-label">
          <span>Страницы</span>
          <button class="sidebar-mini-plus" data-action="instant-new-page" title="Новая страница">
            ${ICONS.plus}
          </button>
        </div>
        ${pagesHtml}
      </div>

      <div class="sidebar-divider"></div>

      <div class="sidebar-section">
        <div class="sidebar-label">
          <span>Задачи (Frames)</span>
          <button class="sidebar-mini-plus" data-action="instant-new-area" title="Новая задача">
            ${ICONS.plus}
          </button>
        </div>
        ${areasHtml}
        ${looseHtml}
        <button class="sidebar-add-btn" data-action="instant-new-area">
          ${ICONS.plus}
          <span>Новая задача</span>
        </button>
      </div>

      <div class="sidebar-divider"></div>

      <div class="sidebar-section">
        <div class="sidebar-label">Библиотека · Максим (демо)</div>
        <button class="sidebar-item" data-library-tab="prompts">
          <span class="sidebar-item-left"><span class="sidebar-item-title">Промпты</span></span>
          <span class="sidebar-badge">${state.library.prompts.length}</span>
        </button>
        <button class="sidebar-item" data-library-tab="skills">
          <span class="sidebar-item-left"><span class="sidebar-item-title">Скиллы</span></span>
          <span class="sidebar-badge">${state.library.skills.length}</span>
        </button>
        <button class="sidebar-item" data-library-tab="agents">
          <span class="sidebar-item-left"><span class="sidebar-item-title">Персональные агенты</span></span>
          <span class="sidebar-badge">${state.library.agents.length}</span>
        </button>
        <button class="sidebar-item" data-library-tab="rules">
          <span class="sidebar-item-left"><span class="sidebar-item-title">Правила проекта</span></span>
          <span class="sidebar-badge">${state.library.rules.length}</span>
        </button>
      </div>

      <div class="sidebar-section">
        <div class="sidebar-label">Внешние агенты · MCP</div>
        ${state.agents
          .map(
            (agent) => `
          <button class="sidebar-item" data-agent-open="${escapeHtml(agent.id)}">
            <span class="sidebar-item-left">
              <span class="sidebar-item-title">${escapeHtml(agent.name)}</span>
            </span>
            <span class="sidebar-mcp-tag ${isBoardAiLive(state) ? 'ai-live' : ''}">${escapeHtml(agent.mode)}</span>
          </button>
        `
          )
          .join('')}
      </div>
    </aside>
  `;
}

export function bindSidebarEvents(root) {
  root.querySelectorAll('[data-page-select]').forEach((btn) => {
    btn.addEventListener('click', () => selectPage(btn.dataset.pageSelect));
    btn.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const pageId = btn.dataset.pageDbl;
      const span = btn.querySelector('.sidebar-item-title');
      if (!span) return;
      const current = span.textContent || '';
      const input = document.createElement('input');
      input.className = 'frame-rename-input';
      input.style.width = '100%';
      input.value = current;
      span.replaceWith(input);
      input.focus();
      input.select();
      const commit = () => renamePage(pageId, input.value || current);
      input.addEventListener('blur', commit);
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
        else if (ev.key === 'Escape') selectPage(pageId);
      });
    });
  });

  root.querySelector('[data-action="instant-new-page"]')?.addEventListener('click', () => {
    createPageInstant();
  });

  root.querySelectorAll('[data-toggle-expand]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleAreaExpanded(btn.dataset.toggleExpand);
    });
  });

  root.querySelectorAll('[data-area-select]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectArea(btn.dataset.areaSelect, { center: true });
    });

    btn.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const areaId = btn.dataset.areaDbl;
      const titleSpan = btn.querySelector('.sidebar-item-title');
      if (!titleSpan) return;
      const current = titleSpan.textContent || '';
      const input = document.createElement('input');
      input.className = 'frame-rename-input';
      input.style.width = '100%';
      input.value = current;
      titleSpan.replaceWith(input);
      input.focus();
      input.select();

      const commit = () => renameArea(areaId, input.value || current);
      input.addEventListener('blur', commit);
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          commit();
        } else if (ev.key === 'Escape') {
          selectArea(areaId);
        }
      });
    });
  });

  root.querySelectorAll('[data-tree-card]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [areaId, cardId] = btn.dataset.treeCard.split(':');
      selectArea(areaId, { center: true, cardId });
    });
  });

  root.querySelectorAll('[data-tree-loose]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectCard(null, btn.dataset.treeLoose);
    });
  });

  root.querySelectorAll('[data-action="instant-new-area"]').forEach((btn) => {
    btn.addEventListener('click', () => createAreaInstant());
  });

  root.querySelectorAll('[data-library-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setModal({ type: 'library', tab: btn.dataset.libraryTab });
    });
  });

  root.querySelectorAll('[data-agent-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      setModal({ type: 'agents', selectedAgentId: btn.dataset.agentOpen });
    });
  });
}
