import { DEMO_MEMBER } from '../data/seed.js';
import { getApiBase, isBackendEnabled } from '../api/client.js';
import {
  addLibraryItem,
  setChatAgent,
  toggleChatSkill,
  deleteCard,
  findCardLocation,
  getActiveArea,
  getActivePage,
  getActiveProject,
  getState,
  saveCard,
  setModal,
  showToast,
  simulateMcpPush,
} from '../state/store.js';
import { escapeHtml, ICONS } from '../utils/dom.js';

function renderEditCardModal(state, modal) {
  const existing = modal.cardId ? findCardLocation(modal.cardId, state)?.card : null;
  const type = existing?.type || modal.cardType || 'git';

  return `
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">${existing ? 'Детали элемента' : 'Добавить Git-ветку или ссылку'}</h3>
        <button class="modal-close" data-close-modal>${ICONS.close}</button>
      </div>
      <form id="edit-card-form">
        <div class="modal-body">
          <div class="field-group">
            <label class="field-label" for="card-type">Тип элемента</label>
            <select class="field-select" id="card-type" ${existing ? 'disabled' : ''}>
              <option value="git" ${type === 'git' ? 'selected' : ''}>Git-ветка / Ссылка</option>
              <option value="file" ${type === 'file' ? 'selected' : ''}>Файл / Ссылка на макет</option>
              <option value="mcp" ${type === 'mcp' ? 'selected' : ''}>Результат MCP</option>
            </select>
          </div>

          <div class="field-group">
            <label class="field-label" for="card-title">Название</label>
            <input
              class="field-input"
              id="card-title"
              value="${escapeHtml(existing?.title || '')}"
              placeholder="Например: feature/payment-flow"
              required
            />
          </div>

          <div class="field-group">
            <label class="field-label" for="card-content">
              ${type === 'git' ? 'Коммиты / описание (по строке)' : 'Описание'}
            </label>
            <textarea class="field-textarea" id="card-content" placeholder="Опишите изменения или вставьте ссылку...">${escapeHtml(
              existing?.content || (existing?.commits ? existing.commits.join('\n') : '')
            )}</textarea>
          </div>
        </div>
        <div class="modal-footer">
          ${
            existing
              ? `<button type="button" class="btn-danger" data-delete-card="${escapeHtml(existing.id)}">Удалить</button>`
              : ''
          }
          <button type="button" class="btn-secondary" data-close-modal>Отмена</button>
          <button type="submit" class="btn-primary">Сохранить</button>
        </div>
      </form>
    </div>
  `;
}

function renderLibraryModal(state, modal) {
  const tab = modal.tab || 'skills';
  const group = modal.group || 'all';
  const byOwner = tab === 'skills' || tab === 'agents';
  const items = state.library[tab].filter((item) => !byOwner || group === 'all'
    || (group === 'mine' && item.owner === DEMO_MEMBER)
    || (group === 'team' && !item.owner)
    || (group === 'others' && item.owner && item.owner !== DEMO_MEMBER));
  const labels = { prompts: 'Промпты', skills: 'Скиллы', rules: 'Правила проекта', agents: 'Агенты' };

  return `
    <div class="modal-card wide">
      <div class="modal-header">
        <h3 class="modal-title">Библиотека — ${labels[tab] || 'Скиллы'}</h3>
        <button class="modal-close" data-close-modal>${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div style="display:flex;gap:8px;">
          ${Object.entries(labels)
            .map(
              ([key, title]) => `
            <button class="${key === tab ? 'btn-primary' : 'btn-secondary'}" data-switch-lib="${key}">
              ${title} (${state.library[key].length})
            </button>
          `
            )
            .join('')}
        </div>

        ${byOwner ? `<select id="library-group" class="field-select" aria-label="Владелец">
          ${Object.entries({ all: 'Все', mine: tab === 'skills' ? 'Мои скиллы' : 'Мои агенты',
            ...(tab === 'skills' ? { team: 'Командные скиллы' } : {}), others: tab === 'skills' ? 'Скиллы коллег' : 'Агенты коллег' })
            .map(([key, label]) => `<option value="${key}" ${key === group ? 'selected' : ''}>${label}</option>`).join('')}
        </select>` : ''}
        <div class="library-list">
          ${items
            .map(
              (item) => `
            <div class="library-item">
              <div class="library-item-top">
                <span class="library-item-title">${escapeHtml(item.title)}</span>
                <button class="frame-action-btn" ${byOwner ? `data-select-library="${escapeHtml(item.id)}"`
                  : `data-apply-lib="${escapeHtml(item.title + ': ' + item.body)}"`}>
                  ${tab === 'skills' ? (state.selectedSkillIds.includes(item.id) ? 'Убрать из запроса' : 'В следующий запрос')
                    : tab === 'agents' ? 'Выбрать агента' : 'Вставить в чат'}
                </button>
              </div>
              ${byOwner ? `<span class="field-label">${escapeHtml(item.owner || 'Команда')}${tab === 'agents' ? ' · ' + state.library.skills.filter((s) => item.skills?.includes(s.id)).map((s) => escapeHtml(s.title)).join(', ') : ''}</span>` : ''}
              <div class="library-item-desc">${escapeHtml(item.body)}</div>
            </div>
          `
            )
            .join('')}
        </div>

        <form id="add-lib-form" class="library-item" style="gap:10px;border-style:dashed;">
          <div class="field-label">${byOwner ? `Добавить в библиотеку · ${DEMO_MEMBER}` : `Добавить в «${labels[tab]}»`}</div>
          <input class="field-input" id="lib-title" placeholder="Название..." required />
          <textarea class="field-textarea" id="lib-body" style="min-height:70px" placeholder="Инструкция или правило для ИИ-агентов..." required></textarea>
          ${tab === 'agents' ? `<div class="field-label">Скиллы агента</div>${state.library.skills.map((s) =>
            `<label class="checklist-item"><input type="checkbox" name="agent-skill" value="${escapeHtml(s.id)}">${escapeHtml(s.title)}</label>`).join('')}` : ''}
          <div style="display:flex;justify-content:flex-end;">
            <button type="submit" class="btn-primary">Добавить</button>
          </div>
        </form>
      </div>
    </div>
  `;
}

function renderAgentsModal(state, modal) {
  const project = getActiveProject(state);
  const page = getActivePage(state);
  const area =
    (modal.targetAreaId && page.areas.find((a) => a.id === modal.targetAreaId)) ||
    getActiveArea(state) ||
    page.areas[0];

  const backendLive = isBackendEnabled();
  const base = getApiBase() || '';
  const mcpUrl = backendLive
    ? `${window.location.origin}${base}/api/mcp/push`
    : `https://mcp.rapper.app/v1/projects/${project.id}/areas/${area?.id || 'main'}`;

  return `
    <div class="modal-card wide">
      <div class="modal-header">
        <h3 class="modal-title">Взаимодействие с внешними агентами через MCP</h3>
        <button class="modal-close" data-close-modal>${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div class="library-list">
          ${state.agents
            .map(
              (a) => `
            <div class="library-item">
              <div class="library-item-top">
                <span class="library-item-title">${escapeHtml(a.name)}</span>
                <span class="sidebar-mcp-tag">${escapeHtml(a.mode)} · ${escapeHtml(a.status)}</span>
              </div>
              <div class="library-item-desc">${escapeHtml(a.description)}</div>
            </div>
          `
            )
            .join('')}
        </div>

        <div class="field-group">
          <span class="field-label">1. Внешний клиент подключается к задаче «${escapeHtml(area?.title || 'доски')}» по MCP-ссылке</span>
          <div class="code-block">${escapeHtml(mcpUrl)}</div>
        </div>

        ${
          page.areas.length
            ? `
          <form id="mcp-sim-form" class="library-item" style="gap:10px;border-color:rgba(168,207,245,0.35);">
            <div class="field-label" style="color:var(--accent-blue)">
              2. Демо: как результат от внешнего MCP-агента попадает в задачу
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <select class="field-select" id="mcp-sim-client">
                <option value="Claude Desktop">Claude Desktop</option>
                <option value="Cursor">Cursor</option>
                <option value="ChatGPT MCP">ChatGPT MCP</option>
              </select>
              <select class="field-select" id="mcp-sim-area">
                ${page.areas
                  .map(
                    (a) =>
                      `<option value="${escapeHtml(a.id)}" ${area?.id === a.id ? 'selected' : ''}>Задача: ${escapeHtml(a.title)}</option>`
                  )
                  .join('')}
              </select>
            </div>
            <textarea
              class="field-textarea"
              id="mcp-sim-summary"
              style="min-height:68px"
              placeholder="Например: Прочитал ТЗ и макет, сгенерировал компоненты формы входа и отчёт..."
            ></textarea>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
              <button type="button" class="btn-secondary" data-copy-text="${escapeHtml(mcpUrl)}">Скопировать MCP-ссылку</button>
              <button type="submit" class="btn-primary">Прислать результат по MCP</button>
            </div>
          </form>
        `
            : ''
        }
      </div>
    </div>
  `;
}

function renderHistoryModal(state) {
  return `
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">История работы и запусков</h3>
        <button class="modal-close" data-close-modal>${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div class="library-list">
          ${state.history
            .map(
              (h) => `
            <div class="library-item">
              <div class="library-item-top">
                <span class="library-item-title">${escapeHtml(h.actor)} · ${escapeHtml(h.areaTitle)}</span>
                <span class="sidebar-badge">${escapeHtml(h.time)}</span>
              </div>
              <div class="library-item-desc">${escapeHtml(h.action)}</div>
            </div>
          `
            )
            .join('')}
        </div>
      </div>
    </div>
  `;
}

function renderShareModal(state) {
  const project = getActiveProject(state);
  const area = getActiveArea(state);
  const mcpUrl = `https://rapper.app/board/${project.id}${area ? `?area=${area.id}` : ''}`;
  const mcpConfig = JSON.stringify(
    {
      mcpServers: {
        rapper: {
          url: `https://mcp.rapper.app/v1/projects/${project.id}/areas/${area?.id || 'all'}`,
          scope: ['notes', 'files', 'git', 'skills'],
        },
      },
    },
    null,
    2
  );

  return `
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">Поделиться с коллегой или агентом</h3>
        <button class="modal-close" data-close-modal>${ICONS.close}</button>
      </div>
      <div class="modal-body">
        <div class="field-group">
          <span class="field-label">Ссылка для коллеги (${area ? `задача «${escapeHtml(area.title)}»` : 'вся страница'})</span>
          <div class="code-block">${escapeHtml(mcpUrl)}</div>
        </div>
        <div class="field-group">
          <span class="field-label">Подключение к Claude / Cursor по MCP</span>
          <div class="code-block">${escapeHtml(mcpConfig)}</div>
        </div>
      </div>
      <div class="modal-footer">
        <button class="btn-secondary" data-copy-text="${escapeHtml(mcpUrl)}">Скопировать ссылку</button>
        <button class="btn-primary" data-copy-text="${escapeHtml(mcpConfig)}">Скопировать MCP JSON</button>
      </div>
    </div>
  `;
}

export function renderModal() {
  const state = getState();
  const modal = state.modal;
  if (!modal) return '';

  let content = '';
  if (modal.type === 'edit-card') content = renderEditCardModal(state, modal);
  else if (modal.type === 'library') content = renderLibraryModal(state, modal);
  else if (modal.type === 'agents') content = renderAgentsModal(state, modal);
  else if (modal.type === 'history') content = renderHistoryModal(state);
  else if (modal.type === 'share') content = renderShareModal(state);

  if (!content) return '';
  return `<div class="modal-backdrop" id="modal-backdrop" role="dialog" aria-modal="true">${content}</div>`;
}

export function bindModalEvents(root) {
  const state = getState();
  const modal = state.modal;
  if (!modal) return;

  root.querySelector('#modal-backdrop')?.addEventListener('click', (e) => {
    if (e.target.id === 'modal-backdrop') setModal(null);
  });
  root.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => setModal(null));
  });

  root.querySelector('#edit-card-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = root.querySelector('#card-type')?.value || 'git';
    const title = root.querySelector('#card-title')?.value.trim();
    const content = root.querySelector('#card-content')?.value.trim();
    if (!title) return;

    const kickerMap = { file: 'ФАЙЛ', git: 'GIT', mcp: 'MCP · ВНЕШНИЙ АГЕНТ' };

    const payload = {
      id: modal.cardId,
      type,
      kicker: kickerMap[type] || 'ЭЛЕМЕНТ',
      title,
      content,
    };

    if (type === 'git') {
      payload.commits = content.split('\n').map((l) => l.trim()).filter(Boolean);
      payload.status = 'в работе';
      payload.statusVariant = 'review';
    }

    saveCard(modal.areaId, payload);
  });

  root.querySelector('[data-delete-card]')?.addEventListener('click', (e) => {
    deleteCard(e.target.dataset.deleteCard);
  });

  root.querySelectorAll('[data-switch-lib]').forEach((btn) => {
    btn.addEventListener('click', () => setModal({ type: 'library', tab: btn.dataset.switchLib }));
  });

  root.querySelector('#library-group')?.addEventListener('change', (e) =>
    setModal({ ...modal, group: e.target.value }));
  root.querySelectorAll('[data-select-library]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (modal.tab === 'agents') setChatAgent(btn.dataset.selectLibrary);
      else toggleChatSkill(btn.dataset.selectLibrary);
      root.querySelector('#chat-input')?.focus();
    });
  });
  root.querySelectorAll('[data-apply-lib]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const text = btn.dataset.applyLib;
      setModal(null);
      const chatInput = document.querySelector('#chat-input');
      if (chatInput) {
        chatInput.value = text;
        chatInput.focus();
      }

    });
  });

  root.querySelector('#add-lib-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = root.querySelector('#lib-title')?.value || '';
    const body = root.querySelector('#lib-body')?.value || '';
    const skillIds = [...root.querySelectorAll('[name="agent-skill"]:checked')].map((el) => el.value);
    addLibraryItem(modal.tab || 'skills', title, body, skillIds);
    if (modal.group && modal.group !== 'all') setModal({ ...modal, group: 'mine' });
  });

  root.querySelector('#mcp-sim-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const client = root.querySelector('#mcp-sim-client')?.value || 'Claude Desktop';
    const areaId = root.querySelector('#mcp-sim-area')?.value;
    const summary = root.querySelector('#mcp-sim-summary')?.value || '';
    simulateMcpPush(areaId, client, summary);
  });

  root.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard?.writeText(btn.dataset.copyText).catch(() => {});
      showToast('Скопировано в буфер обмена');
    });
  });
}
