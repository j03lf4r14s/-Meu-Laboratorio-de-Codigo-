/* Inspetor Unicode, entidades HTML e tabela ASCII */
(function () {
    'use strict';
    const MAX_CHARS = 500;
    const utf8 = new TextEncoder();

    function hex(n, width = 4) {
        return n.toString(16).toUpperCase().padStart(width, '0');
    }

    function visible(ch) {
        const code = ch.codePointAt(0);
        if (code <= 0x20 || code === 0x7F) return ['␠', code === 0x20 ? 'espaço' : 'controle'];
        return [ch, ''];
    }

    function encodeEntities(text) {
        let out = '';
        for (const ch of text) {
            const code = ch.codePointAt(0);
            if (code < 128 && !/[&<>"']/.test(ch)) out += ch;
            else out += `&#${code};`;
        }
        return out;
    }

    function decodeEntities(text) {
        // DOMParser não executa scripts nem carrega recursos.
        const doc = new DOMParser().parseFromString(text, 'text/html');
        return doc.documentElement.textContent;
    }

    window.LabDevTools.register({
        id: 'unicode',
        title: 'Unicode e entidades',
        render(panel, { esc, el, copyText }) {
            panel.innerHTML = `
                <div class="dt-wrap">
                    <header class="dt-head">
                        <h3>🔤 Unicode, UTF-8 e Entidades HTML</h3>
                        <p>Veja o código de cada caractere, seus bytes em UTF-8 e a entidade HTML equivalente. Útil para depurar encoding e textos com acentos ou emojis.</p>
                    </header>
                    <div class="dt-grid-2">
                        <label class="dt-field"><span>Texto para inspecionar (máx. ${MAX_CHARS} caracteres)</span>
                            <textarea data-role="input" rows="4" spellcheck="false">Olá, mundo! 👋 € — ção</textarea>
                        </label>
                        <div class="dt-card">
                            <div class="dt-card-head"><h4>Versão com entidades HTML</h4><button type="button" class="secondary-btn" data-role="copy-entities">📋 Copiar</button></div>
                            <pre class="dt-pre" data-role="entities"></pre>
                        </div>
                    </div>
                    <div class="dt-card">
                        <div class="dt-stats" data-role="stats"></div>
                        <div class="dt-table-wrap"><table class="dt-table"><thead><tr>
                            <th>Caractere</th><th>Code point</th><th>Decimal</th><th>UTF-8 (bytes)</th><th>Entidade HTML</th>
                        </tr></thead><tbody data-role="rows"></tbody></table></div>
                    </div>
                    <div class="dt-grid-2">
                        <div class="dt-card">
                            <h4>Decodificar entidades</h4>
                            <label class="dt-field"><span>Cole texto com entidades (ex.: &amp;amp; &amp;eacute; &amp;#128512;)</span>
                                <textarea data-role="decode-in" rows="3" spellcheck="false">Caf&eacute; &amp; ch&aacute; &#128512;</textarea>
                            </label>
                            <div class="dt-card-head"><pre class="dt-pre dt-grow" data-role="decode-out"></pre><button type="button" class="secondary-btn" data-role="copy-decoded">📋 Copiar</button></div>
                        </div>
                        <div class="dt-card">
                            <h4>Tabela ASCII (32–126)</h4>
                            <div class="dt-table-wrap dt-ascii"><table class="dt-table"><thead><tr><th>Char</th><th>Dec</th><th>Hex</th><th>Entidade</th></tr></thead><tbody data-role="ascii"></tbody></table></div>
                        </div>
                    </div>
                </div>`;

            const $ = sel => panel.querySelector(sel);
            const input = $('[data-role="input"]');
            const rowsEl = $('[data-role="rows"]');
            const statsEl = $('[data-role="stats"]');
            const entitiesEl = $('[data-role="entities"]');
            let lastEntities = '';

            function renderInspector() {
                const text = input.value.slice(0, MAX_CHARS * 2);
                const chars = [...text].slice(0, MAX_CHARS);
                rowsEl.textContent = '';
                let totalBytes = 0;
                chars.forEach(ch => {
                    const code = ch.codePointAt(0);
                    const bytes = utf8.encode(ch);
                    totalBytes += bytes.length;
                    const [shown, note] = visible(ch);
                    rowsEl.appendChild(el('tr', {}, [
                        el('td', { class: 'dt-char', title: note }, shown),
                        el('td', { class: 'dt-mono', text: 'U+' + hex(code) }),
                        el('td', { class: 'dt-mono', text: String(code) }),
                        el('td', { class: 'dt-mono', text: Array.from(bytes, b => hex(b, 2)).join(' ') }),
                        el('td', { class: 'dt-mono', text: code < 128 && !/[&<>"']/.test(ch) ? '—' : `&#${code};` })
                    ]));
                });
                if (!chars.length) rowsEl.appendChild(el('tr', {}, el('td', { colspan: 5, class: 'dt-muted', text: 'Digite algum texto acima.' })));
                statsEl.textContent = `${chars.length} caractere(s) · ${totalBytes} byte(s) em UTF-8 · ${[...text].length !== text.length ? 'contém caracteres fora do BMP (ex.: emoji)' : 'todos no BMP'}`;
                lastEntities = encodeEntities(chars.join(''));
                entitiesEl.textContent = lastEntities;
            }

            function renderDecoded() {
                $('[data-role="decode-out"]').textContent = decodeEntities($('[data-role="decode-in"]').value);
            }

            const asciiBody = $('[data-role="ascii"]');
            for (let c = 32; c <= 126; c++) {
                const ch = String.fromCharCode(c);
                asciiBody.appendChild(el('tr', {}, [
                    el('td', { class: 'dt-char', text: ch }),
                    el('td', { class: 'dt-mono', text: String(c) }),
                    el('td', { class: 'dt-mono', text: '0x' + hex(c, 2) }),
                    el('td', { class: 'dt-mono', text: `&#${c};` })
                ]));
            }

            input.addEventListener('input', renderInspector);
            $('[data-role="decode-in"]').addEventListener('input', renderDecoded);
            $('[data-role="copy-entities"]').addEventListener('click', e => copyText(lastEntities, e.currentTarget));
            $('[data-role="copy-decoded"]').addEventListener('click', e => copyText($('[data-role="decode-out"]').textContent, e.currentTarget));
            renderInspector();
            renderDecoded();
        }
    });
})();
