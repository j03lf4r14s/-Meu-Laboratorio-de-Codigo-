/*
 * Funções puras (sem DOM) usadas pelo laboratório.
 * Funciona no navegador (global LabPure) e no Node (module.exports), para testes.
 */
(function (root) {
    'use strict';

    const MAX_CODE_LENGTH = 2000000;   // ~2 MB de texto por código salvo
    const SAVED_LANGS = ['html', 'python'];
    const BLOCK_TAGS = new Set([
        'address', 'article', 'aside', 'blockquote', 'body', 'br', 'dd', 'details', 'dialog', 'div', 'dl', 'dt',
        'fieldset', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'head', 'header', 'hr', 'html',
        'li', 'link', 'main', 'meta', 'nav', 'ol', 'option', 'optgroup', 'p', 'pre', 'script', 'section', 'select',
        'source', 'style', 'summary', 'table', 'tbody', 'td', 'template', 'tfoot', 'th', 'thead', 'title', 'tr',
        'track', 'ul', 'video', 'audio', 'iframe', 'canvas', 'textarea', 'button', 'label'
    ]);

    function makeId() {
        return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
    }

    /**
     * Minifica HTML sem alterar a renderização de forma perceptível.
     * Espaços entre tags inline (ex.: </b> <i>) são preservados como um espaço,
     * pois removê-los muda o texto exibido. Entre tags de bloco, são removidos.
     */
    function minifyHtmlCode(code) {
        const placeholders = [];
        let p = code.replace(/<(pre|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, match => {
            placeholders.push(match);
            return `__P_${placeholders.length - 1}__`;
        });
        p = p.replace(/<!--(?!\[if)[\s\S]*?-->/g, '');
        // Whitespace entre duas tags: remove se alguma for de bloco; senão mantém um espaço.
        p = p.replace(/(<\/?([a-zA-Z][\w-]*)\b[^>]*>)\s+(?=<\/?([a-zA-Z][\w-]*)\b)/g, (match, tagA, nameA, nameB) => {
            const blockA = BLOCK_TAGS.has(nameA.toLowerCase());
            const blockB = BLOCK_TAGS.has(nameB.toLowerCase());
            return tagA + (blockA || blockB ? '' : ' ');
        });
        p = p.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
        return p.replace(/__P_(\d+)__/g, (_, i) => placeholders[parseInt(i, 10)]);
    }

    /** Normaliza um item salvo vindo do localStorage ou de um arquivo importado. Retorna null se inválido. */
    function sanitizeSavedItem(raw, takenIds = []) {
        if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
        if (typeof raw.code !== 'string' || !raw.code.trim() || raw.code.length > MAX_CODE_LENGTH) return null;
        const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim().slice(0, 200) : 'Sem título';
        const lang = typeof raw.lang === 'string' && SAVED_LANGS.includes(raw.lang) ? raw.lang : 'text';
        const now = Date.now();
        const num = v => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : now);
        let id = typeof raw.id === 'string' && raw.id.length > 0 && raw.id.length <= 100 ? raw.id : null;
        if (!id || takenIds.includes(id)) id = makeId();
        return {
            id,
            title,
            lang,
            code: raw.code,
            createdAt: num(raw.createdAt),
            updatedAt: num(raw.updatedAt)
        };
    }

    /** Recebe qualquer valor (JSON já parseado) e devolve apenas itens válidos, com ids únicos. */
    function sanitizeSavedItems(data, takenIds = []) {
        if (!Array.isArray(data)) return [];
        const seen = [...takenIds];
        const out = [];
        for (const raw of data) {
            const item = sanitizeSavedItem(raw, seen);
            if (item) {
                seen.push(item.id);
                out.push(item);
            }
        }
        return out;
    }

    const api = { minifyHtmlCode, sanitizeSavedItem, sanitizeSavedItems, makeId, MAX_CODE_LENGTH };

    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.LabPure = api;
})(typeof window !== 'undefined' ? window : globalThis);
