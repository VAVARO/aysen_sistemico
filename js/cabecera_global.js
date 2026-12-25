/**
 * Cabecera global unificada de la plataforma Aysén Sistémico.
 *
 * Marca principal: "Aysén Sistémico"
 * Exactamente 4 entradas primarias:
 *   1. Indicadores         -> index.html
 *   2. Actores y Normativa -> actores.html
 *   3. Laboratorio         -> laboratorio.html
 *   4. Consultor           -> consultor.html
 *
 * Enlaces secundarios (Portada, Complejidad, Glosario, LinkedIn) viven en el
 * footer editorial y en la sección secundaria del cajón móvil.
 *
 * Además expone `window.AysenServiceMeta` para el bloque "Últimas actualizaciones"
 * y la copia con feedback "Copiado" de la referencia técnica.
 */
(function (root) {
  'use strict';

  var PRIMARY_NAV = [
    { href: 'index.html', label: 'Indicadores', aria: 'Ir a Indicadores' },
    { href: 'actores.html', label: 'Actores y Normativa', aria: 'Ir a Actores y Normativa' },
    { href: 'laboratorio.html', label: 'Laboratorio', aria: 'Ir al Laboratorio' },
    { href: 'consultor.html', label: 'Consultor', aria: 'Ir al Consultor' }
  ];

  var SECONDARY_LINKS = [
    { href: 'portal.html', label: 'Portada', external: false },
    { href: 'sistemas_complejos.html', label: 'Complejidad', external: false },
    { href: 'https://www.linkedin.com/in/alvarocontrerasbarrios/', label: 'LinkedIn', external: true }
  ];

  var MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

  var _updatesPromise = null;
  var _cachedUpdates = {
    dataDateIso: '2026-11-27',
    dataDateHuman: '27 nov 2026',
    healthScore: '100%',
    bcnDateIso: '2026-12-23',
    bcnDateHuman: '23 dic 2026',
    bcnLawsCount: 102
  };

  function nombreArchivo(href) {
    return String(href || '').split('#')[0].split('?')[0].split('/').pop();
  }

  function formatIsoDateEs(iso) {
    if (!iso) return '';
    var m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return String(iso);
    var year = m[1];
    var monthIdx = Math.max(0, Math.min(11, parseInt(m[2], 10) - 1));
    var day = parseInt(m[3], 10);
    return day + ' ' + MESES_CORTOS[monthIdx] + ' ' + year;
  }

  function generarHtmlCabecera() {
    var navHtml = PRIMARY_NAV.map(function (item) {
      return '<a href="' + item.href + '" class="brand-pill" aria-label="' + item.aria + '">' + item.label + '</a>';
    }).join('');

    return '<div class="brand-header-inner global-header-inner">' +
      '<div class="brand-left global-header-brand">' +
        '<span class="brand-dot" aria-hidden="true"></span>' +
        '<a href="index.html" class="brand-author-name" title="Aysén Sistémico — Ir a Indicadores">Aysén Sistémico</a>' +
      '</div>' +
      '<div class="brand-right global-header-nav">' +
        '<nav class="brand-nav-pills" aria-label="Navegación principal">' +
          navHtml +
        '</nav>' +
        '<button class="mobile-menu-btn" id="btnMobileMenu" aria-label="Abrir menú de navegación" aria-expanded="false" aria-controls="mobileNavDrawer" type="button">' +
          '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<line x1="3" y1="6" x2="21" y2="6"></line>' +
            '<line x1="3" y1="12" x2="21" y2="12"></line>' +
            '<line x1="3" y1="18" x2="21" y2="18"></line>' +
          '</svg>' +
        '</button>' +
      '</div>' +
    '</div>';
  }

  function generarHtmlDrawerMovil() {
    var primaryHtml = PRIMARY_NAV.map(function (item, idx) {
      var num = '0' + (idx + 1);
      return '<a href="' + item.href + '" class="mobile-nav-link" aria-label="' + item.aria + '">' +
        '<span class="mobile-nav-num">' + num + '</span>' +
        '<span class="mobile-nav-text">' + item.label + '</span>' +
        '<span class="mobile-nav-arrow" aria-hidden="true">→</span>' +
      '</a>';
    }).join('');

    var secondaryHtml = SECONDARY_LINKS.map(function (item) {
      var attrs = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
      var arrow = item.external ? '↗' : '→';
      return '<a href="' + item.href + '" class="mobile-nav-secondary-link"' + attrs + '>' +
        '<span>' + item.label + '</span>' +
        '<span aria-hidden="true">' + arrow + '</span>' +
      '</a>';
    }).join('');

    return '<div id="mobileNavDrawer" class="mobile-nav-drawer" aria-hidden="true" role="dialog" aria-modal="true" aria-label="Menú de navegación principal">' +
      '<div class="mobile-nav-backdrop" id="mobileNavBackdrop"></div>' +
      '<div class="mobile-nav-panel" id="mobileNavPanel">' +
        '<div class="mobile-nav-header">' +
          '<div class="mobile-nav-brand">' +
            '<span class="brand-dot" aria-hidden="true"></span>' +
            '<span class="mobile-nav-author">Aysén Sistémico</span>' +
          '</div>' +
          '<button class="mobile-nav-close" id="btnMobileClose" aria-label="Cerrar menú de navegación" type="button">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<line x1="18" y1="6" x2="6" y2="18"></line>' +
              '<line x1="6" y1="6" x2="18" y2="18"></line>' +
            '</svg>' +
          '</button>' +
        '</div>' +
        '<div class="mobile-nav-kicker">Navegación principal</div>' +
        '<nav class="mobile-nav-links" aria-label="Navegación móvil">' +
          primaryHtml +
        '</nav>' +
        '<div class="mobile-nav-secondary">' +
          '<div class="mobile-nav-kicker">Acerca del proyecto</div>' +
          '<div class="mobile-nav-secondary-list">' + secondaryHtml + '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function generarHtmlFooterInterno() {
    var linksHtml = SECONDARY_LINKS.map(function (item) {
      var attrs = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
      var arrow = item.external ? ' <span aria-hidden="true">↗</span>' : '';
      return '<a href="' + item.href + '" class="site-footer-link"' + attrs + '>' + item.label + arrow + '</a>';
    }).join('');

    return '<div class="site-secondary-footer-inner">' +
      '<div class="site-footer-brand">' +
        '<span class="brand-dot" aria-hidden="true"></span>' +
        '<span class="site-footer-name">Aysén Sistémico</span>' +
        '<span class="site-footer-sep" aria-hidden="true">·</span>' +
        '<span class="site-footer-author">Álvaro Contreras Barrios</span>' +
      '</div>' +
      '<nav class="site-footer-nav" aria-label="Navegación secundaria">' +
        linksHtml +
        '<button type="button" class="site-footer-link site-footer-glossary-btn" data-open-glosario="" aria-label="Abrir glosario de siglas">Glosario</button>' +
      '</nav>' +
    '</div>';
  }

  function openMobileNav() {
    if (typeof document === 'undefined') return;
    var drawer = document.getElementById('mobileNavDrawer');
    var btn = document.getElementById('btnMobileMenu');
    if (!drawer) return;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }

  function closeMobileNav() {
    if (typeof document === 'undefined') return;
    var drawer = document.getElementById('mobileNavDrawer');
    var btn = document.getElementById('btnMobileMenu');
    if (!drawer) return;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }

  function bindMobileNavEvents() {
    if (typeof document === 'undefined') return;
    var drawer = document.getElementById('mobileNavDrawer');
    var btnMenu = document.getElementById('btnMobileMenu');
    if (btnMenu && !btnMenu.dataset.mobileNavBound) {
      btnMenu.dataset.mobileNavBound = '1';
      btnMenu.addEventListener('click', openMobileNav);
    }
    if (!drawer || drawer.dataset.mobileNavBound) return;
    drawer.dataset.mobileNavBound = '1';

    var btnClose = document.getElementById('btnMobileClose');
    var backdrop = document.getElementById('mobileNavBackdrop');
    if (btnClose) btnClose.addEventListener('click', closeMobileNav);
    if (backdrop) backdrop.addEventListener('click', closeMobileNav);

    drawer.addEventListener('click', function (e) {
      if (e.target && e.target.closest('.mobile-nav-link, .mobile-nav-secondary-link')) {
        closeMobileNav();
      }
    });

    if (typeof root !== 'undefined' && root && !root.__mobileNavEscBound) {
      root.__mobileNavEscBound = true;
      root.addEventListener('keydown', function (e) {
        var activeDrawer = document.getElementById('mobileNavDrawer');
        if (e.key === 'Escape' && activeDrawer && activeDrawer.classList.contains('open')) {
          closeMobileNav();
        }
      });
    }
  }

  function syncPrimaryLinks(cabecera, activo) {
    if (!cabecera) return;
    var brandLink = cabecera.querySelector('.brand-author-name');
    if (brandLink) {
      brandLink.textContent = 'Aysén Sistémico';
      brandLink.setAttribute('href', 'index.html');
      brandLink.setAttribute('title', 'Aysén Sistémico — Ir a Indicadores');
    }

    var navPills = cabecera.querySelector('.brand-nav-pills');
    if (navPills) {
      var expected = PRIMARY_NAV.map(function (p) { return p.href + '|' + p.label; }).join(';');
      var existing = Array.prototype.map.call(navPills.querySelectorAll('a.brand-pill'), function (a) {
        return nombreArchivo(a.getAttribute('href')) + '|' + String(a.textContent || '').trim();
      }).join(';');

      if (existing !== expected) {
        navPills.innerHTML = PRIMARY_NAV.map(function (item) {
          return '<a href="' + item.href + '" class="brand-pill" aria-label="' + item.aria + '">' + item.label + '</a>';
        }).join('');
      }

      navPills.querySelectorAll('.brand-pill').forEach(function (enlace) {
        var esActivo = Boolean(activo) && nombreArchivo(enlace.getAttribute('href')) === activo;
        enlace.classList.toggle('active', esActivo);
        if (esActivo) enlace.setAttribute('aria-current', 'page');
        else enlace.removeAttribute('aria-current');
      });
    }

    var mobileDrawer = document.getElementById('mobileNavDrawer');
    if (mobileDrawer) {
      var mobileLinks = mobileDrawer.querySelector('.mobile-nav-links');
      if (mobileLinks) {
        var expectedMob = PRIMARY_NAV.map(function (p) { return p.href + '|' + p.label; }).join(';');
        var existingMob = Array.prototype.map.call(mobileLinks.querySelectorAll('a.mobile-nav-link'), function (a) {
          var txtEl = a.querySelector('.mobile-nav-text');
          return nombreArchivo(a.getAttribute('href')) + '|' + String(txtEl ? txtEl.textContent : a.textContent || '').trim();
        }).join(';');
        if (existingMob !== expectedMob) {
          mobileLinks.innerHTML = PRIMARY_NAV.map(function (item, idx) {
            return '<a href="' + item.href + '" class="mobile-nav-link" aria-label="' + item.aria + '">' +
              '<span class="mobile-nav-num">0' + (idx + 1) + '</span>' +
              '<span class="mobile-nav-text">' + item.label + '</span>' +
              '<span class="mobile-nav-arrow" aria-hidden="true">→</span>' +
            '</a>';
          }).join('');
        }
        mobileLinks.querySelectorAll('.mobile-nav-link').forEach(function (link) {
          var esActivo = Boolean(activo) && nombreArchivo(link.getAttribute('href')) === activo;
          link.classList.toggle('active', esActivo);
          if (esActivo) link.setAttribute('aria-current', 'page');
          else link.removeAttribute('aria-current');
        });
      }
      var panel = mobileDrawer.querySelector('.mobile-nav-panel');
      var authorSpan = mobileDrawer.querySelector('.mobile-nav-author');
      if (authorSpan) authorSpan.textContent = 'Aysén Sistémico';
      if (panel && !panel.querySelector('.mobile-nav-secondary')) {
        var secHtml = SECONDARY_LINKS.map(function (item) {
          var attrs = item.external ? ' target="_blank" rel="noopener noreferrer"' : '';
          var arrow = item.external ? '↗' : '→';
          return '<a href="' + item.href + '" class="mobile-nav-secondary-link"' + attrs + '><span>' + item.label + '</span><span aria-hidden="true">' + arrow + '</span></a>';
        }).join('');
        panel.insertAdjacentHTML('beforeend',
          '<div class="mobile-nav-secondary">' +
            '<div class="mobile-nav-kicker">Acerca del proyecto</div>' +
            '<div class="mobile-nav-secondary-list">' + secHtml + '</div>' +
          '</div>'
        );
      }
    }
  }

  function montarFooter() {
    if (typeof document === 'undefined' || !document.body) return null;
    var footer = document.querySelector('footer.site-secondary-footer');
    if (footer && !footer.innerHTML.trim()) {
      footer.innerHTML = generarHtmlFooterInterno();
    }
    return footer;
  }

  function montarCabecera(opciones) {
    if (typeof document === 'undefined') return null;
    var cfg = opciones || {};
    var cabecera = document.querySelector('header.brand-header, header.global-header');
    if (!cabecera) return null;

    var inner = cabecera.querySelector('.brand-header-inner, .global-header-inner');
    if (!inner) {
      cabecera.innerHTML = generarHtmlCabecera();
    } else {
      cabecera.querySelectorAll('.global-header-section, .brand-module-title, .brand-divider').forEach(function (el) {
        el.remove();
      });
      if (!document.getElementById('btnMobileMenu')) {
        var brandRight = inner.querySelector('.brand-right, .global-header-nav');
        if (!brandRight) {
          brandRight = document.createElement('div');
          brandRight.className = 'brand-right global-header-nav';
          inner.appendChild(brandRight);
        }
        brandRight.insertAdjacentHTML(
          'beforeend',
          '<button class="mobile-menu-btn" id="btnMobileMenu" aria-label="Abrir menú de navegación" aria-expanded="false" aria-controls="mobileNavDrawer" type="button">' +
            '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<line x1="3" y1="6" x2="21" y2="6"></line>' +
              '<line x1="3" y1="12" x2="21" y2="12"></line>' +
              '<line x1="3" y1="18" x2="21" y2="18"></line>' +
            '</svg>' +
          '</button>'
        );
      }
    }

    if (!document.getElementById('mobileNavDrawer') && document.body) {
      document.body.insertAdjacentHTML('beforeend', generarHtmlDrawerMovil());
    }

    syncPrimaryLinks(cabecera, cfg.activo || '');
    bindMobileNavEvents();
    montarFooter();
    iniciarGlosarioGlobal();
    return cabecera;
  }

  function iniciarGlosarioGlobal() {
    if (typeof document === 'undefined' || !document.head || typeof document.querySelector !== 'function' || typeof document.createElement !== 'function') {
      return;
    }
    try {
      if (!document.querySelector('link[href*="glosario_tooltip.css"]')) {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'css/glosario_tooltip.css';
        document.head.appendChild(link);
      }
      if (!root.GlosarioTooltip && !document.querySelector('script[src*="glosario_tooltip.js"]')) {
        var script = document.createElement('script');
        script.src = 'js/glosario_tooltip.js';
        script.defer = true;
        document.head.appendChild(script);
      }
      var panel = document.querySelector('#mobileNavDrawer .mobile-nav-panel');
      if (panel && !panel.querySelector('[data-open-glosario]')) {
        var wrap = document.createElement('div');
        wrap.className = 'mobile-nav-glossary-wrap';
        var gBtn = document.createElement('button');
        gBtn.type = 'button';
        gBtn.className = 'glosario-trigger-btn';
        gBtn.setAttribute('data-open-glosario', '');
        gBtn.textContent = 'Glosario de siglas';
        gBtn.style.width = '100%';
        gBtn.style.justifyContent = 'center';
        gBtn.addEventListener('click', function () {
          closeMobileNav();
          if (root.GlosarioTooltip && typeof root.GlosarioTooltip.openModal === 'function') {
            root.GlosarioTooltip.openModal('');
          }
        });
        wrap.appendChild(gBtn);
        panel.appendChild(wrap);
      }
    } catch (_) {}
  }

  function fetchUpdates() {
    if (_updatesPromise) return _updatesPromise;
    if (typeof fetch !== 'function') return Promise.resolve(_cachedUpdates);

    var pHealth = fetch('data/data_health_report.json', { cache: 'default' })
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .catch(function () { return null; });
    var pNorm = fetch('data/normativa/mapa_actores_ui.json', { cache: 'default' })
      .then(function (r) { return r && r.ok ? r.json() : null; })
      .catch(function () { return null; });

    _updatesPromise = Promise.all([pHealth, pNorm]).then(function (res) {
      var health = res[0];
      var norm = res[1];
      if (health && health.report_timestamp) {
        _cachedUpdates.dataDateIso = String(health.report_timestamp).slice(0, 10);
        _cachedUpdates.dataDateHuman = formatIsoDateEs(_cachedUpdates.dataDateIso);
      }
      if (health && health.summary && typeof health.summary.overall_health_score === 'number') {
        _cachedUpdates.healthScore = Math.round(health.summary.overall_health_score) + '%';
      }
      if (norm && norm.actualizado) {
        _cachedUpdates.bcnDateIso = String(norm.actualizado).slice(0, 10);
        _cachedUpdates.bcnDateHuman = formatIsoDateEs(_cachedUpdates.bcnDateIso);
      }
      if (norm && norm.vista_regional && Array.isArray(norm.vista_regional.indice_leyes) && norm.vista_regional.indice_leyes.length) {
        _cachedUpdates.bcnLawsCount = norm.vista_regional.indice_leyes.length;
      }
      return _cachedUpdates;
    });
    return _updatesPromise;
  }

  function renderUpdatesBar(el, info) {
    if (!el) return;
    var u = info || _cachedUpdates;
    el.innerHTML = '';
    var label = document.createElement('span');
    label.className = 'service-updates-label';
    label.textContent = 'Últimas actualizaciones:';

    var detail = document.createElement('span');
    detail.className = 'service-updates-detail';
    detail.textContent = 'datos ' + u.dataDateHuman + ' · leyes BCN ' + u.bcnDateHuman;

    el.appendChild(label);
    el.appendChild(detail);
  }

  function mountUpdatesBar(target) {
    if (typeof document === 'undefined') return Promise.resolve(_cachedUpdates);
    var el = typeof target === 'string' ? document.getElementById(target) : target;
    if (!el) return Promise.resolve(_cachedUpdates);
    renderUpdatesBar(el, _cachedUpdates);
    return fetchUpdates().then(function (info) {
      renderUpdatesBar(el, info);
      return info;
    });
  }

  function copyTextWithFeedback(btn, text, fallbackLabel) {
    var payload = String(text || '');
    var label = fallbackLabel || (btn ? (btn.dataset.origLabel || btn.textContent.trim()) : 'Copiar referencia técnica');
    if (btn && !btn.dataset.origLabel) btn.dataset.origLabel = label;

    var markCopied = function () {
      if (!btn) return;
      btn.textContent = 'Copiado';
      btn.classList.add('is-copied');
      btn.setAttribute('aria-live', 'polite');
      clearTimeout(btn._copyResetTimer);
      btn._copyResetTimer = setTimeout(function () {
        btn.textContent = btn.dataset.origLabel || label;
        btn.classList.remove('is-copied');
      }, 2200);
    };

    var fallbackCopy = function () {
      try {
        var ta = document.createElement('textarea');
        ta.value = payload;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        ta.style.pointerEvents = 'none';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        markCopied();
        return true;
      } catch (_) {
        return false;
      }
    };

    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(payload).then(function () {
        markCopied();
        return true;
      }).catch(function () {
        return fallbackCopy();
      });
    }
    return Promise.resolve(fallbackCopy());
  }

  var AysenServiceMeta = {
    getCached: function () { return Object.assign({}, _cachedUpdates); },
    fetchUpdates: fetchUpdates,
    mountUpdatesBar: mountUpdatesBar,
    copyTextWithFeedback: copyTextWithFeedback,
    formatIsoDateEs: formatIsoDateEs
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () {
        bindMobileNavEvents();
      });
    } else {
      bindMobileNavEvents();
    }
  }

  root.montarCabecera = montarCabecera;
  root.montarFooter = montarFooter;
  root.openMobileNav = openMobileNav;
  root.closeMobileNav = closeMobileNav;
  root.AysenServiceMeta = AysenServiceMeta;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      montarCabecera: montarCabecera,
      montarFooter: montarFooter,
      openMobileNav: openMobileNav,
      closeMobileNav: closeMobileNav,
      AysenServiceMeta: AysenServiceMeta
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
