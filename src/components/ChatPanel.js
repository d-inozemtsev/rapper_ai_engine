import {
  createNoteFromChatText,
  findCardLocation,
  getActiveArea,
  getActivePage,
  getState,
  isBoardAiLive,
  publishChatToBoard,
  selectArea,
  sendChatMessage,
  setModel,
  setChatAgent,
  toggleChatSkill,
  startNewChat,
  toggleCardInContext,
  toggleChecklistItem,
} from '../state/store.js';
import { escapeHtml, ICONS, renderAuroraFx } from '../utils/dom.js';

export function renderChatPanel() {
  const state = getState();
  const page = getActivePage(state);
  const area = getActiveArea(state);
  const activeChatCard = state.activeChatCardId
    ? findCardLocation(state.activeChatCardId, state)?.card
    : null;

  const isProjectWide = !area && !activeChatCard;
  const messages = activeChatCard
    ? activeChatCard.messages || []
    : area
    ? area.messages || []
    : page.pageMessages || [];

  const contextHeader = area
    ? `<span>Контекст для ИИ</span><span style="font-weight:400;text-transform:none;letter-spacing:0">${area.cards.filter((c) => c.includedInContext).length} из ${area.cards.length}</span>`
    : `<span>Контекст страницы</span><span style="font-weight:400;text-transform:none;letter-spacing:0">${page.areas.length} задач</span>`;

  const contextPills = area
    ? area.cards
        .map((card) => {
          const cls = card.includedInContext ? 'context-pill included' : 'context-pill muted';
          return `
            <button class="${cls}" data-toggle-context="${escapeHtml(card.id)}" title="Включить или исключить из контекста ИИ">
              <span>${escapeHtml(card.title)}</span>
            </button>
          `;
        })
        .join('')
    : page.areas
        .map(
          (a) => `
          <button class="context-pill included" data-jump-area="${escapeHtml(a.id)}" title="Перейти к задаче">
            <span>${escapeHtml(a.title)}</span>
          </button>
        `
        )
        .join('');

  const messagesHtml = messages.length
    ? messages
        .map((msg) => {
          const checklistHtml = msg.checklist
            ? `
              <div class="msg-checklist">
                ${msg.checklist
                  .map(
                    (item) => `
                  <label class="checklist-item ${item.done ? 'checked' : ''}">
                    <input type="checkbox" data-check-msg="${escapeHtml(msg.id)}" data-check-item="${escapeHtml(item.id)}" ${item.done ? 'checked' : ''} />
                    <span>${escapeHtml(item.label)}</span>
                  </label>
                `
                  )
                  .join('')}
              </div>
            `
            : '';

          const aiActions = msg.isAi && msg.liveProvider !== 'unavailable'
            ? `
              <div class="msg-actions">
                <button class="msg-action-chip" data-save-note="${escapeHtml(msg.text)}">
                  В заметку
                </button>
                ${
                  !activeChatCard
                    ? `<button class="msg-action-chip" data-publish-chat>На доску</button>`
                    : ''
                }
              </div>
            `
            : '';

          return `
            <div class="msg-group">
              <div class="msg-author ${msg.isAi ? 'is-ai' : ''}">
                <span>${escapeHtml(msg.author)}</span>
              </div>
              <div class="msg-bubble ${msg.isAi ? 'is-ai' : 'is-user'}">
                <div>${escapeHtml(msg.text)}</div>
                ${msg.memoryNotice ? `<div class="memory-note">${escapeHtml(msg.memoryNotice)}</div>`
                  : msg.memoryCount != null ? `<div class="memory-note">Память проекта · фрагментов в контексте: ${msg.memoryCount} · диалог сохранён</div>` : ''}
                ${checklistHtml}
                ${aiActions}
              </div>
            </div>
          `;
        })
        .join('')
    : `
      <div style="color:var(--text-muted);font-size:12px;line-height:1.5;padding:6px 2px;">
        ${
          isProjectWide
            ? 'Общий чат страницы: видит все задачи и свободные блоки. Выберите задачу или задайте общий вопрос.'
            : 'Ваш личный чат с ИИ. Когда начнёте диалог, здесь появится живой контекст задачи.'
        }
        <div class="quick-prompts-row">
          <button class="quick-prompt-chip" data-quick-prompt="Собери чек-лист релиза по задаче">✦ Чек-лист релиза</button>
          <button class="quick-prompt-chip" data-quick-prompt="Какие риски видишь в текущем контексте?">✦ Найти риски</button>
          <button class="quick-prompt-chip" data-quick-prompt="Сведи короткий итог по материалам">✦ Свести итог</button>
        </div>
      </div>
    `;

  const thinkingHtml = state.isAiThinking
    ? `
      <div class="thinking-pill">
        ${renderAuroraFx()}
        <span class="pulse-dot" style="background:#ffffff;box-shadow:0 0 10px #ffffff"></span>
        <span>${escapeHtml(state.selectedModel)} анализирует контекст...</span>
      </div>
    `
    : '';

  const subtitle = activeChatCard
    ? `Чат · «${activeChatCard.title}» (автосохранение)`
    : area
    ? `Задача · ${area.title}`
    : `Страница · ${page.name}`;

  const models = ['Claude', 'ChatGPT', 'Корпоративная модель'];
  const aiLive = isBoardAiLive(state);

  return `
    <aside class="chat-panel ${aiLive ? 'ai-live' : ''}">
      <div class="chat-header">
        <div class="chat-header-top">
          <div class="chat-title-wrap">
            <div class="chat-title-row">
              <span>Личный чат с ИИ</span>
            </div>
            <div class="chat-area-subtitle">${escapeHtml(subtitle)}</div>
          </div>
          <select class="model-select" id="model-select" aria-label="Выбор модели">
            ${models
              .map(
                (m) =>
                  `<option value="${escapeHtml(m)}" ${state.selectedModel === m ? 'selected' : ''}>${escapeHtml(m)}</option>`
              )
              .join('')}
          </select>
        </div>

        <select class="model-select" id="chat-agent" aria-label="Персональный агент">
          <option value="">Без персонального агента</option>
          ${state.library.agents.map((a) => `<option value="${escapeHtml(a.id)}" ${state.selectedAgentId === a.id ? 'selected' : ''}>${escapeHtml(a.title)} · ${escapeHtml(a.owner)}</option>`).join('')}
        </select>
        <div class="chat-header-actions">
          <button class="chat-mini-btn" data-action="new-chat" title="Начать новый чистый диалог">
            ${ICONS.plus}
            <span>Новый чат</span>
          </button>
          <button class="chat-mini-btn accent" data-action="publish-chat" title="Сохранить диалог карточкой на доску">
            <span>${activeChatCard ? 'Синхронизирован ✓' : 'На доску'}</span>
          </button>
        </div>
      </div>

      <div class="chat-context-bar">
        <div class="context-label">${contextHeader}</div>
        <div class="context-pills">${contextPills}</div>
      </div>

      <div class="chat-messages" id="chat-messages">
        ${messagesHtml}
        ${thinkingHtml}
      </div>

      <div class="chat-composer-wrap">
        <div class="mention-popover" id="mention-popover" hidden></div>
        ${state.selectedSkillIds.length ? `<div class="quick-prompts-row">${state.library.skills
          .filter((s) => state.selectedSkillIds.includes(s.id))
          .map((s) => `<button class="quick-prompt-chip" data-remove-skill="${escapeHtml(s.id)}" title="Убрать скилл">/${escapeHtml(s.title)} ×</button>`).join('')}</div>` : ''}
        <div class="chat-composer">
          <textarea
            id="chat-input" data-thread="${escapeHtml([state.activeProjectId, page.id, activeChatCard?.id || area?.id || page.id].join('/'))}"
            class="chat-textarea"
            rows="2"
            placeholder="${isProjectWide ? 'Спросить ИИ по странице...' : 'Спросить ИИ по задаче...'}"
          ></textarea>
          <div class="chat-composer-footer">
            <div class="chat-hints">
              <button class="hint-chip" data-insert-trigger="@">@ материал</button>
              <button class="hint-chip" data-insert-trigger="/">/ скилл</button>
            </div>
            <button class="send-btn" id="chat-send-btn" title="Отправить (Enter)">
              ${ICONS.send}
            </button>
          </div>
        </div>
      </div>
    </aside>
  `;
}

export function bindChatPanelEvents(root) {
  const page = getActivePage();
  const area = getActiveArea();
  const state = getState();
  const input = root.querySelector('#chat-input');
  const popover = root.querySelector('#mention-popover');
  const msgContainer = root.querySelector('#chat-messages');

  if (msgContainer) {
    msgContainer.scrollTop = msgContainer.scrollHeight;
  }

  root.querySelector('#chat-agent')?.addEventListener('change', (e) => setChatAgent(e.target.value));
  root.querySelectorAll('[data-remove-skill]').forEach((btn) =>
    btn.addEventListener('click', () => toggleChatSkill(btn.dataset.removeSkill)));

  root.querySelector('#model-select')?.addEventListener('change', (e) => {
    setModel(e.target.value);
  });

  root.querySelector('[data-action="new-chat"]')?.addEventListener('click', () => {
    startNewChat();
  });

  root.querySelector('[data-action="publish-chat"]')?.addEventListener('click', () => {
    publishChatToBoard();
  });

  root.querySelectorAll('[data-publish-chat]').forEach((btn) => {
    btn.addEventListener('click', () => publishChatToBoard());
  });

  root.querySelectorAll('[data-quick-prompt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sendChatMessage(btn.dataset.quickPrompt);
    });
  });

  root.querySelectorAll('[data-toggle-context]').forEach((btn) => {
    btn.addEventListener('click', () => {
      toggleCardInContext(btn.dataset.toggleContext);
    });
  });

  root.querySelectorAll('[data-jump-area]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectArea(btn.dataset.jumpArea, { center: true });
    });
  });

  root.querySelectorAll('[data-check-msg]').forEach((chk) => {
    chk.addEventListener('change', () => {
      toggleChecklistItem(chk.dataset.checkMsg, chk.dataset.checkItem);
    });
  });

  root.querySelectorAll('[data-save-note]').forEach((btn) => {
    btn.addEventListener('click', () => {
      createNoteFromChatText(btn.dataset.saveNote);
    });
  });

  function showAutocomplete(trigger) {
    if (!popover) return;
    if (trigger === '@') {
      const items = area
        ? area.cards.map((c) => ({ label: c.title, meta: c.kicker, insert: `@${c.title} ` }))
        : page.areas.map((a) => ({ label: a.title, meta: 'ЗАДАЧА', insert: `@${a.title} ` }));

      popover.innerHTML = `
        <div class="mention-header">${area ? 'Материалы задачи' : 'Задачи страницы'}</div>
        ${items
          .map(
            (i) => `
          <button class="mention-item" data-insert-text="${escapeHtml(i.insert)}">
            <span>${escapeHtml(i.label)}</span>
            <span class="sidebar-badge">${escapeHtml(i.meta)}</span>
          </button>
        `
          )
          .join('')}
      `;
      popover.hidden = false;
    } else if (trigger === '/') {
      const skills = [...state.library.skills, ...state.library.prompts];
      popover.innerHTML = `
        <div class="mention-header">Скиллы и промпты</div>
        ${skills
          .map(
            (s) => `
          <button class="mention-item" ${state.library.skills.includes(s)
            ? `data-pick-skill="${escapeHtml(s.id)}"`
            : `data-insert-text="${escapeHtml(s.title + ': ' + s.body)}"`}>
            <span>/${escapeHtml(s.title)}</span><span class="sidebar-badge">${escapeHtml(s.owner || 'Команда')}</span>
          </button>
        `
          )
          .join('')}
      `;
      popover.hidden = false;
    } else {
      popover.hidden = true;
      return;
    }

    popover.querySelectorAll('[data-pick-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        input.value = input.value.replace(/\/[^\s]*$/, '');
        toggleChatSkill(btn.dataset.pickSkill);
        root.querySelector('#chat-input')?.focus();
      });
    });
    popover.querySelectorAll('[data-insert-text]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!input) return;
        const val = input.value;
        input.value = val.replace(/[@/][^\s]*$/, '') + btn.dataset.insertText;
        popover.hidden = true;
        input.focus();
      });
    });
  }

  root.querySelectorAll('[data-insert-trigger]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!input) return;
      const t = btn.dataset.insertTrigger;
      input.value = (input.value ? input.value + ' ' : '') + t;
      input.focus();
      showAutocomplete(t);
    });
  });

  input?.addEventListener('input', () => {
    const val = input.value;
    if (val.endsWith('@')) showAutocomplete('@');
    else if (val.endsWith('/')) showAutocomplete('/');
    else if (popover && !/[@/][^\s]*$/.test(val)) popover.hidden = true;
  });

  const submit = () => {
    if (!input || !input.value.trim()) return;
    if (getState().isAiThinking) return;
    const text = input.value;
    input.value = '';
    sendChatMessage(text);
  };

  root.querySelector('#chat-send-btn')?.addEventListener('click', submit);
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  });
}
