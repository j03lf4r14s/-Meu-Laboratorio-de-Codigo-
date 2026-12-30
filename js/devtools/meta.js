/* Gerador de meta tags (SEO, Open Graph e Twitter Card) */
(function () {
    'use strict';

    const FIELDS = [
        { key: 'title', label: 'Título da página', limit: 60, placeholder: 'Meu Projeto — Ferramentas para devs', wide: true },
        { key: 'description', label: 'Descrição', limit: 160, placeholder: 'Resumo curto do conteúdo da página.', wide: true, multi: true },
        { key: 'url', label: 'URL canônica', placeholder: 'https://exemplo.com/pagina' },
        { key: 'image', label: 'Imagem (og:image)', placeholder: 'https://exemplo.com/capa.png' },
        { key: 'siteName', label: 'Nome do site', placeholder: 'Meu Site' },
        { key: 'lang', label: 'Idioma', placeholder: 'pt-BR', value: 'pt-BR' },
        { key: 'type', label: 'Tipo (og:type)', select: ['website', 'article', 'product', 'profile'] },
        { key: 'twitter', label: 'Card do Twitter/X', select: ['summary_large_image', 'summary'] }
    ];

    function attr(value) {
        return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function buildHead(v) {
        const lines = [];
        if (v.lang) lines.push(`<html lang="${attr(v.lang)}">`);
        lines.push('<meta charset="UTF-8">');
        lines.push('<meta name="viewport" content="width=device-width, initial-scale=1.0">');
        if (v.title) lines.push(`<title>${attr(v.title)}</title>`);
        if (v.description) lines.push(`<meta name="description" content="${attr(v.description)}">`);
        if (v.url) lines.push(`<link rel="canonical" href="${attr(v.url)}">`);
        lines.push('<meta name="robots" content="index, follow">');
        lines.push('');
        lines.push('<!-- Open Graph -->');
        if (v.title) lines.push(`<meta property="og:title" content="${attr(v.title)}">`);
        if (v.description) lines.push(`<meta property="og:description" content="${attr(v.description)}">`);
        if (v.url) lines.push(`<meta property="og:url" content="${attr(v.url)}">`);
        if (v.image) lines.push(`<meta property="og:image" content="${attr(v.image)}">`);
        if (v.siteName) lines.push(`<meta property="og:site_name" content="${attr(v.siteName)}">`);
        lines.push(`<meta property="og:type" content="${attr(v.type || 'website')}">`);
        lines.push('');
        lines.push('<!-- Twitter / X -->');
        lines.push(`<meta name="twitter:card" content="${attr(v.twitter || 'summary')}">`);
        if (v.title) lines.push(`<meta name="twitter:title" content="${attr(v.title)}">`);
        if (v.description) lines.push(`<meta name="twitter:description" content="${attr(v.description)}">`);
        if (v.image) lines.push(`<meta name="twitter:image" content="${attr(v.image)}">`);
        return lines.join('\n');
    }

    window.LabDevTools.register({
        id: 'meta',
        title: 'Meta tags e SEO',
        render(panel, { esc, el, copyText }) {
            const values = { type: 'website', twitter: 'summary_large_image', lang: 'pt-BR' };
            const fieldsHtml = FIELDS.map(f => {
                const id = 'dt-meta-' + f.key;
                let control;
                if (f.select) {
                    control = `<select id="${id}" data-key="${f.key}">${f.select.map(o => `<option value="${o}">${o}</option>`).join('')}</select>`;
                } else if (f.multi) {
                    control = `<textarea id="${id}" data-key="${f.key}" rows="3" placeholder="${esc(f.placeholder)}"></textarea>`;
                } else {
                    control = `<input type="text" id="${id}" data-key="${f.key}" placeholder="${esc(f.placeholder)}" value="${esc(f.value || '')}" spellcheck="false">`;
                }
                const counter = f.limit ? `<small class="dt-counter" data-count="${f.key}">0/${f.limit}</small>` : '';
                return `<label class="dt-field${f.wide ? ' dt-wide' : ''}" for="${id}"><span>${esc(f.label)} ${counter}</span>${control}</label>`;
            }).join('');

            panel.innerHTML = `
                <div class="dt-wrap">
                    <header class="dt-head">
                        <h3>🏷️ Gerador de Meta Tags e SEO</h3>
                        <p>Preencha os dados da página para gerar o bloco do &lt;head&gt; com SEO, Open Graph e Twitter Card, e veja uma prévia de como aparece no Google.</p>
                    </header>
                    <div class="dt-form-grid">${fieldsHtml}</div>
                    <div class="dt-card">
                        <h4>Prévia no resultado de busca</h4>
                        <div class="dt-serp">
                            <div class="dt-serp-url" data-role="serp-url"></div>
                            <div class="dt-serp-title" data-role="serp-title"></div>
                            <div class="dt-serp-desc" data-role="serp-desc"></div>
                        </div>
                    </div>
                    <div class="dt-card">
                        <div class="dt-card-head"><h4>HTML gerado</h4><button type="button" class="run-btn" data-role="copy">📋 Copiar HTML</button></div>
                        <pre class="dt-pre" data-role="output"></pre>
                    </div>
                </div>`;

            const output = panel.querySelector('[data-role="output"]');

            function read() {
                const v = {};
                panel.querySelectorAll('[data-key]').forEach(input => { v[input.dataset.key] = input.value.trim(); });
                return v;
            }

            function update() {
                const v = read();
                FIELDS.filter(f => f.limit).forEach(f => {
                    const n = (v[f.key] || '').length;
                    const counter = panel.querySelector(`[data-count="${f.key}"]`);
                    counter.textContent = `${n}/${f.limit}`;
                    counter.classList.toggle('dt-counter-warn', n > f.limit);
                });
                const url = v.url || 'https://exemplo.com';
                const title = (v.title || 'Título da página').slice(0, 60);
                const desc = (v.description || 'A descrição aparecerá aqui. Escreva um resumo claro do conteúdo.').slice(0, 160);
                panel.querySelector('[data-role="serp-url"]').textContent = url;
                panel.querySelector('[data-role="serp-title"]').textContent = title;
                panel.querySelector('[data-role="serp-desc"]').textContent = desc;
                output.textContent = buildHead(v);
            }

            panel.querySelectorAll('[data-key]').forEach(input => input.addEventListener('input', update));
            panel.querySelectorAll('select[data-key]').forEach(s => { s.value = values[s.dataset.key] || s.options[0].value; });
            panel.querySelector('#dt-meta-lang').value = 'pt-BR';
            panel.querySelector('[data-role="copy"]').addEventListener('click', e => copyText(output.textContent, e.currentTarget));
            panel.querySelector('#dt-meta-title').value = 'Meu Laboratório de Código';
            panel.querySelector('#dt-meta-description').value = 'Ferramentas para programadores: editores, geradores de CSS, testador de regex, QR Code e muito mais.';
            panel.querySelector('#dt-meta-siteName').value = 'Meu Laboratório';
            update();
        }
    });
})();
