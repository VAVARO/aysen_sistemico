/**
 * js/actores_mapa.js — Vista Editorial de Actores y Normativa (Sprint 15)
 * =========================================================================
 * Consume `data/normativa/mapa_actores_ui.json` (vista_regional equilibrada 5/5/5)
 * y renderiza una sola página desplazable en 3 bloques verticales continuos:
 *   1. Mapa de actores: 3 columnas fijas (5 tarjetas por columna) con vínculos simétricos.
 *   2. Ley vs. práctica: ancho completo, filtrado en vivo por actor + botón "Ver todas".
 *   3. Índice compacto de leyes: tabla semántica responsiva con enlaces oficiales BCN.
 */
(function (root) {
  'use strict';

  var DATA_URL = 'data/normativa/mapa_actores_ui.json';

  var REL_LABELS = {
    financia: 'Financiamiento',
    fiscaliza: 'Fiscalización',
    apela_o_revisa: 'Revisión o apelación',
    otorga_permiso: 'Permisos y regulación',
    consulta_vinculante: 'Consulta vinculante',
    conflicto_o_tension: 'Tensión o conflicto',
    coordina_o_comite: 'Coordinación',
    evidencia_e_incidencia: 'Evidencia e incidencia'
  };

  var state = {
    data: null,
    loading: null,
    selectedActorId: null,
    lawFilter: '',
    nodeById: Object.create(null)
  };

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function safeUrl(u) {
    var s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : '#';
  }

  function normSearch(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function getRegional() {
    return (state.data && state.data.vista_regional) || {
      columnas: [],
      nodos: [],
      aristas: [],
      brechas: [],
      indice_leyes: []
    };
  }

  function getSymmetricLinks(actorId) {
    var vr = getRegional();
    var out = [];
    (vr.aristas || []).forEach(function (a) {
      if (a.origen_canonico === actorId || a.destino_canonico === actorId) {
        var peerId = a.origen_canonico === actorId ? a.destino_canonico : a.origen_canonico;
        var peer = state.nodeById[peerId];
        if (!peer) return;
        out.push({
          peerId: peerId,
          peerName: peer.nombre_corto,
          tipos: (a.tipos_relacion || []).map(function (t) { return REL_LABELS[t] || t; }).join(' · '),
          mecanismo: (a.mecanismos_ejemplo || []).join(' ')
        });
      }
    });
    return out;
  }

  function selectActor(actorId) {
    if (state.selectedActorId === actorId) {
      state.selectedActorId = null;
    } else {
      state.selectedActorId = actorId || null;
    }
    updateSelectionHighlights();
    renderLinksStrip();
    renderBrechas();
  }

  function clearActorSelection() {
    state.selectedActorId = null;
    updateSelectionHighlights();
    renderLinksStrip();
    renderBrechas();
  }

  function updateSelectionHighlights() {
    var grid = document.getElementById('actores-columns-grid');
    if (!grid) return;
    var cards = grid.querySelectorAll('.actor-card');
    if (!state.selectedActorId) {
      cards.forEach(function (c) {
        c.classList.remove('is-selected', 'is-connected', 'is-dimmed');
        c.setAttribute('aria-pressed', 'false');
      });
      return;
    }
    var connected = Object.create(null);
    getSymmetricLinks(state.selectedActorId).forEach(function (lnk) {
      connected[lnk.peerId] = true;
    });
    cards.forEach(function (c) {
      var id = c.getAttribute('data-actor-id');
      var isSel = id === state.selectedActorId;
      var isConn = Boolean(connected[id]);
      c.classList.toggle('is-selected', isSel);
      c.classList.toggle('is-connected', !isSel && isConn);
      c.classList.toggle('is-dimmed', !isSel && !isConn);
      c.setAttribute('aria-pressed', isSel ? 'true' : 'false');
    });
  }

  function renderColumns() {
    var grid = document.getElementById('actores-columns-grid');
    if (!grid) return;
    grid.innerHTML = '';

    var vr = getRegional();
    var nodes = vr.nodos || [];
    state.nodeById = Object.create(null);
    nodes.forEach(function (n) { state.nodeById[n.id_canonico] = n; });

    (vr.columnas || []).forEach(function (col) {
      var colWrap = el('div', 'actores-column');
      colWrap.setAttribute('data-col-id', col.id);

      var head = el('div', 'actores-col-head');
      head.appendChild(el('h3', 'actores-col-title', col.titulo));
      head.appendChild(el('p', 'actores-col-desc', col.subtitulo || ''));
      colWrap.appendChild(head);

      var stack = el('div', 'actores-cards-stack');
      var colNodes = nodes.filter(function (n) { return n.columna === col.id; });
      colNodes.forEach(function (n) {
        var btn = el('button', 'actor-card');
        btn.type = 'button';
        btn.setAttribute('data-actor-id', n.id_canonico);
        btn.setAttribute('aria-pressed', 'false');

        var top = el('div', 'actor-card-top');
        top.appendChild(el('span', 'actor-card-name', n.nombre_corto));
        var isExt = n.sede_decision === 'santiago' || n.sede_decision === 'otra_region';
        if (isExt) {
          top.appendChild(el('span', 'actor-card-badge is-external', 'Nivel central'));
        }
        btn.appendChild(top);

        btn.appendChild(el('span', 'actor-card-role', n.rol_breve || n.nombre));

        var meta = el('div', 'actor-card-meta');
        var linksCount = getSymmetricLinks(n.id_canonico).length;
        meta.appendChild(el('span', '', n.sigla || ''));
        meta.appendChild(el('span', '', linksCount + ' vínculos'));
        btn.appendChild(meta);

        btn.addEventListener('click', function () {
          selectActor(n.id_canonico);
        });
        stack.appendChild(btn);
      });

      colWrap.appendChild(stack);
      grid.appendChild(colWrap);
    });

    updateSelectionHighlights();
    if (root.GlosarioTooltip && typeof root.GlosarioTooltip.decorateElement === 'function') {
      root.GlosarioTooltip.decorateElement(grid);
    }
  }

  function renderLinksStrip() {
    var strip = document.getElementById('actor-links-strip');
    if (!strip) return;
    if (!state.selectedActorId || !state.nodeById[state.selectedActorId]) {
      strip.hidden = true;
      strip.innerHTML = '';
      return;
    }

    var actor = state.nodeById[state.selectedActorId];
    var links = getSymmetricLinks(state.selectedActorId);
    strip.hidden = false;
    strip.innerHTML = '';

    var head = el('div', 'actor-links-strip-head');
    head.appendChild(el('h3', 'actor-links-title', actor.nombre_corto + ' — ' + links.length + ' vínculos directos'));
    var clearBtn = el('button', 'actores-reset-btn', 'Limpiar selección');
    clearBtn.type = 'button';
    clearBtn.addEventListener('click', clearActorSelection);
    head.appendChild(clearBtn);
    strip.appendChild(head);

    var ul = el('ul', 'actor-links-list');
    links.forEach(function (lnk) {
      var li = el('li', 'actor-link-item');
      li.appendChild(el('span', 'actor-link-pair', actor.nombre_corto + ' ↔ ' + lnk.peerName));
      li.appendChild(el('span', 'actor-link-type', lnk.tipos));
      if (lnk.mecanismo) {
        li.appendChild(document.createTextNode(' — ' + lnk.mecanismo));
      }
      ul.appendChild(li);
    });
    strip.appendChild(ul);
  }

  function renderBrechas() {
    var listEl = document.getElementById('brechas-grid');
    var statusEl = document.getElementById('brechas-filter-pill');
    var resetBtn = document.getElementById('btnVerTodasBrechas');
    if (!listEl) return;

    var vr = getRegional();
    var allGaps = vr.brechas || [];
    var filtered = state.selectedActorId
      ? allGaps.filter(function (g) {
          return Array.isArray(g.actores_ids) && g.actores_ids.indexOf(state.selectedActorId) !== -1;
        })
      : allGaps;

    if (statusEl) {
      if (state.selectedActorId && state.nodeById[state.selectedActorId]) {
        statusEl.textContent = filtered.length + ' de ' + allGaps.length + ' brechas · ' + state.nodeById[state.selectedActorId].nombre_corto;
      } else {
        statusEl.textContent = allGaps.length + ' brechas';
      }
    }
    if (resetBtn) {
      resetBtn.hidden = !state.selectedActorId;
    }

    listEl.innerHTML = '';
    if (!filtered.length) {
      listEl.appendChild(el('p', 'actores-section-sub', 'No se encontraron brechas registradas para el filtro actual.'));
      return;
    }

    filtered.forEach(function (g) {
      var card = el('article', 'brecha-card');
      card.setAttribute('data-gap-id', g.id || '');

      var head = el('div', 'brecha-head');
      head.appendChild(el('h3', 'brecha-title', g.titulo));
      head.appendChild(el('span', 'brecha-tema', (g.tema || 'Gobernanza') + ' · Hub ' + (g.hub_numero || '')));
      card.appendChild(head);

      var cols = el('div', 'brecha-cols');
      var cLey = el('div', 'brecha-col');
      cLey.appendChild(el('span', 'brecha-col-label', 'Qué dice la ley'));
      cLey.appendChild(document.createTextNode(g.ley || ''));

      var cPrac = el('div', 'brecha-col is-practica');
      cPrac.appendChild(el('span', 'brecha-col-label', 'Qué pasa en Aysén'));
      cPrac.appendChild(document.createTextNode(g.practica || ''));

      cols.appendChild(cLey);
      cols.appendChild(cPrac);
      card.appendChild(cols);

      var foot = el('div', 'brecha-footer');
      if (g.norma_bcn && g.norma_bcn.url_bcn) {
        var normWrap = el('span', '');
        normWrap.appendChild(document.createTextNode('Norma: '));
        var normA = el('a', 'brecha-source-link', g.norma_bcn.titulo + ' (BCN) ↗');
        normA.href = safeUrl(g.norma_bcn.url_bcn);
        normA.target = '_blank';
        normA.rel = 'noopener noreferrer';
        normWrap.appendChild(normA);
        foot.appendChild(normWrap);
      }

      if (g.estudio_fuente && g.estudio_fuente.titulo) {
        var estWrap = el('span', '');
        var estLabel = g.estudio_fuente.autor + (g.estudio_fuente.anio ? ' (' + g.estudio_fuente.anio + ')' : '') + ' — ' + g.estudio_fuente.titulo;
        if (g.estudio_fuente.url && /^https?:\/\//i.test(g.estudio_fuente.url)) {
          estWrap.appendChild(document.createTextNode('Estudio: '));
          var estA = el('a', 'brecha-source-link', estLabel + ' ↗');
          estA.href = safeUrl(g.estudio_fuente.url);
          estA.target = '_blank';
          estA.rel = 'noopener noreferrer';
          estWrap.appendChild(estA);
        } else {
          estWrap.textContent = 'Estudio: ' + estLabel;
        }
        foot.appendChild(estWrap);
      }

      card.appendChild(foot);
      listEl.appendChild(card);
    });

    if (root.GlosarioTooltip && typeof root.GlosarioTooltip.decorateElement === 'function') {
      root.GlosarioTooltip.decorateElement(listEl);
    }
  }

  function renderLeyesTable() {
    var tbody = document.getElementById('leyes-table-body');
    var meta = document.getElementById('leyes-count-meta');
    if (!tbody) return;

    var vr = getRegional();
    var allLaws = vr.indice_leyes || [];
    var q = normSearch(state.lawFilter);
    var rows = q
      ? allLaws.filter(function (l) {
          return normSearch((l.ley || '') + ' ' + (l.tema || '') + ' ' + (l.numero || '') + ' hub ' + (l.hub || '')).indexOf(q) !== -1;
        })
      : allLaws;

    if (meta) {
      meta.textContent = rows.length === allLaws.length
        ? (allLaws.length + ' normas en BCN')
        : (rows.length + ' de ' + allLaws.length + ' normas en BCN');
    }

    tbody.innerHTML = '';
    rows.forEach(function (l) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.setAttribute('scope', 'row');
      th.textContent = l.ley;

      var tdTema = document.createElement('td');
      tdTema.textContent = 'Hub ' + l.hub + ' · ' + l.tema;

      var tdLink = document.createElement('td');
      var a = el('a', 'bcn-link', 'Ley Chile (BCN) ↗');
      a.href = safeUrl(l.url_bcn);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      tdLink.appendChild(a);

      tr.appendChild(th);
      tr.appendChild(tdTema);
      tr.appendChild(tdLink);
      tbody.appendChild(tr);
    });
  }

  function bindControls() {
    var resetBtn = document.getElementById('btnVerTodasBrechas');
    if (resetBtn && !resetBtn.dataset.bound) {
      resetBtn.dataset.bound = '1';
      resetBtn.addEventListener('click', clearActorSelection);
    }

    var lawSearch = document.getElementById('leyes-search-input');
    if (lawSearch && !lawSearch.dataset.bound) {
      lawSearch.dataset.bound = '1';
      lawSearch.addEventListener('input', function () {
        state.lawFilter = lawSearch.value || '';
        renderLeyesTable();
      });
    }
  }

  function loadData() {
    if (state.data) return Promise.resolve(state.data);
    if (state.loading) return state.loading;
    state.loading = fetch(DATA_URL, { cache: 'default' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (json) {
        state.data = json;
        return json;
      });
    return state.loading;
  }

  function mount() {
    bindControls();
    var grid = document.getElementById('actores-columns-grid');
    if (state.data) {
      renderColumns();
      renderLinksStrip();
      renderBrechas();
      renderLeyesTable();
      return Promise.resolve();
    }
    if (grid) grid.textContent = 'Cargando mapa de actores y marco normativo...';
    return loadData()
      .then(function () {
        renderColumns();
        renderLinksStrip();
        renderBrechas();
        renderLeyesTable();
      })
      .catch(function (err) {
        if (grid) grid.textContent = 'No se pudo cargar mapa_actores_ui.json: ' + err.message;
      });
  }

  root.ActoresMapa = {
    mount: mount,
    selectActor: selectActor,
    clearSelection: clearActorSelection,
    getSymmetricLinks: getSymmetricLinks,
    isLoaded: function () { return Boolean(state.data); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
