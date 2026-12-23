/**
 * js/actores_mapa.js — Mapa Interactivo de Actores e Instituciones (Pestaña Actores)
 * ===================================================================================
 * Vive exclusivamente dentro de la Sección de Datos (index.html).
 * Carga diferida de `data/normativa/mapa_actores_ui.json`.
 * Panel lateral con 4 bloques siempre abiertos (sin acordeones cerrados):
 *   1. Qué hace (+ sede de decisión)
 *   2. Indicadores relacionados (chips que saltan a la pestaña Indicadores)
 *   3. Ley vs. práctica (dos columnas)
 *   4. Fuentes (leyes BCN y estudios siempre visibles)
 */
(function (root) {
  'use strict';

  var DATA_URL = 'data/normativa/mapa_actores_ui.json';

  var CATEGORY_COLORS = {
    'Gobierno y financiamiento': '#00357f',
    'Permisos y regulación': '#1d6f8a',
    'Fiscalización y control': '#9a3412',
    'Territorio y comunidad': '#2d6a4f',
    'Ciencia y sociedad civil': '#5b4b8a'
  };

  var HUB_SHORT_NAMES = {
    I: 'I. Turismo',
    II: 'II. Pesca y Acuicultura',
    III: 'III. Energía',
    IV: 'IV. Gobernanza',
    V: 'V. Economía e Inversión',
    VI: 'VI. Social',
    VII: 'VII. Biodiversidad',
    VIII: 'VIII. Salud',
    IX: 'IX. Cultura',
    X: 'X. CTCi'
  };

  var HUB_TO_DATA_ID = {
    I: 'turismo',
    II: 'salmonicultura',
    III: 'energia',
    IV: 'gobernanza',
    V: 'inversion',
    VI: 'social',
    VII: 'biodiversidad',
    VIII: 'salud',
    IX: 'cultura',
    X: 'ctci'
  };

  var SEDE_LABELS = {
    aysen: 'Sede de decisión: Aysén',
    santiago: 'Sede de decisión: Santiago',
    otra_region: 'Sede de decisión: Otra región'
  };

  var EDGE_FILTERS = ['Todos', 'Financiamiento', 'Fiscalización', 'Permisos', 'Conflictos'];

  var REL_TO_FILTER = {
    financia: 'Financiamiento',
    fiscaliza: 'Fiscalización',
    apela_o_revisa: 'Fiscalización',
    otorga_permiso: 'Permisos',
    consulta_vinculante: 'Permisos',
    conflicto_o_tension: 'Conflictos',
    coordina_o_comite: 'Coordinación',
    evidencia_e_incidencia: 'Estudios e incidencia'
  };

  var state = {
    data: null,
    loading: null,
    mounted: false,
    scope: 'regional', // 'regional' | 'I'..'X'
    activeFilter: 'Todos',
    santiagoOnly: false,
    selectedNodeId: null,
    selectedEdgeIdx: null,
    simulation: null,
    zoomBehavior: null,
    svg: null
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

  function inferCategoryFromRoles(roles, escala) {
    var r = Array.isArray(roles) ? roles : [];
    if (escala === 'academia_tercer_sector') return 'Ciencia y sociedad civil';
    if (r.indexOf('contralor_judicial') !== -1 || r.indexOf('fiscalizador_sancionador') !== -1) return 'Fiscalización y control';
    if (r.indexOf('permisologia_habilitante') !== -1 && r.indexOf('ejecutor_inversion') === -1) return 'Permisos y regulación';
    if (r.indexOf('actor_territorial_social') !== -1 && r.indexOf('rector_politica') === -1) return 'Territorio y comunidad';
    return 'Gobierno y financiamiento';
  }

  function inferSedeRegional(node) {
    if (node.id_canonico === 'CAN_3TA') return 'otra_region';
    if (node.escala === 'nacional') return 'santiago';
    if (node.id_canonico === 'CAN_TERRAM_ONG') return 'santiago';
    return 'aysen';
  }

  function getRegionalGraph() {
    var vr = state.data.vista_regional || { nodos: [], aristas: [] };
    var nodes = (vr.nodos || []).map(function (n) {
      return {
        id: n.id_canonico,
        nombre_corto: n.nombre_corto || n.nombre,
        nombre_completo: n.nombre,
        sigla: n.sigla || '',
        categoria_ui: inferCategoryFromRoles(n.roles_consolidados, n.escala),
        sede_decision: inferSedeRegional(n),
        que_hace: 'Actor transversal presente en ' + (n.centralidad_hubs || 0) + ' ámbitos de Aysén (' + ((n.hubs_presentes || []).join(', ')) + '). Roles consolidados: ' + ((n.roles_consolidados || []).map(function (x) { return x.replace(/_/g, ' '); }).join(', ')) + '.',
        instrumentos: (n.hubs_presentes || []).map(function (h) { return 'Hub ' + (HUB_SHORT_NAMES[h] || h); }),
        url_oficial: n.url_oficial || '',
        indicadores_relacionados: [],
        fuentes_normativas: [],
        hubs_presentes: n.hubs_presentes || [],
        centralidad_hubs: n.centralidad_hubs || 1
      };
    });
    var edges = (vr.aristas || []).map(function (a, idx) {
      var tipos = a.tipos_relacion || [];
      var firstTipo = tipos[0] || 'coordina_o_comite';
      return {
        _idx: idx,
        source: a.origen_canonico,
        target: a.destino_canonico,
        origen: a.origen_canonico,
        destino: a.destino_canonico,
        filtro_ui: REL_TO_FILTER[firstTipo] || 'Coordinación',
        filtros_todos: tipos.map(function (t) { return REL_TO_FILTER[t] || 'Coordinación'; }),
        tipo_relacion: tipos.join(', '),
        descripcion: (a.mecanismos_ejemplo || []).join(' '),
        norma_url: '',
        norma_etiqueta: 'Hubs ' + ((a.hubs || []).join(', '))
      };
    });
    return {
      title: vr.titulo || 'Vista regional — Actores presentes en múltiples áreas',
      hubNumero: null,
      nodes: nodes,
      edges: edges,
      gaps: [],
      studies: []
    };
  }

  function getActiveScopeData() {
    if (!state.data) return { title: '', hubNumero: null, nodes: [], edges: [], gaps: [], studies: [] };
    if (state.scope === 'regional') return getRegionalGraph();
    var hub = (state.data.hubs || []).find(function (h) { return h.hub_numero === state.scope; });
    if (!hub) return getRegionalGraph();
    return {
      title: 'Hub ' + hub.hub_numero + ' — ' + hub.hub_nombre,
      hubNumero: hub.hub_numero,
      nodes: (hub.nodos || []).map(function (n) { return Object.assign({}, n); }),
      edges: (hub.aristas || []).map(function (a, idx) {
        return Object.assign({ _idx: idx, source: a.origen, target: a.destino, filtros_todos: [a.filtro_ui] }, a);
      }),
      gaps: hub.ley_vs_practica || [],
      studies: hub.fuentes_estudios || []
    };
  }

  function edgeMatchesFilter(edge) {
    if (state.activeFilter === 'Todos') return true;
    var all = edge.filtros_todos || [edge.filtro_ui];
    return all.indexOf(state.activeFilter) !== -1 || edge.filtro_ui === state.activeFilter;
  }

  function collectHubLaws(scopeData, selectedNode) {
    var seen = Object.create(null);
    var out = [];
    var pushLaw = function (fn) {
      if (!fn || !fn.url) return;
      if (seen[fn.url]) return;
      seen[fn.url] = true;
      out.push(fn);
    };
    if (selectedNode && Array.isArray(selectedNode.fuentes_normativas)) {
      selectedNode.fuentes_normativas.forEach(pushLaw);
    }
    if (scopeData && Array.isArray(scopeData.nodes)) {
      scopeData.nodes.forEach(function (n) {
        (n.fuentes_normativas || []).forEach(pushLaw);
      });
    }
    // In Vista regional, gather cross-hub core laws from normativa_hub bundle if present
    if (!out.length && root.AYSEN_NORMATIVA_RAG && root.AYSEN_NORMATIVA_RAG.lawsByIdNorma) {
      var core = ['1195666', '30667', '243771', '251693', '18995', '249177'];
      core.forEach(function (id) {
        var law = root.AYSEN_NORMATIVA_RAG.lawsByIdNorma[id];
        if (law && law.url_bcn) {
          pushLaw({
            titulo: (law.numero ? 'Ley ' + law.numero + ' — ' : '') + (law.nombre_corto || law.nombre_oficial),
            url: law.url_bcn,
            estado: law.estado || 'vigente'
          });
        }
      });
    }
    return out;
  }

  function collectStudies(scopeData) {
    if (scopeData.studies && scopeData.studies.length) return scopeData.studies;
    // Vista regional: sample verified transversal studies across Hubs
    var list = [];
    if (state.data && Array.isArray(state.data.hubs)) {
      state.data.hubs.forEach(function (h) {
        var first = (h.fuentes_estudios || [])[0];
        if (first) list.push(Object.assign({ _hub: h.hub_numero }, first));
      });
    }
    return list;
  }

  function collectGaps(scopeData) {
    if (scopeData.gaps && scopeData.gaps.length) return scopeData.gaps;
    // Vista regional: show 5 structural governance patterns if available
    if (root.AYSEN_NORMATIVA_RAG && Array.isArray(root.AYSEN_NORMATIVA_RAG.patronesGobernanza) && root.AYSEN_NORMATIVA_RAG.patronesGobernanza.length) {
      return root.AYSEN_NORMATIVA_RAG.patronesGobernanza.map(function (p) {
        return {
          titulo: p.titulo,
          ley: 'Marco institucional sectorial (Hubs ' + ((p.hubs_afectados || []).join(', ')) + ')',
          practica: p.descripcion
        };
      });
    }
    var list = [];
    if (state.data && Array.isArray(state.data.hubs)) {
      state.data.hubs.slice(0, 5).forEach(function (h) {
        var first = (h.ley_vs_practica || [])[0];
        if (first) list.push(first);
      });
    }
    return list;
  }

  function renderScopeBar() {
    var bar = document.getElementById('actores-scope-bar');
    if (!bar) return;
    bar.innerHTML = '';

    var regBtn = el('button', 'actores-scope-btn is-regional', 'Vista regional');
    regBtn.type = 'button';
    regBtn.setAttribute('aria-pressed', state.scope === 'regional' ? 'true' : 'false');
    regBtn.setAttribute('data-scope', 'regional');
    regBtn.addEventListener('click', function () {
      state.scope = 'regional';
      state.selectedEdgeIdx = null;
      state.selectedNodeId = null;
      renderAll();
    });
    bar.appendChild(regBtn);

    (state.data.hubs || []).forEach(function (h) {
      var label = HUB_SHORT_NAMES[h.hub_numero] || ('Hub ' + h.hub_numero);
      var btn = el('button', 'actores-scope-btn', label);
      btn.type = 'button';
      btn.setAttribute('aria-pressed', state.scope === h.hub_numero ? 'true' : 'false');
      btn.setAttribute('data-scope', h.hub_numero);
      btn.title = h.hub_nombre;
      btn.addEventListener('click', function () {
        state.scope = h.hub_numero;
        state.selectedEdgeIdx = null;
        state.selectedNodeId = null;
        renderAll();
      });
      bar.appendChild(btn);
    });
  }

  function renderFilterBar() {
    var chipsWrap = document.getElementById('actores-filter-chips');
    if (chipsWrap) {
      chipsWrap.innerHTML = '';
      EDGE_FILTERS.forEach(function (flt) {
        var b = el('button', 'actores-filter-chip', flt);
        b.type = 'button';
        b.setAttribute('aria-pressed', state.activeFilter === flt ? 'true' : 'false');
        b.addEventListener('click', function () {
          state.activeFilter = flt;
          renderFilterBar();
          applyGraphHighlights();
        });
        chipsWrap.appendChild(b);
      });
    }

    var toggleLabel = document.getElementById('toggle-decision-santiago-label');
    var toggleInput = document.getElementById('toggle-decision-santiago');
    if (toggleInput) {
      toggleInput.checked = !!state.santiagoOnly;
      if (toggleLabel) toggleLabel.classList.toggle('active', !!state.santiagoOnly);
      if (!toggleInput.dataset.bound) {
        toggleInput.dataset.bound = '1';
        toggleInput.addEventListener('change', function () {
          state.santiagoOnly = !!toggleInput.checked;
          if (toggleLabel) toggleLabel.classList.toggle('active', state.santiagoOnly);
          applyGraphHighlights();
        });
      }
    }
  }

  function wrapSvgText(text, maxChars) {
    var words = String(text || '').split(/\s+/).filter(Boolean);
    var lines = [];
    var current = '';
    for (var i = 0; i < words.length; i++) {
      var candidate = current ? (current + ' ' + words[i]) : words[i];
      if (candidate.length > maxChars && current) {
        lines.push(current);
        current = words[i];
        if (lines.length >= 2) break;
      } else {
        current = candidate;
      }
    }
    if (current && lines.length < 3) lines.push(current);
    if (lines.length === 3 && words.join(' ').length > maxChars * 2.5) {
      lines[2] = lines[2].replace(/[.,;:]?$/, '') + '…';
    }
    return lines;
  }

  function applyGraphHighlights() {
    if (!state.svg) return;
    var activeEdgeNodes = {};
    var hasEdgeFilter = state.activeFilter !== 'Todos';

    state.svg.selectAll('.actores-edge-group').each(function (d) {
      var match = edgeMatchesFilter(d);
      var isSelected = state.selectedEdgeIdx === d._idx;
      var opacity = match ? (isSelected ? 1 : 0.72) : 0.08;
      var strokeW = isSelected ? 3.2 : (match ? 1.8 : 1.1);
      if (match) {
        var sId = typeof d.source === 'object' ? d.source.id : d.source;
        var tId = typeof d.target === 'object' ? d.target.id : d.target;
        activeEdgeNodes[sId] = true;
        activeEdgeNodes[tId] = true;
      }
      root.d3.select(this).select('.actores-edge-path')
        .attr('stroke-opacity', opacity)
        .attr('stroke-width', strokeW)
        .attr('stroke', isSelected ? '#00357f' : (d.filtro_ui === 'Conflictos' ? '#b91c1c' : '#64748b'));
    });

    state.svg.selectAll('.actores-node-group').each(function (d) {
      var isExternal = d.sede_decision === 'santiago' || d.sede_decision === 'otra_region';
      var isSelected = state.selectedNodeId === d.id;
      var op = 1;
      if (state.santiagoOnly && !isExternal) op = 0.16;
      else if (hasEdgeFilter && !activeEdgeNodes[d.id]) op = 0.22;

      var g = root.d3.select(this);
      g.style('opacity', op);
      g.select('circle.node-ring')
        .attr('stroke', isSelected ? '#1c1b1b' : (isExternal && state.santiagoOnly ? '#9a3412' : '#ffffff'))
        .attr('stroke-width', isSelected ? 3.5 : (isExternal && state.santiagoOnly ? 3 : 2));
    });
  }

  function renderGraph(scopeData) {
    var wrap = document.getElementById('actores-d3-canvas');
    var titleEl = document.getElementById('actores-graph-title');
    var metaEl = document.getElementById('actores-graph-meta');
    if (titleEl) titleEl.textContent = scopeData.title;
    if (metaEl) metaEl.textContent = scopeData.nodes.length + ' actores · ' + scopeData.edges.length + ' relaciones';
    if (!wrap) return;

    if (state.simulation) {
      state.simulation.stop();
      state.simulation = null;
    }

    wrap.innerHTML = '';
    if (typeof root.d3 === 'undefined') {
      wrap.appendChild(el('p', 'p-6 text-sm text-muted', 'Cargando librería de visualización D3...'));
      return;
    }

    var d3 = root.d3;
    var width = wrap.clientWidth || 720;
    var height = wrap.clientHeight || 540;

    var svg = d3.select(wrap)
      .append('svg')
      .attr('width', '100%')
      .attr('height', '100%')
      .attr('viewBox', '0 0 ' + width + ' ' + height)
      .attr('role', 'img')
      .attr('aria-label', 'Mapa interactivo de actores: ' + scopeData.title);

    var defs = svg.append('defs');
    defs.append('marker')
      .attr('id', 'actores-arrow')
      .attr('viewBox', '0 -5 10 10')
      .attr('refX', 26)
      .attr('refY', 0)
      .attr('markerWidth', 6)
      .attr('markerHeight', 6)
      .attr('orient', 'auto')
      .append('path')
      .attr('d', 'M0,-5L10,0L0,5')
      .attr('fill', '#64748b');

    var container = svg.append('g').attr('class', 'actores-zoom-layer');

    var zoom = d3.zoom()
      .scaleExtent([0.45, 2.4])
      .on('zoom', function (ev) {
        container.attr('transform', ev.transform);
      });
    svg.call(zoom);
    state.zoomBehavior = zoom;
    state.svg = svg;

    // Filter out any edges whose endpoints don't exist in scopeData.nodes
    var nodeIds = Object.create(null);
    scopeData.nodes.forEach(function (n) { nodeIds[n.id] = true; });
    var validEdges = scopeData.edges.filter(function (e) {
      return nodeIds[e.origen] && nodeIds[e.destino];
    });

    var linkGroup = container.append('g').attr('class', 'actores-edges');
    var linkSel = linkGroup.selectAll('g.actores-edge-group')
      .data(validEdges)
      .enter()
      .append('g')
      .attr('class', 'actores-edge-group');

    linkSel.append('path')
      .attr('class', 'actores-edge-path')
      .attr('stroke', function (d) { return d.filtro_ui === 'Conflictos' ? '#b91c1c' : '#64748b'; })
      .attr('stroke-width', 1.8)
      .attr('stroke-opacity', 0.7)
      .attr('marker-end', 'url(#actores-arrow)');

    linkSel.append('path')
      .attr('class', 'actores-edge-hit')
      .on('click', function (ev, d) {
        ev.stopPropagation();
        state.selectedEdgeIdx = d._idx;
        state.selectedNodeId = null;
        applyGraphHighlights();
        renderDetailPanel(scopeData);
      });

    var nodeGroup = container.append('g').attr('class', 'actores-nodes');
    var nodeSel = nodeGroup.selectAll('g.actores-node-group')
      .data(scopeData.nodes, function (d) { return d.id; })
      .enter()
      .append('g')
      .attr('class', 'actores-node-group')
      .attr('tabindex', 0)
      .attr('role', 'button')
      .attr('aria-label', function (d) { return d.nombre_corto + ' — ' + d.categoria_ui; })
      .on('click', function (ev, d) {
        ev.stopPropagation();
        state.selectedNodeId = d.id;
        state.selectedEdgeIdx = null;
        applyGraphHighlights();
        renderDetailPanel(scopeData);
      })
      .on('keydown', function (ev, d) {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          state.selectedNodeId = d.id;
          state.selectedEdgeIdx = null;
          applyGraphHighlights();
          renderDetailPanel(scopeData);
        }
      });

    nodeSel.append('circle')
      .attr('class', 'node-ring')
      .attr('r', function (d) {
        return state.scope === 'regional' ? Math.max(14, Math.min(26, 12 + (d.centralidad_hubs || 1) * 1.4)) : 16;
      })
      .attr('fill', function (d) { return CATEGORY_COLORS[d.categoria_ui] || '#00357f'; })
      .attr('stroke', '#ffffff')
      .attr('stroke-width', 2);

    // Subtle external ring indicator for Santiago / Otra región
    nodeSel.filter(function (d) { return d.sede_decision === 'santiago' || d.sede_decision === 'otra_region'; })
      .append('circle')
      .attr('r', function (d) {
        return (state.scope === 'regional' ? Math.max(14, Math.min(26, 12 + (d.centralidad_hubs || 1) * 1.4)) : 16) + 4;
      })
      .attr('fill', 'none')
      .attr('stroke', '#9a3412')
      .attr('stroke-width', 1.4)
      .attr('stroke-dasharray', '3 2');

    // Text label strictly showing `nombre_corto` (never bare acronym)
    nodeSel.each(function (d) {
      var lines = wrapSvgText(d.nombre_corto, 20);
      var r = state.scope === 'regional' ? Math.max(14, Math.min(26, 12 + (d.centralidad_hubs || 1) * 1.4)) : 16;
      var textEl = d3.select(this).append('text')
        .attr('class', 'actores-node-label')
        .attr('y', r + 14);
      lines.forEach(function (line, i) {
        textEl.append('tspan')
          .attr('x', 0)
          .attr('dy', i === 0 ? 0 : 12.5)
          .text(line);
      });
    });

    var sim = d3.forceSimulation(scopeData.nodes)
      .force('link', d3.forceLink(validEdges).id(function (d) { return d.id; }).distance(state.scope === 'regional' ? 128 : 138).strength(0.55))
      .force('charge', d3.forceManyBody().strength(state.scope === 'regional' ? -520 : -620))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collide', d3.forceCollide(state.scope === 'regional' ? 54 : 60));

    nodeSel.call(
      d3.drag()
        .on('start', function (ev, d) {
          if (!ev.active) sim.alphaTarget(0.25).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on('drag', function (ev, d) {
          d.fx = ev.x;
          d.fy = ev.y;
        })
        .on('end', function (ev, d) {
          if (!ev.active) sim.alphaTarget(0);
          d.fx = null;
          d.fy = null;
        })
    );

    sim.on('tick', function () {
      linkSel.selectAll('path').attr('d', function (d) {
        var sx = d.source.x || 0, sy = d.source.y || 0;
        var tx = d.target.x || 0, ty = d.target.y || 0;
        var dx = tx - sx, dy = ty - sy;
        var dr = Math.sqrt(dx * dx + dy * dy) * 1.65;
        return 'M' + sx + ',' + sy + 'A' + dr + ',' + dr + ' 0 0,1 ' + tx + ',' + ty;
      });
      nodeSel.attr('transform', function (d) {
        var x = Math.max(48, Math.min(width - 48, d.x || width / 2));
        var y = Math.max(36, Math.min(height - 54, d.y || height / 2));
        d.x = x;
        d.y = y;
        return 'translate(' + x + ',' + y + ')';
      });
    });

    state.simulation = sim;

    // Bind zoom controls
    var btnIn = document.getElementById('actores-zoom-in');
    var btnOut = document.getElementById('actores-zoom-out');
    var btnReset = document.getElementById('actores-zoom-reset');
    if (btnIn) btnIn.onclick = function () { svg.transition().duration(180).call(zoom.scaleBy, 1.25); };
    if (btnOut) btnOut.onclick = function () { svg.transition().duration(180).call(zoom.scaleBy, 0.8); };
    if (btnReset) btnReset.onclick = function () { svg.transition().duration(200).call(zoom.transform, d3.zoomIdentity); };

    applyGraphHighlights();
  }

  function renderDetailPanel(scopeData) {
    var panel = document.getElementById('actores-detail-panel');
    if (!panel) return;

    panel.innerHTML = '';

    var selectedNode = null;
    var selectedEdge = null;
    if (state.selectedEdgeIdx !== null) {
      selectedEdge = scopeData.edges.find(function (e) { return e._idx === state.selectedEdgeIdx; }) || null;
    }
    if (!selectedEdge) {
      if (state.selectedNodeId) {
        selectedNode = scopeData.nodes.find(function (n) { return n.id === state.selectedNodeId; }) || null;
      }
      if (!selectedNode && scopeData.nodes.length) {
        selectedNode = scopeData.nodes[0];
        state.selectedNodeId = selectedNode.id;
      }
    }

    // Header del panel
    var head = el('div', 'actores-detail-head');
    var badges = el('div', 'actores-detail-badges');
    if (selectedEdge) {
      var origNode = scopeData.nodes.find(function (n) { return n.id === selectedEdge.origen; });
      var destNode = scopeData.nodes.find(function (n) { return n.id === selectedEdge.destino; });
      var relBadge = el('span', 'actores-cat-badge', selectedEdge.filtro_ui || 'Relación');
      relBadge.style.background = selectedEdge.filtro_ui === 'Conflictos' ? '#b91c1c' : '#00357f';
      badges.appendChild(relBadge);
      head.appendChild(badges);
      head.appendChild(el('h3', 'actores-detail-title', (origNode ? origNode.nombre_corto : selectedEdge.origen) + ' → ' + (destNode ? destNode.nombre_corto : selectedEdge.destino)));
      head.appendChild(el('p', 'actores-detail-sub', 'Relación: ' + String(selectedEdge.tipo_relacion || '').replace(/_/g, ' ')));
    } else if (selectedNode) {
      var catBadge = el('span', 'actores-cat-badge', selectedNode.categoria_ui || 'Actor');
      catBadge.style.background = CATEGORY_COLORS[selectedNode.categoria_ui] || '#00357f';
      badges.appendChild(catBadge);
      var isExternal = selectedNode.sede_decision === 'santiago' || selectedNode.sede_decision === 'otra_region';
      var sedeBadge = el('span', 'actores-sede-badge' + (isExternal ? ' is-external' : ''), SEDE_LABELS[selectedNode.sede_decision] || 'Sede de decisión: Aysén');
      badges.appendChild(sedeBadge);
      head.appendChild(badges);
      head.appendChild(el('h3', 'actores-detail-title', selectedNode.nombre_corto));
      head.appendChild(el('p', 'actores-detail-sub', selectedNode.nombre_completo));
    }
    panel.appendChild(head);

    // BLOQUE 1: Qué hace
    var b1 = el('section', 'actores-block');
    b1.id = 'actores-block-que-hace';
    b1.appendChild(el('h4', 'actores-block-title', 'Qué hace'));
    if (selectedEdge) {
      b1.appendChild(el('p', 'actores-block-text', selectedEdge.descripcion || 'Vínculo institucional documentado entre los actores seleccionados.'));
      if (selectedEdge.norma_url) {
        var normLink = el('a', 'actores-official-link', 'Ver norma asociada (' + (selectedEdge.norma_etiqueta || 'BCN') + ') ↗');
        normLink.href = safeUrl(selectedEdge.norma_url);
        normLink.target = '_blank';
        normLink.rel = 'noopener noreferrer';
        b1.appendChild(normLink);
      }
    } else if (selectedNode) {
      b1.appendChild(el('p', 'actores-block-text', selectedNode.que_hace || 'Institución vinculada a la gestión territorial de Aysén.'));
      if (selectedNode.instrumentos && selectedNode.instrumentos.length) {
        var ul = el('ul', 'actores-instruments-list');
        selectedNode.instrumentos.forEach(function (inst) {
          ul.appendChild(el('li', '', inst));
        });
        b1.appendChild(ul);
      }
      if (selectedNode.url_oficial) {
        var offLink = el('a', 'actores-official-link', 'Sitio oficial institucional ↗');
        offLink.href = safeUrl(selectedNode.url_oficial);
        offLink.target = '_blank';
        offLink.rel = 'noopener noreferrer';
        b1.appendChild(offLink);
      }
    }
    panel.appendChild(b1);

    // BLOQUE 2: Indicadores relacionados (chips que saltan a Indicadores)
    var b2 = el('section', 'actores-block');
    b2.id = 'actores-block-indicadores';
    b2.appendChild(el('h4', 'actores-block-title', 'Indicadores relacionados'));
    var indList = (selectedNode && selectedNode.indicadores_relacionados) ? selectedNode.indicadores_relacionados : [];
    if (indList.length) {
      var chipsWrap = el('div', 'actores-ind-chips');
      indList.forEach(function (ind) {
        var chip = el('button', 'actores-ind-chip');
        chip.type = 'button';
        chip.appendChild(el('span', 'actores-ind-chip-name', (ind.indicador || 'Indicador del Hub') + ' →'));
        if (ind.valor) chip.appendChild(el('span', 'actores-ind-chip-val', ind.valor));
        chip.title = ind.lectura || 'Ir a este indicador en la pestaña Indicadores';
        chip.addEventListener('click', function () {
          if (typeof root.focusIndicatorFromActores === 'function') {
            root.focusIndicatorFromActores(scopeData.hubNumero || 'IV', ind.indicador || '');
          }
        });
        chipsWrap.appendChild(chip);
      });
      b2.appendChild(chipsWrap);
    } else {
      var fallbackHub = scopeData.hubNumero || ((selectedNode && selectedNode.hubs_presentes && selectedNode.hubs_presentes[0]) || 'IV');
      var jumpBtn = el('button', 'actores-ind-chip');
      jumpBtn.type = 'button';
      jumpBtn.appendChild(el('span', 'actores-ind-chip-name', 'Explorar indicadores de ' + (HUB_SHORT_NAMES[fallbackHub] || 'Aysén') + ' →'));
      jumpBtn.appendChild(el('span', 'actores-ind-chip-val', 'Ver cifras y gráficos en la pestaña Indicadores'));
      jumpBtn.addEventListener('click', function () {
        if (typeof root.focusIndicatorFromActores === 'function') {
          root.focusIndicatorFromActores(fallbackHub, '');
        }
      });
      b2.appendChild(jumpBtn);
    }
    panel.appendChild(b2);

    // BLOQUE 3: Ley vs. práctica (2 columnas)
    var b3 = el('section', 'actores-block');
    b3.id = 'actores-block-brechas';
    b3.appendChild(el('h4', 'actores-block-title', 'Ley vs. práctica'));
    var gaps = collectGaps(scopeData);
    var gapList = el('div', 'actores-gap-list');
    gaps.forEach(function (g) {
      var card = el('div', 'actores-gap-card');
      card.appendChild(el('div', 'actores-gap-head', g.titulo));
      var cols = el('div', 'actores-gap-cols');
      var cLaw = el('div', 'actores-gap-col');
      cLaw.appendChild(el('span', 'actores-gap-col-label', 'Qué dice la ley'));
      cLaw.appendChild(document.createTextNode(g.ley || ''));
      var cPrac = el('div', 'actores-gap-col');
      cPrac.appendChild(el('span', 'actores-gap-col-label', 'Qué pasa en Aysén'));
      cPrac.appendChild(document.createTextNode(g.practica || ''));
      cols.appendChild(cLaw);
      cols.appendChild(cPrac);
      card.appendChild(cols);
      gapList.appendChild(card);
    });
    b3.appendChild(gapList);
    panel.appendChild(b3);

    // BLOQUE 4: Fuentes (SIEMPRE visible, nunca colapsada)
    var b4 = el('section', 'actores-block');
    b4.id = 'actores-block-fuentes';
    b4.appendChild(el('h4', 'actores-block-title', 'Fuentes'));

    var laws = collectHubLaws(scopeData, selectedNode);
    b4.appendChild(el('div', 'actores-sources-sub', 'Leyes y normas en BCN (' + laws.length + ')'));
    var lawUl = el('ul', 'actores-source-list');
    laws.forEach(function (fn) {
      var li = el('li', 'actores-source-item');
      var a = el('a', 'actores-source-link', fn.titulo + ' ↗');
      a.href = safeUrl(fn.url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      li.appendChild(a);
      if (fn.estado) {
        var st = el('span', 'actores-state-tag ' + fn.estado, String(fn.estado).replace(/_/g, ' '));
        li.appendChild(st);
      }
      lawUl.appendChild(li);
    });
    b4.appendChild(lawUl);

    var studies = collectStudies(scopeData);
    b4.appendChild(el('div', 'actores-sources-sub', 'Estudios académicos, ONG y organismos (' + studies.length + ')'));
    var stUl = el('ul', 'actores-source-list');
    studies.forEach(function (s) {
      var li = el('li', 'actores-source-item');
      var a = el('a', 'actores-source-link', s.titulo + ' ↗');
      a.href = safeUrl(s.url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      li.appendChild(a);
      var metaParts = [s.autor, s.anio, s.enfoque].filter(Boolean).join(' · ');
      li.appendChild(el('span', 'actores-source-meta', metaParts));
      stUl.appendChild(li);
    });
    b4.appendChild(stUl);
    panel.appendChild(b4);

    // Apply GlosarioTooltip on newly rendered panel text
    if (root.GlosarioTooltip && typeof root.GlosarioTooltip.decorateElement === 'function') {
      root.GlosarioTooltip.decorateElement(panel);
    }
  }

  function renderAll() {
    if (!state.data) return;
    renderScopeBar();
    renderFilterBar();
    var scopeData = getActiveScopeData();
    renderGraph(scopeData);
    renderDetailPanel(scopeData);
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

  function mount(targetScope) {
    if (targetScope) state.scope = targetScope;
    var panel = document.getElementById('actores-detail-panel');
    if (state.data) {
      renderAll();
      return Promise.resolve();
    }
    if (panel) panel.textContent = 'Cargando mapa de actores y marco normativo...';
    return loadData()
      .then(function () {
        state.mounted = true;
        renderAll();
      })
      .catch(function (err) {
        if (panel) panel.textContent = 'No se pudo cargar mapa_actores_ui.json: ' + err.message;
      });
  }

  root.ActoresMapa = {
    mount: mount,
    setScope: function (s) { state.scope = s; if (state.data) renderAll(); },
    getHubDataId: function (hubRoman) { return HUB_TO_DATA_ID[hubRoman] || 'all'; },
    isLoaded: function () { return !!state.data; }
  };
})(typeof window !== 'undefined' ? window : globalThis);
