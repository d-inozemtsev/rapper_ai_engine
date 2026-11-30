import {
  addInstantNoteCard,
  attachNativeFiles,
  createAreaInstant,
  cycleCardHighlight,
  deleteCard,
  findCardLocation,
  getActiveArea,
  getActivePage,
  getAreaMinBounds,
  getState,
  groupSelectedCards,
  isBoardAiLive,
  isCardAiAlive,
  openChatCardInPanel,
  moveOrReparentCard,
  renameArea,
  selectArea,
  selectCard,
  setModal,
  setTool,
  setViewport,
  toggleConnectors,
  toggleCursors,
  ungroupGroup,
  updateAreaGeometry,
  updateCardPatch,
  updateNoteBlocks,
  wrapSelectedLooseIntoFrame,
} from '../state/store.js';
import { escapeHtml, getFileMetaBadge, ICONS, pluralRu, renderAuroraFx, uid } from '../utils/dom.js';

function renderNoteBlocks(card) {
  const blocks =
    card.blocks && card.blocks.length
      ? card.blocks
      : [{ id: 'b0', type: 'text', text: card.content || '' }];

  return `
    <div class="note-blocks" data-note-blocks="${escapeHtml(card.id)}">
      ${blocks
        .map((b) => {
          if (b.type === 'divider') {
            return `<div class="note-divider" data-divider-block="${escapeHtml(b.id)}" title="Клик — удалить разделитель"></div>`;
          }
          const cls = b.type === 'h1' ? 'is-h1' : b.type === 'h2' ? 'is-h2' : '';
          const placeholder =
            b.type === 'h1'
              ? 'Заголовок...'
              : b.type === 'h2'
              ? 'Подзаголовок...'
              : 'Текст или / для блоков...';
          return `
            <div class="note-block-row" data-block-row="${escapeHtml(b.id)}">
              ${b.type === 'bullet' ? '<span class="note-block-bullet">•</span>' : ''}
              <textarea
                rows="1"
                class="note-block-input ${cls}"
                data-block-input="${escapeHtml(card.id)}:${escapeHtml(b.id)}"
                placeholder="${placeholder}"
              >${escapeHtml(b.text)}</textarea>
            </div>
          `;
        })
        .join('')}
    </div>
  `;
}

function renderCardBody(card) {
  if (card.type === 'note') {
    return renderNoteBlocks(card);
  }

  if (card.type === 'chat') {
    const count = card.messages?.length || 0;
    const snippet = card.aiSnippet || card.userSnippet || 'Нажмите, чтобы продолжить диалог...';
    return `
      <div class="chat-card-compact" data-open-chat="${escapeHtml(card.id)}">
        <div class="chat-card-title" title="${escapeHtml(card.title)}">${escapeHtml(card.title)}</div>
        <div class="chat-card-snippet">${escapeHtml(snippet)}</div>
        <div class="chat-card-footer">
          <span class="chat-count-pill">${pluralRu(count, ['сообщение', 'сообщения', 'сообщений'])}</span>
        </div>
      </div>
    `;
  }

  if (card.type === 'file') {
    const badge = getFileMetaBadge(card.title);
    const visual = card.previewUrl
      ? `<img class="file-thumb-compact" src="${escapeHtml(card.previewUrl)}" alt="${escapeHtml(card.title)}" />`
      : `<div class="file-type-tile ${badge.tone}">${escapeHtml(badge.label)}</div>`;
    const metaParts = [card.fileSize, card.content].filter(Boolean).join(' · ');

    return `
      <div class="file-row">
        ${visual}
        <div class="file-info-col">
          <div class="file-name" title="${escapeHtml(card.title)}">${escapeHtml(card.title)}</div>
          <div class="file-sub">${escapeHtml(metaParts || 'Файл')}</div>
        </div>
      </div>
    `;
  }

  if (card.type === 'git') {
    const commits = (card.commits || []).slice(0, 2);
    return `
      <h4 class="card-title">${ICONS.gitBranch}<span>${escapeHtml(card.title)}</span></h4>
      <div class="git-commits">
        ${commits
          .map((c, idx) => {
            const sign = idx === 0 ? '<span class="git-plus">+</span>' : '<span class="git-mod">~</span>';
            return `<div class="git-line">${sign}<span>${escapeHtml(c)}</span></div>`;
          })
          .join('')}
      </div>
      ${
        card.status
          ? `<span class="status-pill ${card.statusVariant || ''}"><span class="pulse-dot" style="width:5px;height:5px;background:var(--accent-blue);box-shadow:none"></span>${escapeHtml(card.status)}</span>`
          : ''
      }
    `;
  }

  if (card.type === 'mcp') {
    const sources = card.sourcesRead || [];
    return `
      <h4 class="card-title">${ICONS.mcp}<span>${escapeHtml(card.title)}</span></h4>
      <div class="card-body-text">${escapeHtml(card.content || '')}</div>
      ${
        sources.length
          ? `<div class="mcp-sources">${sources.map((s) => `<span class="mcp-source-chip">read: ${escapeHtml(s)}</span>`).join('')}</div>`
          : ''
      }
    `;
  }

  return `
    <h4 class="card-title">${escapeHtml(card.title)}</h4>
    <div class="card-body-text">${escapeHtml(card.content || '')}</div>
  `;
}

function renderCardElement(card, areaId, state) {
  const isSelected = state.selectedCardIds.includes(card.id);
  const isSyncedChat = state.activeChatCardId === card.id;
  const aiAlive = isCardAiAlive(card, state);
  const isChatGpt = (card.kicker || '').toUpperCase().includes('CHATGPT');
  const classes = ['board-card', `card-type-${card.type}`];
  if (isSelected || isSyncedChat) classes.push('card-selected');
  if (aiAlive) {
    classes.push('ai-alive');
    if (isChatGpt) classes.push('ai-variant-chatgpt');
  }
  if (card.highlight === 'final') classes.push('highlight-final');
  else if (card.highlight === 'blue') classes.push('highlight-blue');
  else if (card.highlight === 'amber') classes.push('highlight-amber');

  const badgeCls =
    card.highlight === 'blue' ? 'blue' : card.highlight === 'amber' ? 'amber' : '';

  const style = `left:${card.x}px;top:${card.y}px;width:${card.width}px;min-height:${card.height}px;`;

  return `
    <article
      class="${classes.join(' ')}"
      data-card-id="${escapeHtml(card.id)}"
      data-card-type="${escapeHtml(card.type)}"
      data-parent-area="${escapeHtml(areaId || '')}"
      style="${style}"
    >
      ${aiAlive ? renderAuroraFx(isChatGpt ? 'chatgpt' : '') : ''}
      <div class="card-drag-bar" data-card-drag="${escapeHtml(card.id)}">
        <span class="kicker-left">
          <span class="kicker-dot ${escapeHtml(card.type)}"></span>
          <span>${escapeHtml(card.kicker || 'ЭЛЕМЕНТ')}</span>
          ${
            card.badge
              ? `<span class="card-badge-pill ${badgeCls}">${escapeHtml(card.badge)}</span>`
              : ''
          }
        </span>
        <span class="kicker-right">
          <span class="card-quick-tools">
            <button class="card-mini-btn" data-card-highlight="${escapeHtml(card.id)}" title="Выделить обводкой">
              Метка
            </button>
            <button class="card-mini-btn" data-card-delete="${escapeHtml(card.id)}" title="Удалить">
              ×
            </button>
          </span>
          ${card.includedInContext ? `<span title="В контексте ИИ" style="color:${aiAlive ? '#ffffff' : 'var(--text-muted)'};font-size:10px;">●</span>` : ''}
        </span>
      </div>
      ${renderCardBody(card)}
      <span class="card-resize-handle" data-card-resize="${escapeHtml(card.id)}" title="Потяните, чтобы изменить размер"></span>
    </article>
  `;
}

function renderGroupElement(group, areaId) {
  return `
    <div
      class="board-group"
      data-group-id="${escapeHtml(group.id)}"
      style="left:${group.x}px;top:${group.y}px;width:${group.width}px;height:${group.height}px;"
    >
      <div class="group-header">
        <span class="group-title-pill">${ICONS.group}<span>${escapeHtml(group.title)}</span></span>
        <span class="group-actions">
          <button class="card-mini-btn" data-ungroup="${escapeHtml(areaId)}:${escapeHtml(group.id)}" title="Разгруппировать">
            Разгруппировать
          </button>
        </span>
      </div>
    </div>
  `;
}

function renderFrame(area, isSelected, state) {
  const groupsHtml = (area.groups || [])
    .map((grp) => renderGroupElement(grp, area.id))
    .join('');

  const cardsHtml = area.cards
    .map((card) => renderCardElement(card, area.id, state))
    .join('');

  return `
    <section
      class="task-frame ${isSelected ? 'selected' : ''}"
      data-frame-id="${escapeHtml(area.id)}"
      style="left:${area.x}px;top:${area.y}px;width:${area.width}px;height:${area.height}px;"
    >
      <div class="frame-header" data-drag-frame="${escapeHtml(area.id)}">
        <div class="frame-title-group">
          <span class="frame-hash">#</span>
          <span class="frame-title" data-frame-rename="${escapeHtml(area.id)}" title="Двойной клик — переименовать">${escapeHtml(area.title)}</span>
          <span class="frame-meta">${pluralRu(area.participantsCount, ['участник', 'участника', 'участников'])} · ${pluralRu(area.agentsCount, ['агент', 'агента', 'агентов'])}</span>
        </div>
        <div class="frame-actions">
          <button class="frame-action-btn" data-add-note-to="${escapeHtml(area.id)}" title="Добавить заметку">
            + Заметка
          </button>
          <button class="frame-action-btn" data-add-file-to="${escapeHtml(area.id)}" title="Выбрать файл">
            + Файл
          </button>
          <button class="frame-action-btn" data-open-mcp-for="${escapeHtml(area.id)}" title="Подключить или симулировать MCP">
            MCP
          </button>
        </div>
      </div>

      <span class="frame-handle nw" data-resize="${escapeHtml(area.id)}:nw"></span>
      <span class="frame-handle ne" data-resize="${escapeHtml(area.id)}:ne"></span>
      <span class="frame-handle sw" data-resize="${escapeHtml(area.id)}:sw"></span>
      <span class="frame-handle se" data-resize="${escapeHtml(area.id)}:se"></span>

      ${groupsHtml}
      ${cardsHtml}
    </section>
  `;
}

function buildConnectorGeom(fromArea, toArea) {
  const x1 = fromArea.x + fromArea.width;
  const y1 = fromArea.y + Math.round(fromArea.height * 0.42);
  const x2 = toArea.x;
  const y2 = toArea.y + Math.round(toArea.height * 0.42);
  const dx = Math.max(36, Math.abs(x2 - x1) * 0.55);
  const path = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  const midX = Math.round((x1 + x2) / 2);
  const midY = Math.round((y1 + y2) / 2);
  return { path, midX, midY };
}

function renderConnectors(page) {
  const links = page.connections || [];
  if (!links.length) return '';

  const paths = [];
  const pills = [];

  links.forEach((conn, idx) => {
    const fromArea = page.areas.find((a) => a.id === conn.from);
    const toArea = page.areas.find((a) => a.id === conn.to);
    if (!fromArea || !toArea) return;
    const { path, midX, midY } = buildConnectorGeom(fromArea, toArea);
    paths.push(`<path class="connector-path" data-conn-idx="${idx}" d="${path}" />`);
    if (conn.label) {
      pills.push(
        `<span class="connector-pill" data-conn-pill="${idx}" style="left:${midX}px;top:${midY}px;">${escapeHtml(conn.label)}</span>`
      );
    }
  });

  return `
    <svg class="canvas-connectors">${paths.join('')}</svg>
    ${pills.join('')}
  `;
}

function updateLiveConnectorsInDom(stage, page) {
  const links = page.connections || [];
  links.forEach((conn, idx) => {
    const fromArea = page.areas.find((a) => a.id === conn.from);
    const toArea = page.areas.find((a) => a.id === conn.to);
    if (!fromArea || !toArea) return;
    const { path, midX, midY } = buildConnectorGeom(fromArea, toArea);
    const pathEl = stage.querySelector(`[data-conn-idx="${idx}"]`);
    const pillEl = stage.querySelector(`[data-conn-pill="${idx}"]`);
    if (pathEl) pathEl.setAttribute('d', path);
    if (pillEl) {
      pillEl.style.left = `${midX}px`;
      pillEl.style.top = `${midY}px`;
    }
  });
}

function collectAiEmitters(page, state, override = {}) {
  const emitters = [];
  const pushCard = (card, baseX, baseY) => {
    if (!isCardAiAlive(card, state)) return;
    const pos = override.cards?.[card.id];
    const wx = pos ? pos.x : baseX + card.x;
    const wy = pos ? pos.y : baseY + card.y;
    const isChatGpt = (card.kicker || '').toUpperCase().includes('CHATGPT');
    emitters.push({
      id: card.id,
      cx: wx + card.width / 2,
      cy: wy + card.height / 2,
      rx: Math.max(190, card.width * 0.72 + 145),
      ry: Math.max(175, card.height * 0.78 + 135),
      variant: isChatGpt ? 'is-chatgpt' : '',
    });
  };

  page.looseCards.forEach((c) => pushCard(c, 0, 0));
  page.areas.forEach((area) => {
    const areaOverride = override.areas?.[area.id];
    const ax = areaOverride ? areaOverride.x : area.x;
    const ay = areaOverride ? areaOverride.y : area.y;
    area.cards.forEach((c) => pushCard(c, ax, ay));
  });
  return emitters;
}

function renderPlateauLightSpills(page, state) {
  const emitters = collectAiEmitters(page, state);
  return `
    <div class="ai-plateau-spill-layer" id="plateau-spill-layer">
      ${emitters
        .map(
          (em) => `
        <div
          class="plateau-spill ${em.variant}"
          data-emitter-for="${escapeHtml(em.id)}"
          style="left:${Math.round(em.cx)}px;top:${Math.round(em.cy)}px;width:${Math.round(em.rx * 2.05)}px;height:${Math.round(em.ry * 2.05)}px;"
        ></div>
      `
        )
        .join('')}
    </div>
  `;
}

function syncPlateauLighting(viewportEl, stageEl, page, state, vp, override = {}) {
  const emitters = collectAiEmitters(page, state, override);
  emitters.forEach((em) => {
    const spillEl = stageEl.querySelector(`[data-emitter-for="${em.id}"]`);
    if (spillEl) {
      spillEl.style.left = `${Math.round(em.cx)}px`;
      spillEl.style.top = `${Math.round(em.cy)}px`;
    }
  });

  const litDotsEl = viewportEl.querySelector('#canvas-dots-lit');
  if (!litDotsEl) return;

  const step = +(24 * vp.zoom).toFixed(2);
  const bx = +vp.x.toFixed(2);
  const by = +vp.y.toFixed(2);
  litDotsEl.style.backgroundSize = `${step}px ${step}px`;
  litDotsEl.style.backgroundPosition = `${bx}px ${by}px`;

  if (!emitters.length) {
    litDotsEl.style.opacity = '0';
    litDotsEl.style.maskImage = 'none';
    litDotsEl.style.webkitMaskImage = 'none';
    return;
  }

  const cones = emitters.map((em) => {
    const sx = +(vp.x + em.cx * vp.zoom).toFixed(1);
    const sy = +(vp.y + em.cy * vp.zoom).toFixed(1);
    const rx = +(em.rx * vp.zoom).toFixed(1);
    const ry = +(em.ry * vp.zoom).toFixed(1);
    return `radial-gradient(ellipse ${rx}px ${ry}px at ${sx}px ${sy}px, rgba(0, 0, 0, 0.96) 0%, rgba(0, 0, 0, 0.5) 45%, rgba(0, 0, 0, 0) 100%)`;
  });
  const maskVal = cones.join(', ');
  litDotsEl.style.maskImage = maskVal;
  litDotsEl.style.webkitMaskImage = maskVal;
  litDotsEl.style.opacity = '1';
}

function renderCursors(page) {
  const first = page.areas[0];
  const second = page.areas[1];
  if (!first) return '';

  const cursorSvg = `
    <svg width="14" height="16" viewBox="0 0 14 16" fill="none">
      <path d="M1.5 1.5L12.5 6.8L7.2 8.7L5.2 14L1.5 1.5Z" fill="#ffffff" stroke="#08090b" stroke-width="1.2"/>
    </svg>
  `;

  return `
    <div class="live-cursor" style="left:${first.x + first.width + 10}px;top:${first.y + 150}px;">
      <div class="live-cursor-inner">
        ${cursorSvg}
        <span class="cursor-tag ai">${renderAuroraFx()}<span>✦ Claude · читает контекст</span></span>
      </div>
    </div>
    ${
      second
        ? `
      <div class="live-cursor" style="left:${second.x + 28}px;top:${second.y + second.height + 10}px;">
        <div class="live-cursor-inner" style="animation-delay:-2.2s;">
          ${cursorSvg}
          <span class="cursor-tag ai-secondary">${renderAuroraFx('chatgpt')}<span>✦ ChatGPT · тарифы</span></span>
        </div>
      </div>
    `
        : ''
    }
  `;
}

function getGridStyle(vp) {
  const step = +(24 * vp.zoom).toFixed(2);
  const bx = +vp.x.toFixed(2);
  const by = +vp.y.toFixed(2);
  return {
    bgSize: `${step}px ${step}px`,
    bgPos: `${bx}px ${by}px`,
    transform: `translate(${bx}px, ${by}px) scale(${vp.zoom})`,
  };
}

function applyViewportTransform(viewportEl, stageEl, vp, zoomLabelEl, page, state) {
  const style = getGridStyle(vp);
  stageEl.style.transform = style.transform;
  viewportEl.style.backgroundSize = style.bgSize;
  viewportEl.style.backgroundPosition = style.bgPos;
  if (zoomLabelEl) zoomLabelEl.textContent = `${Math.round(vp.zoom * 100)}%`;
  if (page && state) syncPlateauLighting(viewportEl, stageEl, page, state, vp);
}

export function renderCanvas() {
  const state = getState();
  const page = getActivePage(state);
  const activeArea = getActiveArea(state);
  const aiLive = isBoardAiLive(state);

  const viewportClasses = ['canvas-viewport'];
  if (state.tool === 'hand') viewportClasses.push('panning-mode');
  if (aiLive) viewportClasses.push('ai-live');

  const gridStyle = getGridStyle(state.viewport);

  // Show contextual selection pill for multi-select grouping or wrapping loose cards into Frame
  const selectedCount = state.selectedCardIds.length;
  const hasLooseSelection = state.selectedCardIds.some((id) =>
    page.looseCards.some((c) => c.id === id)
  );
  const selectionBarHtml =
    selectedCount >= 2 || hasLooseSelection
      ? `
        <div class="selection-pill">
          <span style="color:var(--text-secondary)">Выбрано: ${selectedCount}</span>
          ${
            selectedCount >= 2
              ? `<button class="chat-mini-btn accent" data-action="group-selected">${ICONS.group}<span>Сгруппировать (⌘G)</span></button>`
              : ''
          }
          ${
            hasLooseSelection
              ? `<button class="chat-mini-btn" data-action="wrap-frame">${ICONS.frame}<span>Собрать в задачу</span></button>`
              : ''
          }
        </div>
      `
      : '';

  return `
    <main
      class="${viewportClasses.join(' ')}"
      id="canvas-viewport"
      style="background-size: ${gridStyle.bgSize}; background-position: ${gridStyle.bgPos};"
    >
      <input type="file" id="native-file-input" multiple hidden />
      <div class="canvas-dots-lit" id="canvas-dots-lit"></div>
      ${selectionBarHtml}

      <div
        class="canvas-stage"
        id="canvas-stage"
        style="transform: ${gridStyle.transform};"
      >
        ${renderPlateauLightSpills(page, state)}
        ${state.showConnectors ? renderConnectors(page) : ''}
        ${page.areas.map((area) => renderFrame(area, activeArea?.id === area.id, state)).join('')}
        ${page.looseCards.map((card) => renderCardElement(card, null, state)).join('')}
        ${state.showCursors ? renderCursors(page) : ''}
      </div>

      <div class="zoom-pill">
        <button class="zoom-btn" data-zoom="out" title="Отдалить">−</button>
        <span class="zoom-value" data-zoom="reset" title="Сбросить масштаб к 100%">
          ${Math.round(state.viewport.zoom * 100)}%
        </span>
        <button class="zoom-btn" data-zoom="in" title="Приблизить">+</button>
      </div>

      <div class="canvas-toolbar">
        <button class="tool-btn ${state.tool === 'select' ? 'active' : ''}" data-tool="select" title="Выбор и перетаскивание (V)">
          ${ICONS.cursor}
        </button>
        <button class="tool-btn ${state.tool === 'hand' ? 'active' : ''}" data-tool="hand" title="Рука / перемещение доски (H)">
          ${ICONS.hand}
        </button>
        <button class="tool-btn" data-tool="frame" title="Новая задача-фрейм (F)">
          ${ICONS.frame}
          <span>Задача</span>
        </button>
        <div class="tool-divider"></div>
        <button class="tool-btn" data-quick-add="note" title="Быстрая заметка (N)">
          ${ICONS.note}
          <span>Заметка</span>
        </button>
        <button class="tool-btn" data-quick-add="file" title="Прикрепить файл с компьютера">
          ${ICONS.file}
          <span>Файл</span>
        </button>
        <button class="tool-btn" data-quick-add="git" title="Добавить Git-ветку">
          ${ICONS.link}
        </button>
        <div class="tool-divider"></div>
        <button class="tool-btn ${state.showConnectors ? 'active' : ''}" data-action="toggle-connectors" title="Связи между задачами">
          ${ICONS.connect}
        </button>
        <button class="tool-btn ai-spark ${state.showCursors ? 'active' : ''}" data-action="toggle-cursors" title="Показать/скрыть курсоры ИИ на доске">
          ${ICONS.spark}
        </button>
      </div>
    </main>
  `;
}

function autoSizeTextarea(el) {
  el.style.height = 'auto';
  el.style.height = `${el.scrollHeight}px`;
}

function showSlashBlockMenu(rowEl, onConverted) {
  document.querySelectorAll('.slash-menu').forEach((m) => m.remove());
  const menu = document.createElement('div');
  menu.className = 'slash-menu';
  const options = [
    { type: 'h1', label: 'Заголовок', code: '/' },
    { type: 'h2', label: 'Подзаголовок', code: '//' },
    { type: 'text', label: 'Обычный текст', code: 'txt' },
    { type: 'bullet', label: 'Пункт списка', code: '- ' },
    { type: 'divider', label: 'Разделитель', code: '---' },
  ];
  menu.innerHTML = options
    .map(
      (opt) => `
      <button type="button" class="slash-menu-item" data-slash-type="${opt.type}">
        <span>${opt.label}</span>
        <span class="slash-hint-code">${opt.code}</span>
      </button>
    `
    )
    .join('');
  rowEl.appendChild(menu);

  menu.querySelectorAll('[data-slash-type]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      menu.remove();
      onConverted(btn.dataset.slashType);
    });
  });

  const dismiss = (ev) => {
    if (!menu.contains(ev.target)) {
      menu.remove();
      window.removeEventListener('pointerdown', dismiss);
    }
  };
  setTimeout(() => window.addEventListener('pointerdown', dismiss), 0);
}

export function bindCanvasEvents(root) {
  const viewport = root.querySelector('#canvas-viewport');
  const stage = root.querySelector('#canvas-stage');
  const fileInput = root.querySelector('#native-file-input');
  if (!viewport || !stage) return;

  let pendingFileAreaId = null;

  fileInput?.addEventListener('change', (e) => {
    if (e.target.files?.length) {
      attachNativeFiles(pendingFileAreaId, e.target.files);
      e.target.value = '';
    }
  });

  const triggerNativeFilePicker = (areaId) => {
    pendingFileAreaId = areaId !== undefined ? areaId : getActiveArea()?.id || null;
    fileInput?.click();
  };

  // Inline block note editing & slash commands
  viewport.querySelectorAll('[data-block-input]').forEach((ta) => {
    autoSizeTextarea(ta);
    const [cardId, blockId] = ta.dataset.blockInput.split(':');

    const getBlocks = () => {
      const card = findCardLocation(cardId)?.card;
      return card?.blocks ? card.blocks.map((b) => ({ ...b })) : [];
    };

    const convertBlockType = (newType, strippedText) => {
      const blocks = getBlocks();
      const idx = blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return;
      blocks[idx] = { ...blocks[idx], type: newType, text: strippedText };
      if (newType === 'divider') {
        blocks.splice(idx + 1, 0, { id: uid('b'), type: 'text', text: '' });
      }
      updateNoteBlocks(cardId, blocks);
      requestAnimationFrame(() => {
        const targetId = newType === 'divider' ? blocks[idx + 1].id : blockId;
        document.querySelector(`[data-block-input="${cardId}:${targetId}"]`)?.focus();
      });
    };

    ta.addEventListener('pointerdown', (e) => e.stopPropagation());
    ta.addEventListener('click', (e) => e.stopPropagation());

    ta.addEventListener('input', () => {
      autoSizeTextarea(ta);
      const val = ta.value;

      if (val === '/') {
        const rowEl = ta.closest('.note-block-row');
        if (rowEl) {
          showSlashBlockMenu(rowEl, (newType) => convertBlockType(newType, ''));
        }
      } else if (val.startsWith('// ')) {
        convertBlockType('h2', val.slice(3));
        return;
      } else if (val.startsWith('/ ') || val.startsWith('# ')) {
        convertBlockType('h1', val.slice(2));
        return;
      } else if (val.startsWith('## ')) {
        convertBlockType('h2', val.slice(3));
        return;
      } else if (val.startsWith('- ')) {
        convertBlockType('bullet', val.slice(2));
        return;
      } else if (val === '---') {
        convertBlockType('divider', '');
        return;
      }

      const blocks = getBlocks();
      const idx = blocks.findIndex((b) => b.id === blockId);
      if (idx !== -1) {
        blocks[idx].text = val;
        updateNoteBlocks(cardId, blocks, { persistOnly: true });
      }
    });

    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const blocks = getBlocks();
        const idx = blocks.findIndex((b) => b.id === blockId);
        if (idx === -1) return;
        const newBlock = {
          id: uid('b'),
          type: blocks[idx].type === 'bullet' ? 'bullet' : 'text',
          text: '',
        };
        blocks.splice(idx + 1, 0, newBlock);
        updateNoteBlocks(cardId, blocks);
        requestAnimationFrame(() => {
          document.querySelector(`[data-block-input="${cardId}:${newBlock.id}"]`)?.focus();
        });
      } else if (e.key === 'Backspace' && ta.value === '') {
        const blocks = getBlocks();
        const idx = blocks.findIndex((b) => b.id === blockId);
        if (idx > 0) {
          e.preventDefault();
          const prevId = blocks[idx - 1].id;
          blocks.splice(idx, 1);
          updateNoteBlocks(cardId, blocks);
          requestAnimationFrame(() => {
            document.querySelector(`[data-block-input="${cardId}:${prevId}"]`)?.focus();
          });
        }
      }
    });

    ta.addEventListener('blur', () => {
      updateNoteBlocks(cardId, getBlocks());
    });
  });

  // Divider delete on click
  viewport.querySelectorAll('[data-divider-block]').forEach((div) => {
    div.addEventListener('click', (e) => {
      e.stopPropagation();
      const wrap = div.closest('[data-note-blocks]');
      if (!wrap) return;
      const cardId = wrap.dataset.noteBlocks;
      const card = findCardLocation(cardId)?.card;
      if (!card?.blocks) return;
      updateNoteBlocks(
        cardId,
        card.blocks.filter((b) => b.id !== div.dataset.dividerBlock)
      );
    });
  });

  // Selection pill actions
  viewport.querySelector('[data-action="group-selected"]')?.addEventListener('click', () => {
    groupSelectedCards();
  });
  viewport.querySelector('[data-action="wrap-frame"]')?.addEventListener('click', () => {
    wrapSelectedLooseIntoFrame();
  });

  // Ungroup
  viewport.querySelectorAll('[data-ungroup]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const [areaId, grpId] = btn.dataset.ungroup.split(':');
      ungroupGroup(areaId, grpId);
    });
  });

  // Quick tools on cards
  viewport.querySelectorAll('[data-card-highlight]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      cycleCardHighlight(btn.dataset.cardHighlight);
    });
  });

  viewport.querySelectorAll('[data-card-delete]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteCard(btn.dataset.cardDelete);
    });
  });

  // Frame Header actions
  viewport.querySelectorAll('[data-add-note-to]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const newCardId = addInstantNoteCard(el.dataset.addNoteTo);
      if (newCardId) {
        requestAnimationFrame(() => {
          document.querySelector(`[data-card-id="${newCardId}"] [data-block-input]`)?.focus();
        });
      }
    });
  });

  viewport.querySelectorAll('[data-add-file-to]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      triggerNativeFilePicker(el.dataset.addFileTo);
    });
  });

  viewport.querySelectorAll('[data-open-mcp-for]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      selectArea(el.dataset.openMcpFor);
      setModal({ type: 'agents', targetAreaId: el.dataset.openMcpFor });
    });
  });

  // OS File Drag-and-Drop onto Frames or Viewport
  viewport.querySelectorAll('[data-frame-id]').forEach((frameEl) => {
    frameEl.addEventListener('dragover', (e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        frameEl.classList.add('drag-over-target');
      }
    });
    frameEl.addEventListener('dragleave', () => frameEl.classList.remove('drag-over-target'));
    frameEl.addEventListener('drop', (e) => {
      frameEl.classList.remove('drag-over-target');
      if (e.dataTransfer?.files?.length) {
        e.preventDefault();
        e.stopPropagation();
        attachNativeFiles(frameEl.dataset.frameId, e.dataTransfer.files);
      }
    });
  });

  viewport.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types?.includes('Files')) e.preventDefault();
  });
  viewport.addEventListener('drop', (e) => {
    if (e.dataTransfer?.files?.length && !e.target.closest('[data-frame-id]')) {
      e.preventDefault();
      attachNativeFiles(null, e.dataTransfer.files);
    }
  });

  // Double-click frame title to rename inline
  viewport.querySelectorAll('[data-frame-rename]').forEach((titleEl) => {
    titleEl.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const areaId = titleEl.dataset.frameRename;
      const current = titleEl.textContent || '';
      const input = document.createElement('input');
      input.className = 'frame-rename-input';
      input.value = current;
      titleEl.replaceWith(input);
      input.focus();
      input.select();

      const commit = () => renameArea(areaId, input.value || current);
      input.addEventListener('blur', commit);
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
        else if (ev.key === 'Escape') selectArea(areaId);
      });
    });
  });

  // Toolbar
  viewport.querySelectorAll('[data-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.tool === 'frame') {
        createAreaInstant();
        return;
      }
      setTool(btn.dataset.tool);
    });
  });

  viewport.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const kind = btn.dataset.quickAdd;
      const activeArea = getActiveArea();
      if (kind === 'note') {
        const newCardId = addInstantNoteCard(activeArea?.id || null);
        if (newCardId) {
          requestAnimationFrame(() => {
            document.querySelector(`[data-card-id="${newCardId}"] [data-block-input]`)?.focus();
          });
        }
      } else if (kind === 'file') {
        triggerNativeFilePicker(activeArea?.id || null);
      } else {
        setModal({ type: 'edit-card', areaId: activeArea?.id || null, cardType: kind });
      }
    });
  });

  viewport.querySelector('[data-action="toggle-connectors"]')?.addEventListener('click', () => {
    toggleConnectors();
  });

  viewport.querySelector('[data-action="toggle-cursors"]')?.addEventListener('click', () => {
    toggleCursors();
  });

  viewport.querySelectorAll('[data-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { zoom } = getState().viewport;
      const action = btn.dataset.zoom;
      if (action === 'in') setViewport({ zoom: Math.min(2, +(zoom + 0.15).toFixed(2)) });
      else if (action === 'out') setViewport({ zoom: Math.max(0.4, +(zoom - 0.15).toFixed(2)) });
      else setViewport({ x: 12, y: 34, zoom: 1 });
    });
  });

  const zoomLabel = viewport.querySelector('.zoom-value');
  syncPlateauLighting(viewport, stage, getActivePage(), getState(), getState().viewport);

  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const vp = getState().viewport;
      if (e.ctrlKey || e.metaKey) {
        const rect = viewport.getBoundingClientRect();
        const cx = e.clientX - rect.left;
        const cy = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.08 : 0.92;
        const nextZoom = Math.min(2.2, Math.max(0.35, +(vp.zoom * factor).toFixed(3)));
        const scaleChange = nextZoom / vp.zoom;
        const nextX = cx - (cx - vp.x) * scaleChange;
        const nextY = cy - (cy - vp.y) * scaleChange;
        const nextVp = { x: nextX, y: nextY, zoom: nextZoom };
        setViewport(nextVp, { silent: true });
        applyViewportTransform(viewport, stage, nextVp, zoomLabel, getActivePage(), getState());
      } else {
        const nextX = vp.x - e.deltaX;
        const nextY = vp.y - e.deltaY;
        const nextVp = { ...vp, x: nextX, y: nextY };
        setViewport({ x: nextX, y: nextY }, { silent: true });
        applyViewportTransform(viewport, stage, nextVp, zoomLabel, getActivePage(), getState());
      }
    },
    { passive: false }
  );

  // Unified Pointer Handler: Card Resize, Card Free Drag & Drop Across Frames/Canvas, Frame Resize, Frame Drag, Canvas Pan & Deselect
  viewport.addEventListener('pointerdown', (e) => {
    const cardResizeTarget = e.target.closest('[data-card-resize]');
    const cardEl = e.target.closest('[data-card-id]');
    const resizeTarget = e.target.closest('[data-resize]');
    const dragFrameHeader = e.target.closest('[data-drag-frame]');

    // 1. Card 2D Resize (Width & Height!)
    if (cardResizeTarget) {
      e.stopPropagation();
      const cardId = cardResizeTarget.dataset.cardResize;
      const targetCardEl = cardResizeTarget.closest('.board-card');
      const loc = findCardLocation(cardId);
      if (!targetCardEl || !loc) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const origW = loc.card.width;
      const origH = targetCardEl.getBoundingClientRect().height / getState().viewport.zoom;
      const zoom = getState().viewport.zoom;

      const onMove = (ev) => {
        const nextW = Math.max(140, Math.round(origW + (ev.clientX - startX) / zoom));
        const nextH = Math.max(76, Math.round(origH + (ev.clientY - startY) / zoom));
        targetCardEl.style.width = `${nextW}px`;
        targetCardEl.style.minHeight = `${nextH}px`;
        updateCardPatch(cardId, { width: nextW, height: nextH }, { persistOnly: true });
        if (loc.areaId) {
          const parentEl = viewport.querySelector(`[data-frame-id="${loc.areaId}"]`);
          const parentArea = getActivePage().areas.find((a) => a.id === loc.areaId);
          if (parentEl && parentArea) {
            const { minWidth, minHeight } = getAreaMinBounds(parentArea);
            if (minWidth > parentArea.width || minHeight > parentArea.height) {
              const growW = Math.max(parentArea.width, minWidth);
              const growH = Math.max(parentArea.height, minHeight);
              parentEl.style.width = `${growW}px`;
              parentEl.style.height = `${growH}px`;
              updateAreaGeometry(loc.areaId, { width: growW, height: growH }, { persistOnly: true });
            }
          }
        }
        syncPlateauLighting(viewport, stage, getActivePage(), getState(), getState().viewport);
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // 2. Card Free Drag & Drop (Between Frames & Loose on Canvas) + Click / Shift+Click
    if (cardEl && !e.target.closest('button') && !e.target.closest('textarea')) {
      e.stopPropagation();
      const cardId = cardEl.dataset.cardId;
      const loc = findCardLocation(cardId);
      if (!loc) return;

      const page = getActivePage();
      const parentArea = loc.areaId ? page.areas.find((a) => a.id === loc.areaId) : null;
      const origWorldX = loc.card.x + (parentArea ? parentArea.x : 0);
      const origWorldY = loc.card.y + (parentArea ? parentArea.y : 0);

      const startX = e.clientX;
      const startY = e.clientY;
      const zoom = getState().viewport.zoom;
      let dragged = false;
      let currentWorldX = origWorldX;
      let currentWorldY = origWorldY;
      let hoveredAreaId = loc.areaId;

      const onMove = (ev) => {
        const dx = (ev.clientX - startX) / zoom;
        const dy = (ev.clientY - startY) / zoom;
        if (!dragged && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) {
          dragged = true;
          // Detach into #canvas-stage in world coordinates so it visually floats over ALL frames!
          cardEl.classList.add('is-dragging');
          stage.appendChild(cardEl);
        }
        if (!dragged) return;

        currentWorldX = origWorldX + dx;
        currentWorldY = origWorldY + dy;
        cardEl.style.left = `${Math.round(currentWorldX)}px`;
        cardEl.style.top = `${Math.round(currentWorldY)}px`;
        syncPlateauLighting(viewport, stage, page, getState(), getState().viewport, {
          cards: { [cardId]: { x: currentWorldX, y: currentWorldY } },
        });

        const centerX = currentWorldX + loc.card.width / 2;
        const centerY = currentWorldY + loc.card.height / 2;

        // Hit-test frames in world space
        hoveredAreaId = null;
        viewport.querySelectorAll('[data-frame-id]').forEach((fEl) => {
          const a = page.areas.find((item) => item.id === fEl.dataset.frameId);
          if (!a) return;
          const hit =
            centerX >= a.x &&
            centerX <= a.x + a.width &&
            centerY >= a.y &&
            centerY <= a.y + a.height;
          fEl.classList.toggle('drag-over-target', hit);
          if (hit) hoveredAreaId = a.id;
        });
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        viewport.querySelectorAll('.drag-over-target').forEach((el) => el.classList.remove('drag-over-target'));

        if (dragged) {
          cardEl.classList.remove('is-dragging');
          const targetArea = hoveredAreaId ? page.areas.find((a) => a.id === hoveredAreaId) : null;
          const nextX = targetArea ? Math.max(10, currentWorldX - targetArea.x) : currentWorldX;
          const nextY = targetArea ? Math.max(10, currentWorldY - targetArea.y) : currentWorldY;
          moveOrReparentCard(cardId, hoveredAreaId, nextX, nextY);
          return;
        }

        // Simple click (not dragged)
        if (e.shiftKey) {
          selectCard(loc.areaId, cardId, { additive: true });
          return;
        }
        if (loc.card.type === 'chat') {
          openChatCardInPanel(cardId);
        } else if (loc.card.type === 'note') {
          selectCard(loc.areaId, cardId);
        } else {
          selectCard(loc.areaId, cardId);
        }
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // 3. Frame resize
    if (resizeTarget) {
      e.stopPropagation();
      const [areaId, corner] = resizeTarget.dataset.resize.split(':');
      const area = getActivePage().areas.find((a) => a.id === areaId);
      const frameEl = viewport.querySelector(`[data-frame-id="${areaId}"]`);
      if (!area || !frameEl) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const orig = { x: area.x, y: area.y, width: area.width, height: area.height };
      const zoom = getState().viewport.zoom;
      const domHeights = {};
      frameEl.querySelectorAll('[data-card-id]').forEach((el) => {
        domHeights[el.dataset.cardId] = Math.round(el.getBoundingClientRect().height / zoom);
      });
      const { minWidth, minHeight } = getAreaMinBounds(area, domHeights);

      const onMove = (ev) => {
        const dx = (ev.clientX - startX) / zoom;
        const dy = (ev.clientY - startY) / zoom;
        let next = { ...orig };
        if (corner.includes('e')) next.width = Math.max(minWidth, orig.width + dx);
        if (corner.includes('s')) next.height = Math.max(minHeight, orig.height + dy);
        if (corner.includes('w')) {
          const w = Math.max(minWidth, orig.width - dx);
          next.x = orig.x + (orig.width - w);
          next.width = w;
        }
        if (corner.includes('n')) {
          const h = Math.max(minHeight, orig.height - dy);
          next.y = orig.y + (orig.height - h);
          next.height = h;
        }
        frameEl.style.left = `${Math.round(next.x)}px`;
        frameEl.style.top = `${Math.round(next.y)}px`;
        frameEl.style.width = `${Math.round(next.width)}px`;
        frameEl.style.height = `${Math.round(next.height)}px`;
        updateAreaGeometry(
          areaId,
          {
            x: Math.round(next.x),
            y: Math.round(next.y),
            width: Math.round(next.width),
            height: Math.round(next.height),
          },
          { persistOnly: true }
        );
        const pg = getActivePage();
        updateLiveConnectorsInDom(stage, pg);
        syncPlateauLighting(viewport, stage, pg, getState(), getState().viewport, {
          areas: { [areaId]: { x: Math.round(next.x), y: Math.round(next.y) } },
        });
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // 4. Drag Frame via header
    if (dragFrameHeader && !e.target.closest('button') && e.target.tagName !== 'INPUT') {
      e.stopPropagation();
      const areaId = dragFrameHeader.dataset.dragFrame;
      const area = getActivePage().areas.find((a) => a.id === areaId);
      const frameEl = viewport.querySelector(`[data-frame-id="${areaId}"]`);
      if (!area || !frameEl) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const origX = area.x;
      const origY = area.y;
      const zoom = getState().viewport.zoom;

      const onMove = (ev) => {
        const nextX = Math.round(origX + (ev.clientX - startX) / zoom);
        const nextY = Math.round(origY + (ev.clientY - startY) / zoom);
        frameEl.style.left = `${nextX}px`;
        frameEl.style.top = `${nextY}px`;
        updateAreaGeometry(areaId, { x: nextX, y: nextY }, { persistOnly: true });
        const pg = getActivePage();
        updateLiveConnectorsInDom(stage, pg);
        syncPlateauLighting(viewport, stage, pg, getState(), getState().viewport, {
          areas: { [areaId]: { x: nextX, y: nextY } },
        });
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (getState().activeAreaId !== areaId) {
          selectArea(areaId);
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // 5. Click empty space inside a Frame selects it
    const frameEl = e.target.closest('[data-frame-id]');
    if (frameEl && !e.target.closest('[data-card-id]') && !e.target.closest('button')) {
      const frameId = frameEl.dataset.frameId;
      if (getState().activeAreaId !== frameId || getState().selectedCardIds.length > 0) {
        selectArea(frameId);
      }
      return;
    }

    // 6. Click/Drag on empty canvas background -> pan AND deselect active Frame/cards
    const isBackground = e.target === viewport || e.target === stage;
    if (isBackground || getState().tool === 'hand' || e.button === 1) {
      viewport.classList.add('is-panning');
      const startX = e.clientX;
      const startY = e.clientY;
      const orig = { ...getState().viewport };
      let moved = false;

      const onMove = (ev) => {
        if (Math.abs(ev.clientX - startX) > 4 || Math.abs(ev.clientY - startY) > 4) {
          moved = true;
        }
        const nextX = orig.x + (ev.clientX - startX);
        const nextY = orig.y + (ev.clientY - startY);
        const nextVp = { ...orig, x: nextX, y: nextY };
        applyViewportTransform(viewport, stage, nextVp, zoomLabel, getActivePage(), getState());
        setViewport({ x: nextX, y: nextY }, { silent: true });
      };

      const onUp = () => {
        viewport.classList.remove('is-panning');
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        if (!moved && isBackground && (getState().activeAreaId !== null || getState().selectedCardIds.length > 0)) {
          selectArea(null);
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    }
  });

  // Double-click non-note/non-chat cards (Git, File, MCP) to inspect/edit details
  viewport.querySelectorAll('[data-card-id]').forEach((el) => {
    el.addEventListener('dblclick', (e) => {
      if (e.target.closest('textarea') || e.target.closest('button')) return;
      const { cardId, cardType, parentArea } = el.dataset;
      if (cardType === 'git' || cardType === 'file' || cardType === 'mcp') {
        setModal({ type: 'edit-card', areaId: parentArea || null, cardId });
      }
    });
  });
}
