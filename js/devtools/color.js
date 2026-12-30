/* Conversor de cores e verificador de contraste WCAG */
(function () {
    'use strict';

    function channel(v) {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    }

    /** Luminância relativa (WCAG 2.x) */
    function luminance({ r, g, b }) {
        return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }

    function contrastRatio(a, b) {
        const l1 = luminance(a), l2 = luminance(b);
        const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
        return (hi + 0.05) / (lo + 0.05);
    }

    window.LabDevTools.register({
        id: 'color',
        title: 'Cores e contraste',
        render(panel, { el, copyText, hexToRgb, rgbToHex, rgbToHsl }) {
            panel.innerHTML = `
                <div class="dt-wrap">
                    <header class="dt-head">
                        <h3>🎨 Conversor de Cores e Contraste WCAG</h3>
                        <p>Converta entre HEX, RGB e HSL e verifique se a combinação de texto e fundo atende às recomendações de acessibilidade.</p>
                    </header>
                    <div class="dt-grid-2">
                        ${['fg', 'bg'].map(side => `
                        <div class="dt-card dt-color-card">
                            <h4>${side === 'fg' ? 'Cor do texto' : 'Cor de fundo'}</h4>
                            <div class="dt-row">
                                <input type="color" data-role="${side}-picker" aria-label="Seletor de cor">
                                <input type="text" data-role="${side}-hex" class="dt-mono" spellcheck="false" aria-label="Código HEX">
                            </div>
                            <dl class="dt-kv" data-role="${side}-formats"></dl>
                        </div>`).join('')}
                    </div>
                    <div class="dt-card">
                        <div class="dt-stats" data-role="ratio"></div>
                        <div class="dt-wcag" data-role="wcag"></div>
                    </div>
                    <div class="dt-sample" data-role="sample">
                        <strong>Exemplo de texto</strong>
                        <p>Este é um parágrafo de exemplo para testar a legibilidade das cores escolhidas.</p>
                        <span>Texto grande: Título de destaque</span>
                    </div>
                    <div class="dt-card">
                        <div class="dt-card-head"><h4>CSS</h4><button type="button" class="secondary-btn" data-role="copy">📋 Copiar CSS</button></div>
                        <pre class="dt-pre" data-role="css"></pre>
                    </div>
                </div>`;

            const $ = sel => panel.querySelector(sel);
            const state = { fg: '#1f2937', bg: '#ffffff' };

            function setColor(side, hex) {
                const rgb = hexToRgb(hex);
                if (!rgb) return false;
                state[side] = rgbToHex(rgb);
                return true;
            }

            function formats(side) {
                const hex = state[side];
                const rgb = hexToRgb(hex);
                const hsl = rgbToHsl(rgb);
                const box = $(`[data-role="${side}-formats"]`);
                box.textContent = '';
                [['HEX', hex], ['RGB', `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`], ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`]].forEach(([k, v]) => {
                    box.append(el('dt', { text: k }), el('dd', { class: 'dt-mono' }, [v, ' ', el('button', { type: 'button', class: 'dt-mini', text: 'copiar', onclick: e => copyText(v, e.currentTarget) })]));
                });
            }

            function badge(ok, label) {
                return el('div', { class: 'dt-badge ' + (ok ? 'dt-badge-ok' : 'dt-badge-fail') }, `${ok ? '✓' : '✗'} ${label}`);
            }

            function update() {
                const fg = hexToRgb(state.fg), bg = hexToRgb(state.bg);
                formats('fg');
                formats('bg');
                const ratio = contrastRatio(fg, bg);
                $('[data-role="ratio"]').textContent = `Contraste: ${ratio.toFixed(2)} : 1`;
                const wcag = $('[data-role="wcag"]');
                wcag.textContent = '';
                wcag.append(
                    badge(ratio >= 4.5, 'Texto normal — AA (≥ 4,5)'),
                    badge(ratio >= 7, 'Texto normal — AAA (≥ 7)'),
                    badge(ratio >= 3, 'Texto grande — AA (≥ 3)'),
                    badge(ratio >= 4.5, 'Texto grande — AAA (≥ 4,5)')
                );
                const sample = $('[data-role="sample"]');
                sample.style.color = state.fg;
                sample.style.background = state.bg;
                $('[data-role="css"]').textContent = `color: ${state.fg};\nbackground-color: ${state.bg};`;
                $('[data-role="fg-picker"]').value = state.fg;
                $('[data-role="bg-picker"]').value = state.bg;
            }

            ['fg', 'bg'].forEach(side => {
                const picker = $(`[data-role="${side}-picker"]`);
                const hexInput = $(`[data-role="${side}-hex"]`);
                picker.value = state[side];
                hexInput.value = state[side];
                picker.addEventListener('input', () => { setColor(side, picker.value); hexInput.value = state[side]; update(); });
                hexInput.addEventListener('input', () => {
                    let v = hexInput.value.trim();
                    if (v && !v.startsWith('#')) v = '#' + v;
                    if (setColor(side, v)) {
                        hexInput.classList.remove('dt-invalid');
                        update();
                    } else {
                        hexInput.classList.add('dt-invalid');
                    }
                });
            });

            $('[data-role="copy"]').addEventListener('click', e => copyText($('[data-role="css"]').textContent, e.currentTarget));
            update();
        }
    });
})();
