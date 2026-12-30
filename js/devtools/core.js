/*
 * Núcleo das Ferramentas para Programadores.
 * Cada ferramenta se registra com LabDevTools.register({ id, title, render(panel, utils) }).
 * O painel só é criado na primeira vez que a ferramenta é aberta.
 */
(function () {
    'use strict';

    const tools = new Map();
    let root = null;

    function esc(value) {
        return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    /** Cria um elemento: el('button', { class: 'x', onclick: fn }, 'texto' | [nós]) */
    function el(tag, props = {}, children = []) {
        const node = document.createElement(tag);
        for (const [key, value] of Object.entries(props)) {
            if (value === undefined || value === null || value === false) continue;
            if (key === 'class') node.className = value;
            else if (key === 'text') node.textContent = value;
            else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
            else if (key === 'style' && typeof value === 'object') Object.assign(node.style, value);
            else node.setAttribute(key, value === true ? '' : value);
        }
        (Array.isArray(children) ? children : [children]).forEach(child => {
            if (child === null || child === undefined || child === false) return;
            node.append(child instanceof Node ? child : document.createTextNode(String(child)));
        });
        return node;
    }

    async function copyText(text, button) {
        let ok = false;
        try {
            await navigator.clipboard.writeText(text);
            ok = true;
        } catch (e) {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.setAttribute('readonly', '');
            ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
            document.body.appendChild(ta);
            ta.select();
            try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
            ta.remove();
        }
        if (button) {
            const original = button.dataset.label || button.textContent;
            button.dataset.label = original;
            button.textContent = ok ? '✓ Copiado' : '⚠ Selecione e copie';
            setTimeout(() => { button.textContent = original; }, 1400);
        }
        return ok;
    }

    function hexToRgb(hex) {
        const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(hex).trim());
        if (!m) return null;
        let h = m[1];
        if (h.length === 3) h = h.split('').map(c => c + c).join('');
        const n = parseInt(h, 16);
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }

    function rgbToHex({ r, g, b }) {
        return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    }

    function rgbToHsl({ r, g, b }) {
        r /= 255; g /= 255; b /= 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const l = (max + min) / 2;
        let h = 0, s = 0;
        if (max !== min) {
            const d = max - min;
            s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h *= 60;
        }
        return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
    }

    const utils = { esc, el, copyText, hexToRgb, rgbToHex, rgbToHsl };

    function ensureRoot() {
        if (!root) root = document.getElementById('devtools-root');
        return root;
    }

    window.LabDevTools = {
        utils,
        register(def) {
            if (!def || !def.id || typeof def.render !== 'function') throw new Error('Ferramenta inválida');
            tools.set(def.id, { ...def, panel: null });
        },
        has(id) {
            return tools.has(id);
        },
        open(id) {
            const tool = tools.get(id);
            const container = ensureRoot();
            if (!tool || !container) return;
            if (!tool.panel) {
                const panel = el('section', { class: 'dt-panel', 'data-dt': id, 'aria-label': tool.title });
                container.appendChild(panel);
                try {
                    tool.render(panel, utils);
                } catch (error) {
                    panel.appendChild(el('div', { class: 'dt-error', text: 'Erro ao carregar a ferramenta: ' + error.message }));
                }
                tool.panel = panel;
            }
            container.querySelectorAll('.dt-panel').forEach(p => p.classList.toggle('active', p === tool.panel));
        }
    };
})();
