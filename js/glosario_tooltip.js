/**
 * js/glosario_tooltip.js — Componente Global GlosarioTooltip y Modal Glosario
 * ============================================================================
 * Aplica `data/normativa/glosario_siglas_aysen.json` de forma transversal en:
 *   - Sección de Datos (index.html: Indicadores, Drawer y Actores)
 *   - Laboratorio Sistémico (laboratorio.html, heredado via cabecera_global.js)
 *   - Consultor de Datos Territorial (consultor.html)
 *   - Portada y Visualizador de Complejidad (cuando corresponde)
 *
 * Cumple WCAG 1.4.13 (tooltip hoverable, dismissible con Escape, persistent)
 * y usa <dialog id="glosario-dialog" closedby="any"> con fallback para Safari.
 */
(function (root) {
  'use strict';

  var GLOSSARY_URL = 'data/normativa/glosario_siglas_aysen.json';
  var SKIP_TAGS = {
    SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, CODE: 1, PRE: 1,
    TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1,
    SVG: 1, CANVAS: 1, BUTTON: 1, A: 1, KBD: 1, H1: 0, TITLE: 1
  };
  var CATEGORY_LABELS = {
    all: 'Todas',
    institucion: 'Institución',
    instrumento: 'Instrumento',
    norma: 'Norma',
    salud: 'Salud',
    cultura: 'Cultura',
    ciencia: 'Ciencia',
    dato: 'Dato'
  };

  var state = {
    loaded: false,
    loadingPromise: null,
    entries: [],
    bySigla: Object.create(null),
    siglaRegex: null,
    actualizado: '2026-12-23',
    activeTrigger: null,
    hideTimer: null,
    activeCategory: 'all',
    observer: null,
    observeTimer: null
  };

  function normalizeSearch(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function escapeRegExp(s) {
    return String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function compileEntries(data) {
    var entradas = (data && Array.isArray(data.entradas)) ? data.entradas : [];
    if (!entradas.length) return false;
    state.entries = entradas.slice();
    state.actualizado = (data && data.actualizado) ? String(data.actualizado) : '2026-12-23';
    state.bySigla = Object.create(null);

    var siglas = [];
    for (var i = 0; i < entradas.length; i++) {
      var e = entradas[i];
      if (!e || !e.sigla) continue;
      state.bySigla[e.sigla] = e;
      siglas.push(e.sigla);
    }

    siglas.sort(function (a, b) { return b.length - a.length; });
    var alts = siglas.map(escapeRegExp).join('|');
    // Match exact capitalization (case-sensitive) to avoid matching words like "sea" or "sec"
    try {
      state.siglaRegex = new RegExp('(?<![A-Za-zÀ-ÿ0-9_-])(' + alts + ')(?![A-Za-zÀ-ÿ0-9_-])', 'g');
    } catch (_) {
      state.siglaRegex = new RegExp('\\b(' + alts + ')\\b', 'g');
    }
    state.loaded = true;
    return true;
  }

  function loadGlossary() {
    if (state.loaded) return Promise.resolve(state.entries);
    if (state.loadingPromise) return state.loadingPromise;

    if (root && root.AYSEN_NORMATIVA_RAG && root.AYSEN_NORMATIVA_RAG.glosario) {
      if (compileEntries(root.AYSEN_NORMATIVA_RAG.glosario)) {
        return Promise.resolve(state.entries);
      }
    }

    if (typeof fetch !== 'function') {
      return Promise.resolve([]);
    }

    state.loadingPromise = fetch(GLOSSARY_URL, { cache: 'default' })
      .then(function (resp) {
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
      })
      .then(function (json) {
        compileEntries(json);
        return state.entries;
      })
      .catch(function () {
        return [];
      });

    return state.loadingPromise;
  }

  function ensureTooltipEl() {
    if (typeof document === 'undefined' || !document.body) return null;
    var el = document.getElementById('glosario-floating-tooltip');
    if (el) return el;

    el = document.createElement('div');
    el.id = 'glosario-floating-tooltip';
    el.setAttribute('role', 'tooltip');
    el.setAttribute('popover', 'hint');
    el.setAttribute('aria-hidden', 'true');
    el.dataset.open = 'false';

    var head = document.createElement('div');
    head.className = 'glosario-tt-head';
    var siglaSpan = document.createElement('span');
    siglaSpan.className = 'glosario-tt-sigla';
    siglaSpan.id = 'glosario-tt-sigla';
    var catSpan = document.createElement('span');
    catSpan.className = 'glosario-tt-cat';
    catSpan.id = 'glosario-tt-cat';
    head.appendChild(siglaSpan);
    head.appendChild(catSpan);

    var nameEl = document.createElement('div');
    nameEl.className = 'glosario-tt-name';
    nameEl.id = 'glosario-tt-name';

    var descEl = document.createElement('p');
    descEl.className = 'glosario-tt-desc';
    descEl.id = 'glosario-tt-desc';

    var footerEl = document.createElement('div');
    footerEl.className = 'glosario-tt-footer';
    var openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'glosario-tt-link';
    openBtn.textContent = 'Ver en Glosario';
    openBtn.addEventListener('click', function () {
      var term = el.dataset.currentSigla || '';
      hideTooltip(true);
      openModal(term);
    });
    footerEl.appendChild(openBtn);

    el.appendChild(head);
    el.appendChild(nameEl);
    el.appendChild(descEl);
    el.appendChild(footerEl);

    // WCAG 1.4.13: hoverable — moving pointer onto tooltip keeps it open
    el.addEventListener('mouseenter', function () {
      clearTimeout(state.hideTimer);
    });
    el.addEventListener('mouseleave', function () {
      scheduleHide();
    });

    document.body.appendChild(el);
    return el;
  }

  function positionTooltip(trigger, tt) {
    if (!trigger || !tt || typeof trigger.getBoundingClientRect !== 'function') return;
    var rect = trigger.getBoundingClientRect();
    var vw = window.innerWidth || 1024;
    var vh = window.innerHeight || 768;
    var margin = 10;

    tt.style.left = '0px';
    tt.style.top = '0px';
    var ttRect = tt.getBoundingClientRect();
    var w = ttRect.width || 280;
    var h = ttRect.height || 120;

    var left = rect.left + (rect.width / 2) - (w / 2);
    if (left < margin) left = margin;
    if (left + w > vw - margin) left = Math.max(margin, vw - w - margin);

    var top = rect.top - h - 8;
    if (top < margin) {
      top = rect.bottom + 8;
    }
    if (top + h > vh - margin) {
      top = Math.max(margin, vh - h - margin);
    }

    tt.style.left = Math.round(left) + 'px';
    tt.style.top = Math.round(top) + 'px';
  }

  function showTooltip(trigger) {
    if (!trigger) return;
    var sigla = trigger.getAttribute('data-sigla');
    var entry = state.bySigla[sigla];
    if (!entry) return;

    clearTimeout(state.hideTimer);
    var tt = ensureTooltipEl();
    if (!tt) return;

    tt.dataset.currentSigla = entry.sigla;
    var siglaEl = document.getElementById('glosario-tt-sigla');
    var catEl = document.getElementById('glosario-tt-cat');
    var nameEl = document.getElementById('glosario-tt-name');
    var descEl = document.getElementById('glosario-tt-desc');
    if (siglaEl) siglaEl.textContent = entry.sigla;
    if (catEl) catEl.textContent = CATEGORY_LABELS[entry.categoria] || entry.categoria || '';
    if (nameEl) nameEl.textContent = entry.nombre_completo || entry.sigla;
    if (descEl) descEl.textContent = entry.explicacion_corta || '';

    tt.dataset.open = 'true';
    tt.setAttribute('aria-hidden', 'false');
    if (typeof tt.showPopover === 'function') {
      try {
        if (!tt.matches(':popover-open')) tt.showPopover();
      } catch (_) {}
    }

    positionTooltip(trigger, tt);
    state.activeTrigger = trigger;
  }

  function hideTooltip(immediate) {
    var tt = document.getElementById('glosario-floating-tooltip');
    if (!tt) return;
    clearTimeout(state.hideTimer);
    var doHide = function () {
      tt.dataset.open = 'false';
      tt.setAttribute('aria-hidden', 'true');
      if (typeof tt.hidePopover === 'function') {
        try {
          if (tt.matches(':popover-open')) tt.hidePopover();
        } catch (_) {}
      }
      state.activeTrigger = null;
    };
    if (immediate) doHide();
    else state.hideTimer = setTimeout(doHide, 140);
  }

  function scheduleHide() {
    clearTimeout(state.hideTimer);
    state.hideTimer = setTimeout(function () {
      hideTooltip(true);
    }, 160);
  }

  function shouldSkipNode(node) {
    if (!node || !node.parentElement) return true;
    var el = node.parentElement;
    while (el) {
      if (SKIP_TAGS[el.tagName]) return true;
      if (el.id === 'glosario-dialog' || el.id === 'glosario-floating-tooltip') return true;
      if (el.classList && (el.classList.contains('glosario-term') || el.classList.contains('brand-header') || el.classList.contains('global-header'))) {
        return true;
      }
      if (el.getAttribute && el.getAttribute('data-glosario-skip') === 'true') return true;
      el = el.parentElement;
    }
    return false;
  }

  function decorateElement(rootEl) {
    if (!state.loaded || !state.siglaRegex) return 0;
    if (typeof document === 'undefined' || !rootEl) return 0;

    var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, null, false);
    var textNodes = [];
    var current;
    while ((current = walker.nextNode())) {
      var val = current.nodeValue;
      if (!val || val.length < 2) continue;
      if (shouldSkipNode(current)) continue;
      state.siglaRegex.lastIndex = 0;
      if (state.siglaRegex.test(val)) {
        textNodes.push(current);
      }
    }

    var replacedCount = 0;
    for (var i = 0; i < textNodes.length; i++) {
      var textNode = textNodes[i];
      var text = textNode.nodeValue;
      if (!text || !textNode.parentNode) continue;

      state.siglaRegex.lastIndex = 0;
      var frag = document.createDocumentFragment();
      var lastIdx = 0;
      var match;
      var changed = false;

      while ((match = state.siglaRegex.exec(text)) !== null) {
        var sigla = match[1];
        if (!state.bySigla[sigla]) continue;
        if (match.index > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
        }
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'glosario-term';
        btn.setAttribute('data-sigla', sigla);
        btn.setAttribute('aria-describedby', 'glosario-floating-tooltip');
        btn.textContent = sigla;
        frag.appendChild(btn);
        lastIdx = match.index + sigla.length;
        changed = true;
        replacedCount++;
      }

      if (changed) {
        if (lastIdx < text.length) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        }
        textNode.parentNode.replaceChild(frag, textNode);
      }
    }
    return replacedCount;
  }

  function renderDialogEntries(queryText) {
    var grid = document.getElementById('glosario-dlg-grid');
    var countEl = document.getElementById('glosario-dlg-count');
    if (!grid) return;

    var q = normalizeSearch(queryText || '');
    var filtered = state.entries.filter(function (e) {
      if (state.activeCategory !== 'all' && e.categoria !== state.activeCategory) return false;
      if (!q) return true;
      var hay = normalizeSearch((e.sigla || '') + ' ' + (e.nombre_completo || '') + ' ' + (e.explicacion_corta || '') + ' ' + (e.categoria || ''));
      return hay.indexOf(q) !== -1;
    });

    if (countEl) {
      countEl.textContent = filtered.length + ' de ' + state.entries.length + ' siglas';
    }

    grid.innerHTML = '';
    if (!filtered.length) {
      var empty = document.createElement('div');
      empty.className = 'glosario-empty';
      empty.textContent = 'No se encontraron siglas que coincidan con tu búsqueda.';
      grid.appendChild(empty);
      return;
    }

    var frag = document.createDocumentFragment();
    for (var i = 0; i < filtered.length; i++) {
      var e = filtered[i];
      var card = document.createElement('article');
      card.className = 'glosario-card';

      var top = document.createElement('div');
      top.className = 'glosario-card-top';
      var sEl = document.createElement('span');
      sEl.className = 'glosario-card-sigla';
      sEl.textContent = e.sigla;
      var cEl = document.createElement('span');
      cEl.className = 'glosario-card-cat';
      cEl.textContent = CATEGORY_LABELS[e.categoria] || e.categoria || '';
      top.appendChild(sEl);
      top.appendChild(cEl);

      var nameEl = document.createElement('div');
      nameEl.className = 'glosario-card-name';
      nameEl.textContent = e.nombre_completo;

      var descEl = document.createElement('p');
      descEl.className = 'glosario-card-desc';
      descEl.textContent = e.explicacion_corta;

      card.appendChild(top);
      card.appendChild(nameEl);
      card.appendChild(descEl);
      frag.appendChild(card);
    }
    grid.appendChild(frag);
  }

  function ensureDialogEl() {
    if (typeof document === 'undefined' || !document.body) return null;
    var dlg = document.getElementById('glosario-dialog');
    if (dlg) return dlg;

    dlg = document.createElement('dialog');
    dlg.id = 'glosario-dialog';
    dlg.setAttribute('closedby', 'any');
    dlg.setAttribute('aria-labelledby', 'glosario-dialog-title');

    var header = document.createElement('div');
    header.className = 'glosario-dlg-header';
    var titleWrap = document.createElement('div');
    var h1 = document.createElement('h1');
    h1.id = 'glosario-dialog-title';
    h1.className = 'glosario-dlg-title';
    h1.textContent = 'Glosario de Siglas de Aysén';
    var sub = document.createElement('p');
    sub.className = 'glosario-dlg-subtitle';
    sub.textContent = 'Instituciones, instrumentos de planificación, normas y métricas en lenguaje claro.';
    titleWrap.appendChild(h1);
    titleWrap.appendChild(sub);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'glosario-dlg-close';
    closeBtn.setAttribute('aria-label', 'Cerrar glosario');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', function () {
      closeModal();
    });
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);

    var controls = document.createElement('div');
    controls.className = 'glosario-dlg-controls';
    var searchRow = document.createElement('div');
    searchRow.className = 'glosario-dlg-search-row';
    var searchInput = document.createElement('input');
    searchInput.type = 'search';
    searchInput.id = 'glosario-dlg-search';
    searchInput.className = 'glosario-dlg-search';
    searchInput.setAttribute('placeholder', 'Buscar sigla, institución o concepto (ej. SMA, ECMPO, FNDR)...');
    searchInput.setAttribute('aria-label', 'Buscar en el glosario de siglas');
    searchInput.setAttribute('autofocus', '');
    var countEl = document.createElement('span');
    countEl.id = 'glosario-dlg-count';
    countEl.className = 'glosario-dlg-count';
    searchRow.appendChild(searchInput);
    searchRow.appendChild(countEl);

    var catsRow = document.createElement('div');
    catsRow.className = 'glosario-dlg-cats';
    catsRow.setAttribute('role', 'group');
    catsRow.setAttribute('aria-label', 'Filtrar siglas por categoría');
    Object.keys(CATEGORY_LABELS).forEach(function (catKey) {
      var cb = document.createElement('button');
      cb.type = 'button';
      cb.className = 'glosario-cat-btn';
      cb.dataset.cat = catKey;
      cb.setAttribute('aria-pressed', catKey === 'all' ? 'true' : 'false');
      cb.textContent = CATEGORY_LABELS[catKey];
      cb.addEventListener('click', function () {
        state.activeCategory = catKey;
        catsRow.querySelectorAll('.glosario-cat-btn').forEach(function (b) {
          b.setAttribute('aria-pressed', b.dataset.cat === catKey ? 'true' : 'false');
        });
        renderDialogEntries(searchInput.value);
      });
      catsRow.appendChild(cb);
    });

    searchInput.addEventListener('input', function () {
      renderDialogEntries(searchInput.value);
    });

    controls.appendChild(searchRow);
    controls.appendChild(catsRow);

    var body = document.createElement('div');
    body.className = 'glosario-dlg-body';
    var grid = document.createElement('div');
    grid.id = 'glosario-dlg-grid';
    grid.className = 'glosario-grid';
    body.appendChild(grid);

    var footer = document.createElement('div');
    footer.className = 'glosario-dlg-footer';
    var fLeft = document.createElement('span');
    fLeft.id = 'glosario-dlg-updated';
    fLeft.textContent = 'Actualizado: ' + state.actualizado;
    var fRight = document.createElement('span');
    fRight.textContent = 'Presiona Esc o haz clic fuera para cerrar';
    footer.appendChild(fLeft);
    footer.appendChild(fRight);

    dlg.appendChild(header);
    dlg.appendChild(controls);
    dlg.appendChild(body);
    dlg.appendChild(footer);

    // Fallback de light-dismiss para navegadores sin `closedby` (ej. Safari)
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      var pressedOutside = false;
      var isOutside = function (e) {
        var r = dlg.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      dlg.addEventListener('pointerdown', function (e) { pressedOutside = isOutside(e); });
      dlg.addEventListener('pointerup', function (e) {
        if (pressedOutside && isOutside(e)) dlg.close();
      });
    }

    dlg.addEventListener('close', function () {
      dlg.returnValue = '';
    });

    document.body.appendChild(dlg);
    return dlg;
  }

  function openModal(initialQuery) {
    loadGlossary().then(function () {
      hideTooltip(true);
      var dlg = ensureDialogEl();
      if (!dlg) return;

      var searchInput = document.getElementById('glosario-dlg-search');
      var updatedEl = document.getElementById('glosario-dlg-updated');
      if (updatedEl) updatedEl.textContent = 'Actualizado: ' + state.actualizado;

      state.activeCategory = 'all';
      dlg.querySelectorAll('.glosario-cat-btn').forEach(function (b) {
        b.setAttribute('aria-pressed', b.dataset.cat === 'all' ? 'true' : 'false');
      });

      if (searchInput) {
        searchInput.value = initialQuery ? String(initialQuery) : '';
      }
      renderDialogEntries(searchInput ? searchInput.value : '');

      if (typeof dlg.showModal === 'function') {
        if (!dlg.open) dlg.showModal();
      } else {
        dlg.setAttribute('open', '');
      }
      if (searchInput && typeof searchInput.focus === 'function') {
        searchInput.focus();
      }
    });
  }

  function closeModal() {
    var dlg = document.getElementById('glosario-dialog');
    if (!dlg) return;
    if (typeof dlg.close === 'function' && dlg.open) dlg.close();
    else dlg.removeAttribute('open');
  }

  function bindGlobalEvents() {
    if (typeof document === 'undefined' || root.__glosarioEventsBound) return;
    root.__glosarioEventsBound = true;

    document.addEventListener('mouseover', function (e) {
      var trigger = e.target && e.target.closest ? e.target.closest('.glosario-term') : null;
      if (trigger) showTooltip(trigger);
    });

    document.addEventListener('mouseout', function (e) {
      var trigger = e.target && e.target.closest ? e.target.closest('.glosario-term') : null;
      if (!trigger) return;
      var related = e.relatedTarget;
      var tt = document.getElementById('glosario-floating-tooltip');
      if (tt && related && (tt === related || tt.contains(related))) return;
      scheduleHide();
    });

    document.addEventListener('focusin', function (e) {
      var trigger = e.target && e.target.closest ? e.target.closest('.glosario-term') : null;
      if (trigger) showTooltip(trigger);
    });

    document.addEventListener('focusout', function (e) {
      var trigger = e.target && e.target.closest ? e.target.closest('.glosario-term') : null;
      if (!trigger) return;
      var related = e.relatedTarget;
      var tt = document.getElementById('glosario-floating-tooltip');
      if (tt && related && (tt === related || tt.contains(related))) return;
      scheduleHide();
    });

    document.addEventListener('click', function (e) {
      var openTrigger = e.target && e.target.closest ? e.target.closest('[data-open-glosario]') : null;
      if (openTrigger) {
        e.preventDefault();
        openModal(openTrigger.getAttribute('data-open-glosario') || '');
        return;
      }

      var term = e.target && e.target.closest ? e.target.closest('.glosario-term') : null;
      if (term) {
        e.preventDefault();
        e.stopPropagation();
        if (state.activeTrigger === term) {
          var ttEl = document.getElementById('glosario-floating-tooltip');
          if (ttEl && ttEl.dataset.open === 'true') {
            hideTooltip(true);
            return;
          }
        }
        showTooltip(term);
        return;
      }

      var tt = document.getElementById('glosario-floating-tooltip');
      if (tt && tt.dataset.open === 'true' && !tt.contains(e.target)) {
        hideTooltip(true);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        hideTooltip(true);
      }
    });

    window.addEventListener('scroll', function () {
      if (state.activeTrigger) {
        var tt = document.getElementById('glosario-floating-tooltip');
        if (tt && tt.dataset.open === 'true') {
          positionTooltip(state.activeTrigger, tt);
        }
      }
    }, true);
  }

  function ensureAccessButton() {
    if (typeof document === 'undefined' || !document.body) return;
    if (document.getElementById('btn-open-glosario') || document.querySelector('[data-open-glosario]')) return;

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'btn-open-glosario';
    btn.className = 'glosario-trigger-btn glosario-fab-btn';
    btn.textContent = 'Glosario';
    btn.setAttribute('aria-label', 'Abrir glosario de siglas de Aysén');
    btn.addEventListener('click', function () { openModal(''); });

    // Prefer footer placement when available (so we do not clutter the canvas)
    var footer = document.querySelector('footer');
    if (footer && !footer.classList.contains('exec-biblio-section')) {
      btn.classList.remove('glosario-fab-btn');
      var container = footer.querySelector('.flex.items-center.gap-6') || footer;
      container.appendChild(btn);
    } else {
      document.body.appendChild(btn);
    }
  }

  function startObserver() {
    if (typeof MutationObserver === 'undefined' || !document.body || state.observer) return;
    var pendingRoots = [];
    state.observer = new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i++) {
        var added = mutations[i].addedNodes;
        for (var j = 0; j < added.length; j++) {
          var n = added[j];
          if (n && n.nodeType === 1) {
            if (n.id === 'glosario-floating-tooltip' || n.id === 'glosario-dialog') continue;
            if (n.classList && n.classList.contains('glosario-term')) continue;
            pendingRoots.push(n);
          }
        }
      }
      if (!pendingRoots.length) return;
      clearTimeout(state.observeTimer);
      state.observeTimer = setTimeout(function () {
        var batch = pendingRoots.splice(0, pendingRoots.length);
        for (var k = 0; k < batch.length; k++) {
          if (batch[k] && batch[k].isConnected) {
            decorateElement(batch[k]);
          }
        }
      }, 220);
    });
    state.observer.observe(document.body, { childList: true, subtree: true });
  }

  function init() {
    if (typeof document === 'undefined') return;
    bindGlobalEvents();
    ensureAccessButton();
    loadGlossary().then(function () {
      if (state.loaded && document.body) {
        decorateElement(document.body);
        startObserver();
      }
    });
  }

  var api = {
    load: loadGlossary,
    decorateElement: decorateElement,
    openModal: openModal,
    closeModal: closeModal,
    getEntries: function () { return state.entries.slice(); },
    lookup: function (sigla) { return state.bySigla[sigla] || null; },
    init: init
  };

  if (root) root.GlosarioTooltip = api;
  if (typeof module === 'object' && module.exports) module.exports = api;

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init);
    } else {
      init();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
