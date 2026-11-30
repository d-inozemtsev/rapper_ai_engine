import { createProjectInstant, getState, openProjectTab, resetDemo } from '../state/store.js';
import { escapeHtml, pluralRu } from '../utils/dom.js';

export function renderProjectsView() {
  const state = getState();

  return `
    <main class="projects-hub">
      <div class="hub-container">
        <section class="hub-hero">
          <div>
            <div class="hub-kicker">РАБОЧИЕ ПРОСТРАНСТВА КОМАНДЫ</div>
            <h1 class="hub-title">Одна доска <span>для команды и ИИ</span></h1>
            <p class="hub-subtitle">
              Создавайте доску под каждый проект: собирайте заметки, файлы, ветки Git, диалоги с нейросетями
              и результаты внешних агентов через MCP в одном пространстве.
            </p>
          </div>
          <div class="hub-controls">
            <button class="btn-secondary" data-action="hub-reset-demo">Сбросить демо</button>
            <button class="btn-primary" data-action="hub-instant-new">+ Новый проект</button>
          </div>
        </section>

        <section class="projects-grid">
          ${state.projects
            .map((p) => {
              const isOpen = state.openTabIds.includes(p.id);
              const totalAreas = p.pages.reduce((sum, pg) => sum + pg.areas.length, 0);
              const firstAreas = p.pages[0]?.areas || [];
              return `
                <button class="project-tile ${isOpen ? 'active' : ''}" data-hub-select="${escapeHtml(p.id)}">
                  <div class="project-preview">
                    ${firstAreas
                      .slice(0, 2)
                      .map(
                        (area, idx) => `
                      <div class="mini-frame">
                        <div class="mini-box ${idx === 0 ? 'accent' : ''}"></div>
                        <div class="mini-box"></div>
                        <div class="mini-box"></div>
                        <div class="mini-box ${area.cards.some((c) => c.highlight) ? 'accent' : ''}"></div>
                      </div>
                    `
                      )
                      .join('')}
                  </div>
                  <div class="project-info">
                    <div class="project-name">
                      <span>${escapeHtml(p.name)}</span>
                      <span class="sidebar-mcp-tag">${pluralRu(totalAreas, ['задача', 'задачи', 'задач'])}</span>
                    </div>
                    <div class="project-meta">Обновлено: ${escapeHtml(p.updatedAt)} · ${pluralRu(p.pages.length, ['страница', 'страницы', 'страниц'])}</div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </section>
      </div>
    </main>
  `;
}

export function bindProjectsViewEvents(root) {
  root.querySelectorAll('[data-hub-select]').forEach((btn) => {
    btn.addEventListener('click', () => openProjectTab(btn.dataset.hubSelect));
  });

  root.querySelector('[data-action="hub-reset-demo"]')?.addEventListener('click', () => {
    resetDemo();
  });

  root.querySelector('[data-action="hub-instant-new"]')?.addEventListener('click', () => {
    createProjectInstant();
  });
}
