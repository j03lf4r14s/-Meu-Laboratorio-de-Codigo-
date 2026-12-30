/* Laboratório CSS: flexbox, grid, sombra e gradiente com prévia ao vivo */
(function () {
    'use strict';

    const MODES = {
        flex: {
            label: 'Flexbox',
            controls: [
                { key: 'flex-direction', label: 'flex-direction', type: 'select', options: ['row', 'row-reverse', 'column', 'column-reverse'], value: 'row' },
                { key: 'justify-content', label: 'justify-content', type: 'select', options: ['flex-start', 'center', 'flex-end', 'space-between', 'space-around', 'space-evenly'], value: 'flex-start' },
                { key: 'align-items', label: 'align-items', type: 'select', options: ['stretch', 'flex-start', 'center', 'flex-end', 'baseline'], value: 'stretch' },
                { key: 'flex-wrap', label: 'flex-wrap', type: 'select', options: ['nowrap', 'wrap', 'wrap-reverse'], value: 'nowrap' },
                { key: 'gap', label: 'gap', type: 'range', min: 0, max: 48, value: 12, unit: 'px' }
            ],
            props: v => ({ display: 'flex', 'flex-direction': v['flex-direction'], 'justify-content': v['justify-content'], 'align-items': v['align-items'], 'flex-wrap': v['flex-wrap'], gap: v.gap + 'px' }),
            items: 4,
            selector: '.container'
        },
        grid: {
            label: 'Grid',
            controls: [
                { key: 'columns', label: 'colunas', type: 'range', min: 1, max: 6, value: 3, unit: '' },
                { key: 'gap', label: 'gap', type: 'range', min: 0, max: 48, value: 12, unit: 'px' },
                { key: 'justify-items', label: 'justify-items', type: 'select', options: ['stretch', 'start', 'center', 'end'], value: 'stretch' },
                { key: 'align-items', label: 'align-items', type: 'select', options: ['stretch', 'start', 'center', 'end'], value: 'stretch' }
            ],
            props: v => ({ display: 'grid', 'grid-template-columns': `repeat(${v.columns}, 1fr)`, gap: v.gap + 'px', 'justify-items': v['justify-items'], 'align-items': v['align-items'] }),
            items: 6,
            selector: '.container'
        },
        shadow: {
            label: 'Sombra',
            controls: [
                { key: 'x', label: 'offset X', type: 'range', min: -40, max: 40, value: 0, unit: 'px' },
                { key: 'y', label: 'offset Y', type: 'range', min: -40, max: 40, value: 10, unit: 'px' },
                { key: 'blur', label: 'desfoque', type: 'range', min: 0, max: 80, value: 24, unit: 'px' },
                { key: 'spread', label: 'espalhamento', type: 'range', min: -20, max: 40, value: -4, unit: 'px' },
                { key: 'opacity', label: 'opacidade', type: 'range', min: 0, max: 100, value: 35, unit: '%' },
                { key: 'color', label: 'cor', type: 'color', value: '#000000' }
            ],
            props: v => {
                const rgb = window.LabDevTools.utils.hexToRgb(v.color) || { r: 0, g: 0, b: 0 };
                const a = (v.opacity / 100).toFixed(2);
                return { 'box-shadow': `${v.x}px ${v.y}px ${v.blur}px ${v.spread}px rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})` };
            },
            items: 0,
            selector: '.card',
            previewClass: 'dt-preview-card'
        },
        gradient: {
            label: 'Gradiente',
            controls: [
                { key: 'type', label: 'tipo', type: 'select', options: ['linear', 'radial'], value: 'linear' },
                { key: 'angle', label: 'ângulo', type: 'range', min: 0, max: 360, value: 135, unit: 'deg' },
                { key: 'from', label: 'cor inicial', type: 'color', value: '#00d4ff' },
                { key: 'to', label: 'cor final', type: 'color', value: '#a855f7' }
            ],
            props: v => ({
                background: v.type === 'radial'
                    ? `radial-gradient(circle, ${v.from}, ${v.to})`
                    : `linear-gradient(${v.angle}deg, ${v.from}, ${v.to})`
            }),
            items: 0,
            selector: '.card',
            previewClass: 'dt-preview-card'
        }
    };

    function cssBlock(selector, props) {
        const lines = Object.entries(props).map(([k, v]) => `  ${k}: ${v};`);
        return `${selector} {\n${lines.join('\n')}\n}`;
    }

    window.LabDevTools.register({
        id: 'cssLab',
        title: 'Laboratório CSS',
        render(panel, { el, copyText }) {
            let current = 'flex';
            const values = {};
            Object.entries(MODES).forEach(([mode, def]) => {
                values[mode] = Object.fromEntries(def.controls.map(c => [c.key, c.value]));
            });

            panel.innerHTML = `
                <div class="dt-wrap">
                    <header class="dt-head">
                        <h3>🎛️ Laboratório CSS</h3>
                        <p>Ajuste flexbox, grid, sombras e gradientes e copie o CSS pronto.</p>
                    </header>
                    <div class="dt-tabs" role="tablist" data-role="tabs"></div>
                    <div class="dt-css-layout">
                        <div class="dt-card">
                            <div class="dt-controls" data-role="controls"></div>
                        </div>
                        <div class="dt-card dt-stage">
                            <div class="dt-preview" data-role="preview"></div>
                        </div>
                    </div>
                    <div class="dt-card">
                        <div class="dt-card-head"><h4>CSS gerado</h4><button type="button" class="run-btn" data-role="copy">📋 Copiar CSS</button></div>
                        <pre class="dt-pre" data-role="output"></pre>
                    </div>
                </div>`;

            const tabsEl = panel.querySelector('[data-role="tabs"]');
            const controlsEl = panel.querySelector('[data-role="controls"]');
            const previewEl = panel.querySelector('[data-role="preview"]');
            const outputEl = panel.querySelector('[data-role="output"]');

            Object.entries(MODES).forEach(([mode, def]) => {
                const b = el('button', { type: 'button', role: 'tab', class: 'dt-tab', text: def.label, 'data-mode': mode });
                b.addEventListener('click', () => { current = mode; render(); });
                tabsEl.appendChild(b);
            });

            function buildControls(mode) {
                controlsEl.textContent = '';
                MODES[mode].controls.forEach(c => {
                    const id = `dt-css-${mode}-${c.key}`;
                    let input;
                    if (c.type === 'select') {
                        input = el('select', { id }, c.options.map(o => el('option', { value: o, text: o })));
                    } else {
                        input = el('input', { id, type: c.type, min: c.min, max: c.max, step: 1 });
                    }
                    input.value = values[mode][c.key];
                    const readout = el('output', { class: 'dt-readout' }, values[mode][c.key] + (c.unit || ''));
                    input.addEventListener('input', () => {
                        values[mode][c.key] = c.type === 'range' ? Number(input.value) : input.value;
                        readout.textContent = values[mode][c.key] + (c.unit || '');
                        render();
                    });
                    controlsEl.appendChild(el('label', { class: 'dt-field', for: id }, [
                        el('span', {}, [c.label, ' ', readout]),
                        input
                    ]));
                });
            }

            function render() {
                panel.querySelectorAll('.dt-tab').forEach(t => {
                    const on = t.dataset.mode === current;
                    t.classList.toggle('active', on);
                    t.setAttribute('aria-selected', String(on));
                });
                if (controlsEl.dataset.mode !== current) {
                    buildControls(current);
                    controlsEl.dataset.mode = current;
                }
                const def = MODES[current];
                const props = def.props(values[current]);
                previewEl.className = 'dt-preview';
                previewEl.setAttribute('style', '');
                previewEl.textContent = '';
                if (def.previewClass) {
                    // Sombra e gradiente são aplicados a um cartão de exemplo, não à área da prévia.
                    const card = el('div', { class: 'dt-demo-label', text: 'Exemplo de cartão' });
                    Object.entries(props).forEach(([k, v]) => card.style.setProperty(k, v));
                    previewEl.appendChild(card);
                } else {
                    Object.entries(props).forEach(([k, v]) => previewEl.style.setProperty(k, v));
                    for (let i = 0; i < def.items; i++) previewEl.appendChild(el('div', { class: 'dt-demo-item', text: String(i + 1) }));
                }
                outputEl.textContent = cssBlock(def.selector, props);
            }

            panel.querySelector('[data-role="copy"]').addEventListener('click', e => copyText(outputEl.textContent, e.currentTarget));
            render();
        }
    });
})();
