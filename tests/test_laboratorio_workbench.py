#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
tests/test_laboratorio_workbench.py
=============================================================================
Suite de validacion para el Lienzo Fijo Analitico "Aysen Analytical Workbench"
en laboratorio.html:
1. Modo por defecto dashboardViewMode = 'grid' y layout 'bento-3' con escala 1:1.
2. Cuatro layouts acoplados seleccionables (bento-3, grid-2x2, split-1x2, focus-1x1).
3. Estantes explicitos de variables ("Fields Well" X / Y / Z / Escala) en el panel lateral.
4. Ejecucion en Node VM de getWidgetDataPayload con varZ, sortRanking y excludeOutlierCoyhaique.
5. Controles integrados por tarjeta (.workbench-card-toolbar) y supresion de auto-popup
   de #canvaFloatingToolbar en modo Workbench.
6. Cross-highlighting comunal sincronizado entre graficos, mapa (_updateMapHighlight) y tabla.
7. Barra inferior estilo PowerBI (#workspaceWindowTabs debajo de .studio-app-shell) con
   #subDashboardsStrip y boton secundario opcional #btnToggleCanvasCompat.
8. Cumplimiento estricto de cero emojis.
=============================================================================
"""

import os
import re
import subprocess
import unittest

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAB_HTML = os.path.join(ROOT_DIR, "laboratorio.html")

EMOJI_REGEX = re.compile(
    r"[\U00010000-\U0010ffff]|[\u2600-\u27ff]|[\u2300-\u23ff]|[\u2b50-\u2b55]|[\u200d\ufe0f]",
    flags=re.UNICODE,
)


class TestLaboratorioWorkbench(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        with open(LAB_HTML, "r", encoding="utf-8") as f:
            cls.html = f.read()

    def test_01_default_workbench_grid_and_native_scale(self):
        """laboratorio.html debe iniciar por defecto en modo grid (Workbench) y layout bento-3 con escala 1:1."""
        m_panel = re.search(r'<main[^>]*id="panelLienzo"[^>]*>', self.html)
        self.assertIsNotNone(m_panel, "Debe existir <main id='panelLienzo'>")
        panel_tag = m_panel.group(0)
        self.assertIn("mode-dashboard-grid", panel_tag)
        self.assertIn("layout-bento-3", panel_tag)
        self.assertIn('data-workbench-layout="bento-3"', panel_tag)

        self.assertRegex(self.html, r"dashboardViewMode:\s*'grid'")
        self.assertRegex(self.html, r"workbenchLayout:\s*'bento-3'")

        # Escala nativa 1:1 forzada en applyCanvasTransform y fitAndCenterCanvas en modo grid
        self.assertIn("if (AppState.dashboardViewMode === 'grid')", self.html)
        self.assertIn("AppState.transform = { x: 0, y: 0, scale: 1 };", self.html)
        self.assertIn("Escala 1:1", self.html)

    def test_02_four_coupled_layouts_css_dom_js(self):
        """Deben existir los 4 layouts acoplados en CSS, DOM y JS."""
        layouts = ["bento-3", "grid-2x2", "split-1x2", "focus-1x1"]
        self.assertIn('id="workbenchLayoutSelector"', self.html)
        for lay in layouts:
            self.assertIn(f'data-layout="{lay}"', self.html, f"Falta boton data-layout='{lay}'")
            self.assertIn(f".layout-{lay}", self.html, f"Falta regla CSS .layout-{lay}")
            self.assertIn(f"'{lay}'", self.html, f"Falta layout '{lay}' en VALID_WORKBENCH_LAYOUTS")

        self.assertIn("function setWorkbenchLayout(", self.html)
        self.assertIn("function syncWorkbenchGridClasses(", self.html)
        self.assertIn("function moveWidgetInWorkbench(", self.html)

    def test_03_fields_well_in_catalog_panel(self):
        """#panelCatalogo debe incluir los Estantes Explicitos X/Y/Z/Escala preservando tabs y arbol."""
        m_sidebar = re.search(r'<aside[^>]*id="panelCatalogo"[^>]*>(.*?)</aside>', self.html, re.DOTALL)
        self.assertIsNotNone(m_sidebar, "Debe existir #panelCatalogo")
        sidebar_html = m_sidebar.group(1)

        for req_id in [
            'id="workbenchFieldsWell"',
            'id="fieldWellX"',
            'id="fieldWellY"',
            'id="fieldWellZ"',
            'id="fieldWellScale"',
            'id="btnWellExcludeCoyhaique"',
            'id="inputBuscarVariable"',
            'id="variablesTreeContainer"',
        ]:
            self.assertIn(req_id, sidebar_html, f"Falta {req_id} dentro de #panelCatalogo")

        self.assertIn("function renderFieldsWell(", self.html)
        self.assertIn("function initFieldsWellEvents(", self.html)
        self.assertIn("function assignVarToWell(", self.html)

    def test_04_varz_runtime_in_get_widget_data_payload(self):
        """Verifica en Node VM que getWidgetDataPayload resuelve y ordena varZ de forma autocontenida."""
        node_script = r"""
        const fs = require('fs');
        const vm = require('vm');
        const assert = require('assert');

        const html = fs.readFileSync('laboratorio.html', 'utf8');
        function extractFn(name) {
            const re = new RegExp(`(?:async\\s+)?function\\s+${name}\\s*\\(`);
            const match = re.exec(html);
            assert(match, 'Falta funcion ' + name);
            let b = 0, st = false, end = match.index;
            for (let i = match.index; i < html.length; i++) {
                if (html[i] === '{') { b++; st = true; }
                else if (html[i] === '}') { b--; if (st && b === 0) { end = i + 1; break; } }
            }
            return html.slice(match.index, end);
        }

        const ctx = { window: {} };
        vm.runInNewContext(fs.readFileSync('data/aysen_hubs_data.js', 'utf8'), ctx);
        const d = ctx.window.AYSEN_HUBS_DATA;
        const COMUNAS_ORDER = [
            'Coyhaique', 'Lago Verde', 'Aysén', 'Cisnes', 'Guaitecas',
            'Chile Chico', 'Río Ibáñez', 'Cochrane', "O'Higgins", 'Tortel'
        ];
        const runCtx = {
            window: ctx.window,
            console: { log: () => {}, warn: () => {}, error: () => {} },
            COMUNAS_ORDER,
            TERRITORIAL_SLICES: { all: COMUNAS_ORDER },
            document: { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [] },
            fetch: async () => { throw new Error('offline'); },
            renderSidebarCatalog: () => {},
            getAutoexplanatoryVarInfo: (id, name, unit) => ({ title: name, unitLabel: unit }),
            resolveOfficialSource: () => ({ name: 'Oficial', collectionDate: '2026', url: 'https://datos.gob.cl' }),
            formatVarWithUnit: (n, u) => `${n} (${u})`,
            AppState: {
                hubsData: d,
                catalogItems: [],
                territorialFilter: 'all',
                excludeCoyhaique: false
            }
        };

        const runtimeCode = ['normStr', 'getHubTitleName', 'resolveCommunalVector', 'loadDataLakeAndCatalog', 'getWidgetDataPayload']
            .map(extractFn)
            .join('\n\n');
        vm.runInNewContext(runtimeCode, runCtx);

        (async () => {
            await runCtx.loadDataLakeAndCatalog();
            const comunalItems = runCtx.AppState.catalogItems.filter(it => it.dim === 'comuna' && !it.isAlias);
            assert(comunalItems.length >= 3, 'Se requieren al menos 3 variables comunales');
            const vX = comunalItems[0];
            const vY = comunalItems[1];
            const vZ = comunalItems[2];

            const p = runCtx.getWidgetDataPayload({
                varX: vX.id,
                varY: vY.id,
                varZ: vZ.id,
                chartType: 'scatter',
                sortRanking: 'desc',
                excludeOutlierCoyhaique: true
            });

            assert.strictEqual(p.mode, 'bivariate');
            assert.strictEqual(p.dim, 'comuna');
            assert.strictEqual(p.labels.length, 9, 'Debe excluir Coyhaique dejando 9 comunas');
            assert(Array.isArray(p.dataZ), 'Debe retornar dataZ');
            assert.strictEqual(p.dataZ.length, 9, 'dataZ debe alinearse con labels tras excluir Coyhaique y ordenar');

            // Verificar que dataZ coincide exactamente con la comuna en cada posicion ordenada
            const zMap = {};
            COMUNAS_ORDER.forEach((cName, idx) => { zMap[cName] = Number(vZ.data[idx]); });
            p.labels.forEach((lbl, idx) => {
                assert.strictEqual(Number(p.dataZ[idx]), zMap[lbl], `Desalineacion de varZ en ${lbl}`);
            });

            console.log('WORKBENCH_VARZ_RUNTIME_OK');
        })().catch(err => { console.error(err); process.exit(1); });
        """
        proc = subprocess.run(["node", "-e", node_script], cwd=ROOT_DIR, capture_output=True, text=True)
        self.assertEqual(proc.returncode, 0, f"Fallo runtime varZ:\n{proc.stderr}\n{proc.stdout}")
        self.assertIn("WORKBENCH_VARZ_RUNTIME_OK", proc.stdout)

    def test_05_integrated_card_toolbar_and_no_floating_auto_popup(self):
        """Cada tarjeta debe tener barra integrada .workbench-card-toolbar y #canvaFloatingToolbar no debe auto-abrirse en modo grid."""
        self.assertIn("function buildWorkbenchCardToolbarHtml(", self.html)
        self.assertIn("function bindWorkbenchCardToolbarEvents(", self.html)
        self.assertIn('class="workbench-card-toolbar"', self.html)
        self.assertIn("data-wb-type=", self.html)
        self.assertIn("data-wb-toggle=", self.html)
        self.assertIn("data-wb-move=", self.html)

        m_show = re.search(r"function showFloatingToolbarForCard\(widgetId,\s*opts\s*=\s*\{\}\)\s*\{(.*?)\n\s{6}\}", self.html, re.DOTALL)
        self.assertIsNotNone(m_show)
        show_body = m_show.group(1)
        self.assertIn("AppState.dashboardViewMode === 'grid' && !opts.forceShow", show_body)

    def test_06_synchronized_cross_highlighting_and_map_in_place(self):
        """En modo Workbench, toggleCrossHighlight sincroniza toda la mesa y actualiza mapas sin reconstruirlos."""
        m_ch = re.search(r"function toggleCrossHighlight\(entity,\s*sourceWidgetId,\s*opts\s*=\s*\{\}\)\s*\{(.*?)\n\s{6}\}", self.html, re.DOTALL)
        self.assertIsNotNone(m_ch)
        ch_body = m_ch.group(1)
        self.assertIn("isWorkbenchGrid", ch_body)
        self.assertIn("w.syncMode !== 'isolated'", ch_body)
        self.assertIn("w._updateMapHighlight", ch_body)
        self.assertIn("syncCrossHighlightChip()", ch_body)

        self.assertIn("is-dimmed", self.html)
        self.assertIn('id="workbenchCrossFilterChip"', self.html)
        self.assertIn('id="btnClearCrossHighlight"', self.html)

    def test_07_powerbi_bottom_tabs_bar_and_optional_2d_button(self):
        """#workspaceWindowTabs debe ubicarse despues de .studio-app-shell con #subDashboardsStrip y #btnToggleCanvasCompat."""
        idx_shell = self.html.find('class="studio-app-shell"')
        idx_tabs = self.html.find('id="workspaceWindowTabs"')
        idx_sub = self.html.find('id="subDashboardsStrip"')
        idx_compat = self.html.find('id="btnToggleCanvasCompat"')
        self.assertGreater(idx_shell, 0)
        self.assertGreater(idx_tabs, idx_shell, "#workspaceWindowTabs debe estar debajo de .studio-app-shell")
        self.assertGreater(idx_sub, idx_tabs)
        self.assertGreater(idx_compat, idx_tabs)

    def test_08_zero_emojis(self):
        """Cero emojis permitidos en laboratorio.html y en este archivo de prueba."""
        self.assertEqual(len(EMOJI_REGEX.findall(self.html)), 0, "Emojis detectados en laboratorio.html")
        with open(__file__, "r", encoding="utf-8") as f:
            self.assertEqual(len(EMOJI_REGEX.findall(f.read())), 0)


if __name__ == "__main__":
    unittest.main()
