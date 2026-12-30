/* Testador de expressões regulares (JavaScript) */
(function () {
    'use strict';
    const PRESETS = [
        { label: 'E-mail', pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.-]+', text: 'Fale com ana.silva@exemplo.com.br ou dev+lab@teste.io' },
        { label: 'URL', pattern: 'https?:\\/\\/[^\\s/$.?#].[^\\s]*', text: 'Veja https://developer.mozilla.org e http://exemplo.com/a?b=1' },
        { label: 'CPF', pattern: '\\d{3}\\.?\\d{3}\\.?\\d{3}-?\\d{2}', text: 'CPF: 123.456.789-09 ou 12345678909' },
        { label: 'CEP', pattern: '\\d{5}-?\\d{3}', text: 'Entrega no CEP 01310-100 (São Paulo) e 20040020 (Rio)' },
        { label: 'IPv4', pattern: '\\b(?:(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b', text: 'Servidores: 192.168.0.1, 10.0.0.254 e 256.1.1.1' },
        { label: 'Data ISO', pattern: '(\\d{4})-(\\d{2})-(\\d{2})', text: 'Lançado em 2026-12-30 e atualizado em 2027-01-15' },
        { label: 'Telefone BR', pattern: '\\(?\\d{2}\\)?\\s?9?\\d{4}-?\\d{4}', text: 'Ligue (11) 99999-0000 ou 1133334444' },
        { label: 'Cor HEX', pattern: '#(?:[0-9a-fA-F]{3}){1,2}\\b', text: 'Cores: #00d4ff, #fff e #GGG' }
    ];
    const MAX_MATCHES = 500;

    window.LabDevTools.register({
        id: 'regex',
        title: 'Testador de Regex',
        render(panel, { esc, el, copyText }) {
            panel.innerHTML = `
                <div class="dt-wrap">
                    <header class="dt-head">
                        <h3>🔎 Testador de Expressões Regulares</h3>
                        <p>Teste padrões JavaScript em tempo real: veja correspondências, grupos de captura e a substituição. Tudo roda localmente.</p>
                    </header>
                    <div class="dt-presets" data-role="presets"></div>
                    <div class="dt-row">
                        <label class="dt-field dt-grow"><span>Expressão</span>
                            <div class="dt-input-group"><span>/</span><input type="text" data-role="pattern" spellcheck="false" autocomplete="off" placeholder="\\d+"></div>
                        </label>
                        <fieldset class="dt-flags"><legend>Flags</legend>
                            <label><input type="checkbox" value="i"> i</label>
                            <label><input type="checkbox" value="m"> m</label>
                            <label><input type="checkbox" value="s"> s</label>
                            <label><input type="checkbox" value="u"> u</label>
                            <small>g sempre ativo</small>
                        </fieldset>
                    </div>
                    <label class="dt-field"><span>Texto de teste</span>
                        <textarea data-role="text" rows="6" spellcheck="false"></textarea>
                    </label>
                    <label class="dt-field"><span>Substituição (opcional — use $1, $2, $&amp; ou $&lt;nome&gt;)</span>
                        <input type="text" data-role="replacement" spellcheck="false" placeholder="deixe vazio para só testar">
                    </label>
                    <div class="dt-status" data-role="status" role="status" aria-live="polite"></div>
                    <div class="dt-grid-2">
                        <div class="dt-card"><h4>Destaque</h4><div class="dt-highlight" data-role="highlight"></div></div>
                        <div class="dt-card"><h4>Correspondências</h4><div class="dt-table-wrap" data-role="matches"></div></div>
                    </div>
                    <div class="dt-card" data-role="replace-card" hidden>
                        <div class="dt-card-head"><h4>Resultado da substituição</h4><button type="button" class="secondary-btn" data-role="copy">📋 Copiar</button></div>
                        <pre class="dt-pre" data-role="replace-out"></pre>
                    </div>
                    <p class="dt-note">⚠️ Expressões com muitos quantificadores aninhados podem demorar (backtracking catastrófico). Se a página travar, simplifique o padrão.</p>
                </div>`;

            const $ = sel => panel.querySelector(sel);
            const patternInput = $('[data-role="pattern"]');
            const textInput = $('[data-role="text"]');
            const replInput = $('[data-role="replacement"]');
            const statusEl = $('[data-role="status"]');
            const highlightEl = $('[data-role="highlight"]');
            const matchesEl = $('[data-role="matches"]');
            const replCard = $('[data-role="replace-card"]');
            const replOut = $('[data-role="replace-out"]');
            const flagBoxes = [...panel.querySelectorAll('.dt-flags input')];

            const presetBox = $('[data-role="presets"]');
            PRESETS.forEach(p => {
                const b = el('button', { type: 'button', class: 'dt-chip', text: p.label });
                b.addEventListener('click', () => {
                    patternInput.value = p.pattern;
                    textInput.value = p.text;
                    run();
                });
                presetBox.appendChild(b);
            });

            function run() {
                const pattern = patternInput.value;
                const text = textInput.value;
                const flags = flagBoxes.filter(b => b.checked).map(b => b.value).join('');
                highlightEl.textContent = '';
                matchesEl.textContent = '';
                replCard.hidden = true;
                if (!pattern) {
                    statusEl.textContent = 'Digite uma expressão para começar.';
                    statusEl.className = 'dt-status';
                    return;
                }
                let re;
                try {
                    re = new RegExp(pattern, [...new Set(flags + 'g')].join(''));
                } catch (error) {
                    statusEl.textContent = '❌ Expressão inválida: ' + error.message;
                    statusEl.className = 'dt-status dt-status-error';
                    return;
                }
                const all = [...text.matchAll(re)];
                const matches = all.slice(0, MAX_MATCHES);
                statusEl.className = 'dt-status dt-status-ok';
                statusEl.textContent = `✅ ${all.length} correspondência(s)` + (all.length > MAX_MATCHES ? ` (mostrando as primeiras ${MAX_MATCHES})` : '');

                // Destaque com nós de texto (sem innerHTML para não interpretar o texto do usuário)
                let cursor = 0;
                matches.forEach(m => {
                    if (m.index > cursor) highlightEl.append(document.createTextNode(text.slice(cursor, m.index)));
                    highlightEl.append(el('mark', { text: m[0] }));
                    cursor = m.index + m[0].length;
                });
                if (cursor < text.length) highlightEl.append(document.createTextNode(text.slice(cursor)));
                if (!text) highlightEl.append(el('span', { class: 'dt-muted', text: '(texto vazio)' }));

                if (matches.length) {
                    const rows = matches.map((m, i) => el('tr', {}, [
                        el('td', { text: String(i + 1) }),
                        el('td', { text: String(m.index) }),
                        el('td', { class: 'dt-mono', text: m[0] === '' ? '(vazio)' : m[0] }),
                        el('td', { class: 'dt-mono', text: m.length > 1 ? m.slice(1).map((g, j) => `$${j + 1}=${g ?? 'undefined'}`).join('  ') : '—' })
                    ]));
                    matchesEl.append(el('table', { class: 'dt-table' }, [
                        el('thead', {}, el('tr', {}, ['#', 'Índice', 'Texto', 'Grupos'].map(h => el('th', { text: h })))),
                        el('tbody', {}, rows)
                    ]));
                } else {
                    matchesEl.append(el('p', { class: 'dt-muted', text: 'Nenhuma correspondência.' }));
                }

                if (replInput.value !== '') {
                    try {
                        replOut.textContent = text.replace(re, replInput.value);
                        replCard.hidden = false;
                    } catch (error) {
                        replOut.textContent = 'Erro na substituição: ' + error.message;
                        replCard.hidden = false;
                    }
                }
            }

            [patternInput, textInput, replInput].forEach(i => i.addEventListener('input', run));
            flagBoxes.forEach(b => b.addEventListener('change', run));
            $('[data-role="copy"]').addEventListener('click', e => copyText(replOut.textContent, e.currentTarget));

            patternInput.value = '\\b\\w+@\\w+\\.\\w+\\b';
            textInput.value = 'Contato: dev@laboratorio.com e suporte@exemplo.org';
            run();
        }
    });
})();
