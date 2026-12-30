/* ==== FIBRAS DE FUNDO ==== */
(function initFibers() {
    const canvas = document.getElementById('bg-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let particles = [], W = 0, H = 0;
    let mouse = { x: -9999, y: -9999 };
    function resize() {
        W = canvas.width = window.innerWidth;
        H = canvas.height = window.innerHeight;
        const count = Math.min(90, Math.max(30, Math.floor((W * H) / 22000)));
        particles = [];
        for (let i = 0; i < count; i++) {
            particles.push({
                x: Math.random() * W, y: Math.random() * H,
                vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35,
                r: Math.random() * 1.6 + 0.6,
                color: Math.random() < 0.35 ? '168, 85, 247' : '0, 212, 255'
            });
        }
    }
    function draw() {
        ctx.clearRect(0, 0, W, H);
        for (let i = 0; i < particles.length; i++) {
            const p1 = particles[i];
            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j];
                const dx = p1.x - p2.x, dy = p1.y - p2.y;
                const dist = Math.sqrt(dx * dx + dy * dy);
                if (dist < 150) {
                    const alpha = (1 - dist / 150) * 0.35;
                    ctx.strokeStyle = `rgba(0, 212, 255, ${alpha})`;
                    ctx.lineWidth = 0.7;
                    ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke();
                }
            }
            const mdx = p1.x - mouse.x, mdy = p1.y - mouse.y;
            const mdist = Math.sqrt(mdx * mdx + mdy * mdy);
            if (mdist < 180) {
                const alpha = (1 - mdist / 180) * 0.6;
                ctx.strokeStyle = `rgba(168, 85, 247, ${alpha})`;
                ctx.lineWidth = 0.9;
                ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
            }
        }
        for (const p of particles) {
            const gradient = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 4);
            gradient.addColorStop(0, `rgba(${p.color}, 0.9)`);
            gradient.addColorStop(0.4, `rgba(${p.color}, 0.4)`);
            gradient.addColorStop(1, `rgba(${p.color}, 0)`);
            ctx.fillStyle = gradient;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 4, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = `rgba(${p.color}, 1)`;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
            p.x += p.vx; p.y += p.vy;
            if (p.x < 0 || p.x > W) p.vx *= -1;
            if (p.y < 0 || p.y > H) p.vy *= -1;
        }
        requestAnimationFrame(draw);
    }
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
    window.addEventListener('mouseleave', () => { mouse.x = -9999; mouse.y = -9999; });
    resize(); draw();
})();

/* ==== APP ==== */
let editor, pyodide;
let currentLang = 'html';

const samples = {
    html: `<!DOCTYPE html>\n<html><head><style>\nbody{font-family:'Inter',sans-serif;display:flex;justify-content:center;align-items:center;height:100vh;margin:0;background:linear-gradient(135deg,#0a0e1a,#141a2e);color:#e4e7eb}\n.card{background:rgba(20,26,46,0.8);padding:2rem;border-radius:16px;border:1px solid rgba(0,212,255,0.3);box-shadow:0 0 40px rgba(0,212,255,0.2);text-align:center}\nh2{background:linear-gradient(135deg,#00d4ff,#a855f7);-webkit-background-clip:text;-webkit-text-fill-color:transparent;margin-top:0}\nbutton{background:linear-gradient(135deg,#00d4ff,#6366f1);color:#fff;border:none;padding:10px 24px;border-radius:8px;cursor:pointer;font-weight:600}\n</style></head><body><div class="card"><h2>Olá, Mundo!</h2><p>Preview em tempo real.</p><button onclick="alert('Funciona!')">Clique</button></div>



</body></html>`,
    python: `import sys\ndef greet(name):\n    return f"Olá, {name}!"\nprint(greet("Desenvolvedor"))\nprint(f"Python: {sys.version}")`
};
const savedContent = { html: samples.html, python: samples.python };

function uuid() { return crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10); }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function formatDate(ts) {
    const d = Date.now() - ts;
    if (d < 60000) return 'agora';
    if (d < 3600000) return Math.floor(d / 60000) + 'min atrás';
    if (d < 86400000) return Math.floor(d / 3600000) + 'h atrás';
    return new Date(ts).toLocaleDateString('pt-BR') + ' ' + new Date(ts).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

const STORAGE_KEY = 'lab_code_saved_v1';
let savedItems = (() => { try { return LabPure.sanitizeSavedItems(JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')); } catch (e) { return []; } })();
function persistSaved(items) {
    try {
        const json = JSON.stringify(items);
        if (json.length > 4 * 1024 * 1024 && !confirm('⚠️ Seus códigos ocupam ' + (json.length / 1024 / 1024).toFixed(1) + 'MB. Continuar?')) return false;
        localStorage.setItem(STORAGE_KEY, json); return true;
    } catch (e) { alert('Erro ao salvar: ' + e.message); return false; }
}
/** Grava `next` no armazenamento; só substitui o estado em memória se a gravação der certo. */
function commitSaved(next) {
    if (!persistSaved(next)) return false;
    savedItems = next;
    return true;
}
function updateSavedBadge() {
    const btn = document.querySelector('.lang-btn[data-lang="library"]');
    if (btn) btn.textContent = savedItems.length ? `💾 Salvos (${savedItems.length})` : '💾 Salvos';
}

let modalResolve = null;
function showModal(title, def = '', placeholder = '') {
    return new Promise(resolve => {
        modalResolve = resolve;
        document.getElementById('modal-title').textContent = title;
        const inp = document.getElementById('modal-input');
        inp.value = def; inp.placeholder = placeholder;
        document.getElementById('modal-overlay').style.display = 'flex';
        setTimeout(() => { inp.focus(); inp.select(); }, 50);
    });
}
document.getElementById('modal-cancel').onclick = () => { document.getElementById('modal-overlay').style.display = 'none'; if (modalResolve) modalResolve(null); modalResolve = null; };
document.getElementById('modal-confirm').onclick = () => { const v = document.getElementById('modal-input').value.trim(); document.getElementById('modal-overlay').style.display = 'none'; if (modalResolve) modalResolve(v); modalResolve = null; };
document.getElementById('modal-input').onkeydown = e => { if (e.key === 'Enter') document.getElementById('modal-confirm').click(); if (e.key === 'Escape') document.getElementById('modal-cancel').click(); };

async function saveCurrentCode(lang, code) {
    if (!code || !code.trim()) { alert('Nada para salvar.'); return; }
    const def = `Meu ${lang} - ${new Date().toLocaleDateString('pt-BR')}`;
    const title = await showModal('💾 Salvar código', def, 'Nome do código...');
    if (title === null) return;
    const next = [...savedItems, { id: uuid(), title: title || 'Sem título', lang, code, createdAt: Date.now(), updatedAt: Date.now() }];
    if (commitSaved(next)) { updateSavedBadge(); renderLibrary(document.getElementById('library-search').value); }
}
document.getElementById('save-btn').onclick = () => {
    if (currentLang === 'html' || currentLang === 'python') saveCurrentCode(currentLang, editor.getValue());
};
document.getElementById('delete-btn').onclick = () => {
    if (currentLang !== 'html' && currentLang !== 'python') return;
    if (!editor.getValue().trim()) { alert('O editor já está vazio.'); return; }
    if (!confirm('🗑️ Apagar todo o código do editor?')) return;
    editor.setValue(''); savedContent[currentLang] = '';
    if (currentLang === 'html') updateHtmlPreview();
};
document.getElementById('run-btn').onclick = async () => {
    if (currentLang === 'html') {
        updateHtmlPreview();
        const btn = document.getElementById('run-btn');
        const orig = btn.textContent;
        btn.textContent = '✓ Atualizado'; btn.disabled = true;
        setTimeout(() => { btn.textContent = orig; btn.disabled = false; }, 900);
        return;
    }
    if (currentLang !== 'python') return;
    const btn = document.getElementById('run-btn');
    const con = document.getElementById('console-output');
    btn.disabled = true; btn.textContent = 'Carregando...';
    con.textContent = '// Inicializando Python...';
    try {
        await ensurePyodide(con);
        con.textContent = '// Executando...\n\n';
        await pyodide.runPythonAsync(editor.getValue());
        if (con.textContent === '// Executando...\n\n') con.textContent += '// (Sem saída)';
    } catch (e) { con.textContent += '\nERRO:\n' + e; }
    finally { btn.disabled = false; btn.textContent = '▶ Executar'; }
};
async function ensurePyodide(con) {
    if (pyodide) return;
    pyodide = await loadPyodide({ stdout: t => { con.textContent += t + '\n'; }, stderr: t => { con.textContent += 'ERRO: ' + t + '\n'; } });
    con.textContent = '';
}

function applyEditorChange(newText) {
    const model = editor.getModel();
    const fullRange = model.getFullModelRange();
    editor.pushUndoStop();
    editor.executeEdits('format', [{ range: fullRange, text: newText, forceMoveMarkers: true }]);
    editor.pushUndoStop();
    savedContent[currentLang] = editor.getValue();
    if (currentLang === 'html') updateHtmlPreview();
}
function flashBtn(id, label) {
    const b = document.getElementById(id);
    const orig = b.dataset.orig || b.textContent;
    b.dataset.orig = orig; b.textContent = label; b.disabled = true;
    setTimeout(() => { b.textContent = orig; b.disabled = false; }, 900);
}
function formatHtmlCode(code) { return html_beautify(code, { indent_size: 2, indent_char: ' ', wrap_line_length: 0, preserve_newlines: true, max_preserve_newlines: 2, indent_inner_html: true, end_with_newline: true, extra_liners: [] }); }
function formatPythonCode(code) {
    const rawLines = code.split('\n').map(l => l.replace(/[ \t]+$/, ''));
    const out = []; let blanks = 0;
    for (const line of rawLines) {
        if (!line.trim()) { blanks++; if (blanks <= 2) out.push(''); continue; }
        blanks = 0;
        const leading = line.match(/^[ \t]*/)[0];
        const spaces = leading.replace(/\t/g, '    ').length;
        const levels = Math.round(spaces / 4);
        out.push('    '.repeat(levels) + line.trimStart());
    }
    while (out.length && !out[0].trim()) out.shift();
    while (out.length && !out[out.length - 1].trim()) out.pop();
    return out.join('\n') + '\n';
}
document.getElementById('format-btn').onclick = () => {
    try {
        const code = editor.getValue();
        if (!code.trim()) { alert('Nada para formatar.'); return; }
        let formatted;
        if (currentLang === 'html') formatted = formatHtmlCode(code);
        else if (currentLang === 'python') formatted = formatPythonCode(code);
        else return;
        if (formatted === code) { flashBtn('format-btn', '✓ Já formatado'); return; }
        applyEditorChange(formatted); flashBtn('format-btn', '✓ Formatado');
    } catch (e) { alert('Erro: ' + e.message); }
};
function minifyHtmlCode(code) { return LabPure.minifyHtmlCode(code); }
function minifyPythonCode(code) {
    const lines = code.split('\n'); const out = []; let inTriple = false, tripleChar = '';
    for (const line of lines) {
        const t = line.trim();
        const m = t.match(/"""|'''/g);
        if (m) { if (m.length === 1) { if (!inTriple) { inTriple = true; tripleChar = m[0]; } else if (m[0] === tripleChar) inTriple = false; } }
        if (!inTriple) { if (!t) continue; if (t.startsWith('#') && !t.includes('coding')) continue; }
        out.push(line.replace(/[ \t]+$/, ''));
    }
    return out.join('\n') + '\n';
}
document.getElementById('minify-btn').onclick = () => {
    try {
        const code = editor.getValue();
        if (!code.trim()) { alert('Nada para minificar.'); return; }
        let minified;
        if (currentLang === 'html') minified = minifyHtmlCode(code);
        else if (currentLang === 'python') minified = minifyPythonCode(code);
        else return;
        const b = code.length, a = minified.length;
        const pct = b > 0 ? Math.round((1 - a / b) * 100) : 0;
        if (a === b) { flashBtn('minify-btn', '✓ Já compacto'); return; }
        applyEditorChange(minified); flashBtn('minify-btn', '✓ -' + pct + '%');
    } catch (e) { alert('Erro: ' + e.message); }
};
document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (currentLang === 'html' || currentLang === 'python') document.getElementById('format-btn').click();
    }
});

const qrPresets = {
    url: 'https://exemplo.com',
    email: 'mailto:contato@exemplo.com?subject=Assunto&body=Olá!',
    phone: 'tel:+5511999999999',
    sms: 'sms:+5511999999999?body=Olá',
    wifi: 'WIFI:T:WPA;S:NomeDaRede;P:senha123;;',
    vcard: 'BEGIN:VCARD\nVERSION:3.0\nN:Silva;João\nFN:João Silva\nTEL:+5511999999999\nEMAIL:joao@exemplo.com\nEND:VCARD',
    geo: 'geo:-23.5505,-46.6333',
    image: 'https://picsum.photos/500/500',
    qrimg: 'https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=https://exemplo.com',
    base64: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
};

let qrImgDataUrl = null;

function generateQR() {
    const wrap = document.getElementById('qr-canvas-wrap');
    wrap.innerHTML = '';
    const content = document.getElementById('qr-content').value;
    const cc = document.getElementById('qr-char-count');
    if (cc) {
        const n = content.length;
        cc.textContent = n + ' caracteres';
        if (n > 2900) cc.style.color = '#ef4444';
        else if (n > 2000) cc.style.color = '#f59e0b';
        else cc.style.color = 'var(--text-muted)';
    }
    if (!content || !content.trim()) { wrap.innerHTML = '<div class="qr-placeholder">📝 Digite algum conteúdo</div>'; return; }
    if (typeof QRCode === 'undefined') { wrap.innerHTML = '<div class="qr-placeholder" style="color:#ef4444;">❌ Biblioteca não carregou</div>'; return; }
    const size = parseInt(document.getElementById('qr-size').value);
    const color = document.getElementById('qr-color').value;
    const bg = document.getElementById('qr-bg').value;
    const ecc = document.getElementById('qr-ecc').value;
    try {
        new QRCode(wrap, { text: content, width: size, height: size, colorDark: color, colorLight: bg, correctLevel: QRCode.CorrectLevel[ecc] });
    } catch (e) {
        wrap.innerHTML = '<div class="qr-placeholder" style="color:#ef4444;">❌ ' + escapeHtml(e.message) + '</div>';
    }
}
function downloadQR() {
    const c = document.querySelector('#qr-canvas-wrap canvas');
    const img = document.querySelector('#qr-canvas-wrap img');
    if (!c && (!img || !img.src)) { alert('Gere um QR primeiro.'); return; }
    if (c && c.toBlob) {
        c.toBlob(blob => {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url; a.download = 'qrcode-' + Date.now() + '.png'; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000); flashBtn('qr-download', '✓ Baixado');
        }, 'image/png');
    } else if (img && img.src) {
        const a = document.createElement('a'); a.href = img.src; a.download = 'qrcode-' + Date.now() + '.png'; a.click();
        flashBtn('qr-download', '✓ Baixado');
    }
}
async function copyQR() {
    let canvas = document.querySelector('#qr-canvas-wrap canvas');
    const imageEl = document.querySelector('#qr-canvas-wrap img');
    if (!canvas && imageEl && imageEl.src) {
        try {
            const image = new Image();
            image.src = imageEl.src;
            if (image.decode) await image.decode();
            else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
            canvas = document.createElement('canvas');
            canvas.width = image.naturalWidth || image.width;
            canvas.height = image.naturalHeight || image.height;
            canvas.getContext('2d').drawImage(image, 0, 0);
        } catch (e) {
            alert('Não foi possível preparar a imagem do QR para copiar. Use Baixar PNG.');
            return;
        }
    }
    if (!canvas) { alert('Gere um QR primeiro.'); return; }
    try {
        if (!navigator.clipboard || !navigator.clipboard.write || typeof ClipboardItem === 'undefined') throw new Error('Clipboard de imagem indisponível');
        const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Falha ao gerar PNG')), 'image/png'));
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        flashBtn('qr-copy', '✓ Copiado');
    } catch (e) { if (confirm('Não foi possível copiar a imagem. Baixar PNG?')) downloadQR(); }
}
let qrTimer;
function debounceQR() { clearTimeout(qrTimer); qrTimer = setTimeout(generateQR, 250); }
document.getElementById('qr-content').addEventListener('input', debounceQR);
document.getElementById('qr-size').addEventListener('input', e => { document.getElementById('qr-size-val').textContent = e.target.value + 'px'; debounceQR(); });
document.getElementById('qr-color').addEventListener('input', debounceQR);
document.getElementById('qr-bg').addEventListener('input', debounceQR);
document.getElementById('qr-ecc').addEventListener('change', generateQR);
document.querySelectorAll('.qr-preset').forEach(btn => {
    btn.addEventListener('click', () => {
        const k = btn.dataset.preset;
        if (qrPresets[k]) { document.getElementById('qr-content').value = qrPresets[k]; generateQR(); }
    });
});

document.getElementById('qr-img-input').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
        qrImgDataUrl = ev.target.result;
        document.getElementById('qr-img-preview').src = qrImgDataUrl;
        document.getElementById('qr-img-result').style.display = 'flex';
        const chars = qrImgDataUrl.length;
        const kb = (file.size / 1024).toFixed(1);
        const fits = chars < 2900;
        const info = document.getElementById('qr-img-info');
        info.innerHTML = '<strong style="color:' + (fits ? '#22c55e' : '#ef4444') + ';">' +
            (fits ? '✅ Cabe no QR' : '⚠️ Imagem muito grande') + '</strong> · ' + chars + ' chars · ' + kb + ' KB' +
            (!fits ? '<br><span style="font-size:10px;color:#888;">Dica: use o link da imagem em vez do Base64.</span>' : '');
    };
    reader.readAsDataURL(file);
});
document.getElementById('qr-img-use').onclick = () => {
    if (!qrImgDataUrl) return;
    if (qrImgDataUrl.length > 2900 && !confirm('⚠️ Este Base64 tem ' + qrImgDataUrl.length + ' caracteres — provavelmente NÃO caberá em um QR padrão. Continuar mesmo assim?')) return;
    document.getElementById('qr-content').value = qrImgDataUrl;
    generateQR();
};
document.getElementById('qr-img-copy').onclick = () => {
    if (!qrImgDataUrl) return;
    const done = () => { const b = document.getElementById('qr-img-copy'); const o = b.textContent; b.textContent = '✓ Copiado'; setTimeout(() => b.textContent = o, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(qrImgDataUrl).then(done).catch(() => {
            const ta = document.createElement('textarea'); ta.value = qrImgDataUrl; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); done(); } catch (e) { alert('Não foi possível copiar.'); }
            document.body.removeChild(ta);
        });
    } else {
        const ta = document.createElement('textarea'); ta.value = qrImgDataUrl; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { alert('Não foi possível copiar.'); }
        document.body.removeChild(ta);
    }
};

document.getElementById('qr-download').onclick = downloadQR;
document.getElementById('qr-copy').onclick = copyQR;
document.getElementById('qr-clear').onclick = () => {
    if (!document.getElementById('qr-content').value.trim()) return;
    if (!confirm('🗑️ Limpar?')) return;
    document.getElementById('qr-content').value = ''; generateQR();
};

window.copyQrBase64 = function() {
    const ta = document.getElementById('qr-base64-output');
    if (!ta.value) return;
    ta.select();
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(ta.value);
        } else {
            document.execCommand('copy');
        }
    } catch (err) { try { document.execCommand('copy'); } catch (e2) {} }
    const btn = document.querySelector('#qr-base64-section button');
    if (btn) { const o = btn.textContent; btn.textContent = '✓ Copiado'; setTimeout(() => btn.textContent = o, 1500); }
};

document.getElementById('qr-to-base64').onclick = () => {
    const c = document.querySelector('#qr-canvas-wrap canvas');
    const img = document.querySelector('#qr-canvas-wrap img');
    if (!c && (!img || !img.src)) { alert('Gere um QR primeiro.'); return; }
    let dataUrl = c ? c.toDataURL('image/png') : img.src;
    const section = document.getElementById('qr-base64-section');
    const ta = document.getElementById('qr-base64-output');
    ta.value = dataUrl;
    const kb = (dataUrl.length / 1024).toFixed(1);
    document.getElementById('qr-base64-size').textContent = dataUrl.length + ' caracteres · ~' + kb + ' KB · Pronto para <img src="...">';
    section.style.display = 'flex';
    copyQrBase64();
    flashBtn('qr-to-base64', '✓ Copiado!');
};

/* ==== BASE64 → IMAGEM ==== */
document.getElementById('b64-to-img-btn').onclick = () => {
    const input = document.getElementById('b64-to-img-input').value.trim();
    if (!input) { alert('Cole um Base64 primeiro.'); return; }

    const result = document.getElementById('b64-to-img-result');
    const meta = document.getElementById('b64-to-img-meta');
    const preview = document.getElementById('b64-to-img-preview');

    let raw = input.replace(/\s+/g, '');
    let mime = null;
    let base64 = raw;

    const m = raw.match(/^data:([^;,]+)(;base64)?,([\s\S]+)$/);
    if (m) { mime = m[1]; base64 = m[3]; }

    try {
        const binary = atob(base64);
        const b0 = binary.charCodeAt(0), b1 = binary.charCodeAt(1), b2 = binary.charCodeAt(2), b3 = binary.charCodeAt(3);
        if (!mime || mime === 'application/octet-stream') {
            if (b0 === 0xFF && b1 === 0xD8 && b2 === 0xFF) mime = 'image/jpeg';
            else if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4E && b3 === 0x47) mime = 'image/png';
            else if (b0 === 0x47 && b1 === 0x49 && b2 === 0x46 && b3 === 0x38) mime = 'image/gif';
            else if (b0 === 0x52 && b1 === 0x49 && b2 === 0x46 && b3 === 0x46) mime = 'image/webp';
            else if (b0 === 0x42 && b1 === 0x4D) mime = 'image/bmp';
            else mime = 'image/png';
        }

        const dataUrl = 'data:' + mime + ';base64,' + base64;
        preview.src = dataUrl;

        preview.onerror = () => {
            meta.innerHTML = '<strong style="color:#ef4444;">❌ Não foi possível renderizar como imagem</strong>';
            preview.src = '';
        };
        preview.onload = () => {
            const kb = (base64.length * 0.75 / 1024).toFixed(1);
            meta.innerHTML = '<strong style="color:#00d4ff;">' + mime + '</strong> · ~' + kb + ' KB · ' + base64.length + ' chars';
        };

        result.style.display = 'flex';
    } catch (e) {
        result.style.display = 'flex';
        meta.innerHTML = '<strong style="color:#ef4444;">❌ Base64 inválido</strong>';
        preview.src = '';
    }
};

document.getElementById('b64-to-img-clear').onclick = () => {
    document.getElementById('b64-to-img-input').value = '';
    document.getElementById('b64-to-img-result').style.display = 'none';
    document.getElementById('b64-to-img-preview').src = '';
};

document.getElementById('b64-to-img-download').onclick = () => {
    const src = document.getElementById('b64-to-img-preview').src;
    if (!src) return;
    const ext = (src.match(/data:image\/(\w+)/) || [, 'png'])[1].replace('jpeg', 'jpg');
    const a = document.createElement('a');
    a.href = src;
    a.download = 'imagem-' + Date.now() + '.' + ext;
    a.click();
};

document.getElementById('b64-to-img-usarqr').onclick = () => {
    const src = document.getElementById('b64-to-img-preview').src;
    if (!src) return;
    if (src.length > 2900 && !confirm('⚠️ ' + src.length + ' chars — pode não caber em QR padrão. Continuar?')) return;
    document.getElementById('qr-content').value = src;
    generateQR();
    document.getElementById('qr-content').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

/* ==== IMAGEM → BASE64 ==== */
let imgToB64DataUrl = null;
document.getElementById('img-to-b64-input').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { alert('Por favor, selecione um arquivo de imagem.'); return; }
    const reader = new FileReader();
    reader.onload = ev => {
        imgToB64DataUrl = ev.target.result;
        document.getElementById('img-to-b64-preview').src = imgToB64DataUrl;
        document.getElementById('img-to-b64-output').value = imgToB64DataUrl;
        document.getElementById('img-to-b64-result').style.display = 'flex';
        const kb = (file.size / 1024).toFixed(1);
        const b64kb = (imgToB64DataUrl.length / 1024).toFixed(1);
        document.getElementById('img-to-b64-meta').innerHTML =
            '<strong style="color:#00d4ff;">' + escapeHtml(file.type) + '</strong> · ' +
            kb + ' KB original · ~' + b64kb + ' KB em Base64';
        const chars = imgToB64DataUrl.length;
        const charsEl = document.getElementById('img-to-b64-chars');
        charsEl.textContent = chars + ' caracteres';
        if (chars > 2900) charsEl.style.color = '#ef4444';
        else if (chars > 2000) charsEl.style.color = '#f59e0b';
        else charsEl.style.color = 'var(--text-muted)';
    };
    reader.readAsDataURL(file);
});

document.getElementById('img-to-b64-copy').onclick = () => {
    if (!imgToB64DataUrl) return;
    const done = () => { const b = document.getElementById('img-to-b64-copy'); const o = b.textContent; b.textContent = '✓ Copiado'; setTimeout(() => b.textContent = o, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(imgToB64DataUrl).then(done).catch(fallback);
    } else { fallback(); }
    function fallback() {
        const ta = document.createElement('textarea'); ta.value = imgToB64DataUrl; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { alert('Não foi possível copiar.'); }
        document.body.removeChild(ta);
    }
};

document.getElementById('img-to-b64-copy-tag').onclick = () => {
    if (!imgToB64DataUrl) return;
    const tag = '<img src="' + imgToB64DataUrl + '" alt="imagem">';
    const done = () => { const b = document.getElementById('img-to-b64-copy-tag'); const o = b.textContent; b.textContent = '✓ Copiado'; setTimeout(() => b.textContent = o, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(tag).then(done).catch(fallback);
    } else { fallback(); }
    function fallback() {
        const ta = document.createElement('textarea'); ta.value = tag; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { alert('Não foi possível copiar.'); }
        document.body.removeChild(ta);
    }
};

document.getElementById('img-to-b64-usarqr').onclick = () => {
    if (!imgToB64DataUrl) return;
    if (imgToB64DataUrl.length > 2900 && !confirm('⚠️ ' + imgToB64DataUrl.length + ' chars — pode não caber em QR padrão. Continuar?')) return;
    document.getElementById('qr-content').value = imgToB64DataUrl;
    generateQR();
    document.getElementById('qr-content').scrollIntoView({ behavior: 'smooth', block: 'center' });
};

document.getElementById('img-to-b64-clear').onclick = () => {
    document.getElementById('img-to-b64-input').value = '';
    document.getElementById('img-to-b64-result').style.display = 'none';
    document.getElementById('img-to-b64-preview').src = '';
    document.getElementById('img-to-b64-output').value = '';
    imgToB64DataUrl = null;
};

/* ==== REDES: IP BLOCK ANALYZER ==== */
function ipToInt(ip) {
    return ip.split('.').reduce((int, octet) => (int << 8) + parseInt(octet, 10), 0) >>> 0;
}

function intToIp(int) {
    return [(int >>> 24) & 255, (int >>> 16) & 255, (int >>> 8) & 255, int & 255].join('.');
}

function intToBinary(int) {
    return int.toString(2).padStart(32, '0').match(/.{1,8}/g).join('.');
}

function cidrToMask(cidr) {
    return cidr === 0 ? 0 : (~0 << (32 - cidr)) >>> 0;
}

function getIpClass(ipInt) {
    if (ipInt >= 0 && ipInt <= 0x7FFFFFFF) return { class: 'A', defaultCidr: 8 };
    if (ipInt >= 0x80000000 && ipInt <= 0xBFFFFFFF) return { class: 'B', defaultCidr: 16 };
    if (ipInt >= 0xC0000000 && ipInt <= 0xDFFFFFFF) return { class: 'C', defaultCidr: 24 };
    if (ipInt >= 0xE0000000 && ipInt <= 0xEFFFFFFF) return { class: 'D', defaultCidr: 4 };
    return { class: 'E', defaultCidr: 4 };
}

function isPrivateIp(int) {
    if ((int & 0xFF000000) === 0x0A000000) return true;
    if ((int & 0xFFF00000) === 0xAC100000) return true;
    if ((int & 0xFFFF0000) === 0xC0A80000) return true;
    if ((int & 0xFF000000) === 0x7F000000) return true;
    return false;
}

function parseNetworkInput() {
    const rawIp = document.getElementById('net-ip').value.trim();
    let cidrText = document.getElementById('net-cidr').value.trim();
    let ip = rawIp;
    if (rawIp.includes('/')) {
        const parts = rawIp.split('/');
        if (parts.length !== 2 || !parts[1].trim()) throw new Error('Informe o IP/CIDR no formato 192.168.1.10/24.');
        ip = parts[0].trim();
        cidrText = parts[1].trim();
    }
    cidrText = cidrText.replace(/^\/+/, '');
    if (!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(ip)) throw new Error('Endereço IPv4 inválido. Exemplo: 192.168.1.10.');
    const octets = ip.split('.').map(Number);
    if (octets.some(o => !Number.isInteger(o) || o < 0 || o > 255)) throw new Error('Cada octeto do IP deve estar entre 0 e 255.');
    if (!/^(?:[0-9]|[12][0-9]|3[0-2])$/.test(cidrText)) throw new Error('O CIDR deve ser um número inteiro entre /0 e /32.');
    return { ip, cidr: Number(cidrText), ipInt: ipToInt(ip) };
}
document.getElementById('net-suggest-btn').onclick = () => {
    try {
        const raw = document.getElementById('net-ip').value.trim().split('/')[0].trim();
        if (!/^(?:\d{1,3}\.){3}\d{1,3}$/.test(raw) || raw.split('.').some(o => Number(o) > 255)) throw new Error('Digite um endereço IPv4 válido para sugerir o CIDR.');
        const cls = getIpClass(ipToInt(raw));
        if (cls.class === 'D' || cls.class === 'E') throw new Error('IPs das Classes D e E não usam máscara padrão de host. Informe manualmente um CIDR entre /0 e /32.');
        document.getElementById('net-cidr').value = '/' + cls.defaultCidr;
        analyzeNetwork();
    } catch (error) { alert(error.message); }
};
function analyzeNetwork() {
    const alertsDiv = document.getElementById('net-alerts');
    alertsDiv.innerHTML = '';
    let parsed;
    try { parsed = parseNetworkInput(); }
    catch (error) {
        alertsDiv.innerHTML = '<div class="net-alert warning"><span>⚠️</span><div>' + escapeHtml(error.message) + '</div></div>';
        document.getElementById('domain-output').style.display = 'none';
        document.getElementById('network-output').classList.add('active');
        return;
    }
    const { ip, cidr, ipInt } = parsed;
    const maskInt = cidrToMask(cidr);
    const networkInt = (ipInt & maskInt) >>> 0;
    const broadcastInt = (networkInt | (~maskInt)) >>> 0;
    const wildcardInt = (~maskInt) >>> 0;
    const networkAddress = intToIp(networkInt);
    const broadcastAddress = intToIp(broadcastInt);
    const cls = getIpClass(ipInt);
    if (ipInt !== networkInt) {
        alertsDiv.innerHTML += '<div class="net-alert warning"><span>⚠️</span><div><strong>O IP informado não é o endereço inicial da rede.</strong><br>O endereço <code>' + escapeHtml(ip) + '</code> pertence à rede <code>' + networkAddress + '/' + cidr + '</code>. O endereço de rede é <code>' + networkAddress + '</code>.</div></div>';
    }
    if (ipInt === broadcastInt && cidr < 31) alertsDiv.innerHTML += '<div class="net-alert warning"><span>⚠️</span><div><strong>Este IP é o endereço de broadcast.</strong><br>Ele não pode ser atribuído a um dispositivo.</div></div>';
    if (cidr !== cls.defaultCidr && cls.class !== 'D' && cls.class !== 'E') {
        const type = cidr > cls.defaultCidr ? 'sub-rede' : 'super-rede';
        alertsDiv.innerHTML += '<div class="net-alert info"><span>ℹ️</span><div><strong>Máscara diferente do padrão histórico da Classe ' + cls.class + '.</strong><br>O padrão histórico é <code>/' + cls.defaultCidr + '</code>; você está usando <code>/' + cidr + '</code>, criando uma <strong>' + type + '</strong>.</div></div>';
    }
    const totalHosts = 2 ** (32 - cidr);
    let usableHosts = Math.max(0, totalHosts - 2);
    let firstHostInt = networkInt + 1;
    let lastHostInt = broadcastInt - 1;
    if (cidr === 32) { usableHosts = 1; firstHostInt = networkInt; lastHostInt = networkInt; }
    if (cidr === 31) { usableHosts = 2; firstHostInt = networkInt; lastHostInt = broadcastInt; }
    const privateRanges = isPrivateIp(ipInt);
    const grid = document.getElementById('net-res-grid');
    grid.innerHTML = [
        '<div class="net-res-card"><div class="net-res-label">Endereço de Rede</div><div class="net-res-value">' + networkAddress + '</div><div class="net-res-sub">' + intToBinary(networkInt) + '</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Endereço de Broadcast</div><div class="net-res-value">' + broadcastAddress + '</div><div class="net-res-sub">' + intToBinary(broadcastInt) + '</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Máscara de Sub-rede</div><div class="net-res-value">' + intToIp(maskInt) + '</div><div class="net-res-sub">Prefixo /' + cidr + '</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Wildcard (Inverso)</div><div class="net-res-value">' + intToIp(wildcardInt) + '</div><div class="net-res-sub">Máscara inversa da rede</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Primeiro IP Utilizável</div><div class="net-res-value" style="color:#22c55e;">' + intToIp(firstHostInt) + '</div><div class="net-res-sub">Início da faixa de hosts</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Último IP Utilizável</div><div class="net-res-value" style="color:#22c55e;">' + intToIp(lastHostInt) + '</div><div class="net-res-sub">Final da faixa de hosts</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Total de Endereços</div><div class="net-res-value" style="color:#a855f7;">' + totalHosts.toLocaleString('pt-BR') + '</div><div class="net-res-sub">' + usableHosts.toLocaleString('pt-BR') + ' utilizáveis</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Tamanho do Bloco</div><div class="net-res-value">' + totalHosts.toLocaleString('pt-BR') + '</div><div class="net-res-sub">Endereços IPv4 no bloco</div></div>',
        '<div class="net-res-card"><div class="net-res-label">Classificação</div><div class="net-res-value">Classe ' + cls.class + '</div><div class="net-res-sub"><span class="net-badge ' + (privateRanges ? 'private' : 'public') + '">' + (privateRanges ? 'IP Privado / Especial' : 'IP Público') + '</span></div></div>'
    ].join('');
    document.getElementById('domain-output').style.display = 'none';
    document.getElementById('network-output').classList.add('active');
}
document.getElementById('net-analyze-btn').onclick = analyzeNetwork;
document.getElementById('net-ip').addEventListener('keydown', e => { if (e.key === 'Enter') analyzeNetwork(); });
document.getElementById('net-cidr').addEventListener('keydown', e => { if (e.key === 'Enter') analyzeNetwork(); });

/* ==== TABELA DE SUB-REDES (CIDR) ==== */
const cidrData = [
    { cidr: 32, mask: '255.255.255.255', total: 1, usable: 1 },
    { cidr: 31, mask: '255.255.255.254', total: 2, usable: 2 },
    { cidr: 30, mask: '255.255.255.252', total: 4, usable: 2 },
    { cidr: 29, mask: '255.255.255.248', total: 8, usable: 6 },
    { cidr: 28, mask: '255.255.255.240', total: 16, usable: 14 },
    { cidr: 27, mask: '255.255.255.224', total: 32, usable: 30 },
    { cidr: 26, mask: '255.255.255.192', total: 64, usable: 62 },
    { cidr: 25, mask: '255.255.255.128', total: 128, usable: 126 },
    { cidr: 24, mask: '255.255.255.0', total: 256, usable: 254 },
    { cidr: 23, mask: '255.255.254.0', total: 512, usable: 510 },
    { cidr: 22, mask: '255.255.252.0', total: 1024, usable: 1022 },
    { cidr: 21, mask: '255.255.248.0', total: 2048, usable: 2046 },
    { cidr: 20, mask: '255.255.240.0', total: 4096, usable: 4094 },
    { cidr: 19, mask: '255.255.224.0', total: 8192, usable: 8190 },
    { cidr: 18, mask: '255.255.192.0', total: 16384, usable: 16382 },
    { cidr: 17, mask: '255.255.128.0', total: 32768, usable: 32766 },
    { cidr: 16, mask: '255.255.0.0', total: 65536, usable: 65534 },
    { cidr: 15, mask: '255.254.0.0', total: 131072, usable: 131070 },
    { cidr: 14, mask: '255.252.0.0', total: 262144, usable: 262142 },
    { cidr: 13, mask: '255.248.0.0', total: 524288, usable: 524286 },
    { cidr: 12, mask: '255.240.0.0', total: 1048576, usable: 1048574 },
    { cidr: 11, mask: '255.224.0.0', total: 2097152, usable: 2097150 },
    { cidr: 10, mask: '255.192.0.0', total: 4194304, usable: 4194302 },
    { cidr: 9, mask: '255.128.0.0', total: 8388608, usable: 8388606 },
    { cidr: 8, mask: '255.0.0.0', total: 16777216, usable: 16777214 },
    { cidr: 7, mask: '254.0.0.0', total: 33554432, usable: 33554430 },
    { cidr: 6, mask: '252.0.0.0', total: 67108864, usable: 67108862 },
    { cidr: 5, mask: '248.0.0.0', total: 134217728, usable: 134217726 },
    { cidr: 4, mask: '240.0.0.0', total: 268435456, usable: 268435454 },
    { cidr: 3, mask: '224.0.0.0', total: 536870912, usable: 536870910 },
    { cidr: 2, mask: '192.0.0.0', total: 1073741824, usable: 1073741822 },
    { cidr: 1, mask: '128.0.0.0', total: 2147483648, usable: 2147483646 },
    { cidr: 0, mask: '0.0.0.0', total: 4294967296, usable: 4294967294 }
];

function renderCidrTable() {
    const tbody = document.getElementById('net-table-body');
    tbody.innerHTML = cidrData.map(row => `
        <tr>
            <td>/${row.cidr}</td>
            <td>${row.mask}</td>
            <td>${row.total.toLocaleString('pt-BR')}</td>
            <td>${row.usable.toLocaleString('pt-BR')}</td>
        </tr>
    `).join('');
}
renderCidrTable();

/* ==== CONVERSOR DE DOMÍNIO PARA IP ==== */
async function convertDomains() {
    const input = document.getElementById('domain-input').value;
    const domains = [...new Set(input.split(/\r?\n/).map(d => d.trim().toLowerCase()).filter(Boolean))];
    const btn = document.getElementById('domain-convert-btn');
    const domainOut = document.getElementById('domain-output');
    const grid = document.getElementById('domain-res-grid');
    if (!domains.length) { alert('Insira pelo menos um domínio, um por linha.'); return; }
    const validDomain = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))+$/i;
    const invalid = domains.filter(domain => !validDomain.test(domain));
    if (invalid.length) { alert('Confira os domínios inválidos: ' + invalid.join(', ')); return; }
    btn.disabled = true;
    btn.textContent = '⏳ Consultando DNS...';
    document.getElementById('network-output').classList.remove('active');
    domainOut.style.display = 'flex';
    grid.innerHTML = '<p style="padding:20px;text-align:center;color:var(--text-dim);">Consultando registros DNS IPv4...</p>';
    try {
        const results = await Promise.all(domains.map(async domain => {
            try {
                const response = await fetch('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(domain) + '&type=A', { headers: { accept: 'application/dns-json' } });
                if (!response.ok) throw new Error('HTTP ' + response.status);
                const data = await response.json();
                const answers = Array.isArray(data.Answer) ? data.Answer : [];
                const ips = [...new Set(answers.filter(a => a.type === 1).map(a => a.data))];
                if (ips.length) return { domain, ip: ips.join(', '), status: 'ok', detail: 'Registro A encontrado' };
                if (data.Status === 3) return { domain, ip: 'Domínio não encontrado (NXDOMAIN)', status: 'error', detail: 'DNS NXDOMAIN' };
                return { domain, ip: 'Nenhum registro IPv4 (A) encontrado', status: 'error', detail: 'Sem registro A' };
            } catch (error) { return { domain, ip: 'Falha na consulta DNS', status: 'error', detail: error.message }; }
        }));
        grid.innerHTML = '<table class="net-table"><thead><tr><th>Domínio</th><th>Endereço IPv4</th><th style="text-align:right;">Status</th></tr></thead><tbody>' +
            results.map(r => '<tr><td style="color:var(--text);">' + escapeHtml(r.domain) + '</td><td style="color:var(--primary);font-weight:600;">' + escapeHtml(r.ip) + '</td><td style="text-align:right;color:' + (r.status === 'ok' ? '#22c55e' : '#ef4444') + ';" title="' + escapeHtml(r.detail) + '">' + (r.status === 'ok' ? '✅ OK' : '❌ Falha') + '</td></tr>').join('') +
            '</tbody></table>';
    } finally {
        btn.disabled = false;
        btn.textContent = '🔄 Converter Domínios';
    }
}

document.getElementById('domain-convert-btn').onclick = convertDomains;

/* ==== DIAGNÓSTICO DE REDE: PING E TRACEROUTE VIA GLOBALPING ==== */
function validateDiagnosticTarget(raw) {
    const target = raw.trim().toLowerCase();
    if (!target || target.length > 253 || /[\s/:?#@]/.test(target)) {
        throw new Error('Informe somente um domínio ou endereço IP, sem http://, caminhos ou portas.');
    }
    const ipv4Pattern = /^(?:\d{1,3}\.){3}\d{1,3}$/;
    if (ipv4Pattern.test(target)) {
        const octets = target.split('.').map(Number);
        if (octets.some(value => value < 0 || value > 255)) throw new Error('Endereço IPv4 inválido.');
        const [a,b] = octets;
        const blocked = a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) ||
            (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) ||
            (a === 100 && b >= 64 && b <= 127) || a >= 224;
        if (blocked) throw new Error('Use um IP público. Endereços privados, locais, reservados e multicast não podem ser testados por uma sonda externa.');
        return target;
    }
    const domainPattern = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i;
    if (!domainPattern.test(target)) throw new Error('Domínio inválido. Exemplo: google.com.');
    return target;
}

function setNetworkDiagnosticStatus(message, isError = false) {
    const el = document.getElementById('netdiag-status');
    el.style.display = 'block';
    el.style.color = isError ? '#ef4444' : 'var(--text-dim)';
    el.textContent = message;
}

async function runNetworkDiagnostic() {
    const button = document.getElementById('netdiag-run');
    const output = document.getElementById('netdiag-output');
    const targetInput = document.getElementById('netdiag-target');
    const type = document.getElementById('netdiag-type').value;
    let target;
    try { target = validateDiagnosticTarget(targetInput.value); }
    catch (error) { setNetworkDiagnosticStatus(error.message, true); output.style.display = 'none'; return; }

    button.disabled = true;
    button.textContent = '⏳ Executando...';
    output.style.display = 'none';
    output.innerHTML = '';
    setNetworkDiagnosticStatus('Solicitando teste à Globalping. Aguarde enquanto a sonda no Brasil executa a medição...');
    try {
        const createResponse = await fetch('https://api.globalping.io/v1/measurements', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                type,
                target,
                locations: [{ country: 'BR', limit: 1 }],
                limit: 1,
                inProgressUpdates: true,
                timeout: 20,
                measurementOptions: type === 'ping'
                    ? { packets: 4, protocol: 'ICMP' }
                    : { protocol: 'ICMP' }
            })
        });
        const created = await createResponse.json().catch(() => ({}));
        if (!createResponse.ok) {
            const message = created.error || created.message || ('HTTP ' + createResponse.status);
            throw new Error(createResponse.status === 429
                ? 'Limite temporário de consultas atingido na Globalping. Aguarde e tente novamente.'
                : 'A API recusou o teste: ' + message);
        }
        const measurementId = created.id;
        if (!measurementId) throw new Error('A API não retornou o identificador da medição.');

        let measurement = created;
        let finished = measurement.status !== 'in-progress';
        for (let attempt = 0; !finished && attempt < 70; attempt++) {
            await new Promise(resolve => setTimeout(resolve, 650));
            const pollResponse = await fetch('https://api.globalping.io/v1/measurements/' + encodeURIComponent(measurementId), {
                headers: { 'Accept': 'application/json' }
            });
            if (!pollResponse.ok) throw new Error('Não foi possível consultar o resultado da medição (HTTP ' + pollResponse.status + ').');
            measurement = await pollResponse.json();
            finished = measurement.status !== 'in-progress';
            if (!finished) setNetworkDiagnosticStatus('Teste em andamento na sonda do Brasil... (' + (attempt + 1) + '/70)');
        }
        if (!finished) throw new Error('O teste demorou mais que o esperado. Tente novamente mais tarde.');

        const results = Array.isArray(measurement.results) ? measurement.results : [];
        if (!results.length) throw new Error('A sonda não retornou resultados para esse destino.');
        const resultMarkup = results.map((entry, index) => {
            const probe = entry.probe || {};
            const result = entry.result || {};
            const probeLocation = [probe.city, probe.region, probe.country].filter(Boolean).join(', ') || 'Brasil (localização não informada)';
            const raw = result.rawOutput || result.output || result.error || JSON.stringify(result, null, 2);
            let hopsMarkup = '';
            if (type === 'traceroute' && Array.isArray(result.hops) && result.hops.length) {
                hopsMarkup = '<div class="net-table-wrapper" style="margin-top:10px;"><table class="net-table"><thead><tr><th>Salto</th><th>Host / IP</th><th>Latência</th></tr></thead><tbody>' +
                    result.hops.map((hop, hopIndex) => '<tr><td>' + (hopIndex + 1) + '</td><td>' + escapeHtml(hop.host || hop.ip || '*') + '</td><td>' + escapeHtml(String(hop.rtt || hop.avg || hop.last || '—')) + '</td></tr>').join('') +
                    '</tbody></table></div>';
            }
            return '<div class="qr-section" style="margin-top:10px;"><div style="font-size:11px;color:var(--text-muted);margin-bottom:8px;">Sonda ' + (index + 1) + ': ' + escapeHtml(probeLocation) + '</div>' +
                (hopsMarkup || '<pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:420px;overflow:auto;background:rgba(0,0,0,.35);padding:12px;border-radius:8px;color:#9fe7b2;font:12px/1.6 JetBrains Mono,monospace;">' + escapeHtml(typeof raw === 'string' ? raw : JSON.stringify(raw, null, 2)) + '</pre>') +
                '</div>';
        }).join('');
        output.innerHTML = '<div style="color:var(--success);font-size:13px;font-weight:600;margin-bottom:8px;">✓ Resultado recebido — ' +
            (type === 'ping' ? 'Ping ICMP' : 'Traceroute ICMP') + ' para ' + escapeHtml(target) + '</div>' + resultMarkup;
        output.style.display = 'block';
        setNetworkDiagnosticStatus('Medição concluída. Origem do teste: sonda externa no Brasil; não é a rota da sua rede local.');
    } catch (error) {
        setNetworkDiagnosticStatus(error.message || 'Não foi possível concluir o diagnóstico.', true);
    } finally {
        button.disabled = false;
        button.textContent = '▶ Executar diagnóstico';
    }
}

document.getElementById('netdiag-run').addEventListener('click', runNetworkDiagnostic);
document.getElementById('netdiag-target').addEventListener('keydown', event => {
    if (event.key === 'Enter') runNetworkDiagnostic();
});

/* ==== LIBRARY ==== */
function renderLibrary(filter = '') {
    const container = document.getElementById('library-list');
    const empty = document.getElementById('library-empty');
    const f = filter.trim().toLowerCase();
    const filtered = savedItems.filter(i => !f || i.title.toLowerCase().includes(f) || (i.code || '').toLowerCase().includes(f)).sort((a, b) => b.updatedAt - a.updatedAt);
    if (filtered.length === 0) {
        container.innerHTML = ''; empty.style.display = 'flex';
        empty.querySelector('h3').textContent = f ? `Nenhum resultado para "${filter}"` : 'Nenhum código salvo ainda';
        return;
    }
    empty.style.display = 'none';
    container.innerHTML = filtered.map(item => `
        <div class="lib-card" data-id="${item.id}">
            <div class="lib-card-header">
                <span class="lib-lang lib-lang-${escapeHtml(item.lang || 'unknown')}">${escapeHtml(item.lang || '?')}</span>
                <span class="lib-date">${formatDate(item.updatedAt)}</span>
            </div>
            <div class="lib-title">${escapeHtml(item.title)}</div>
            <div class="lib-preview">${escapeHtml((item.code || '').substring(0, 200))}</div>
            <div class="lib-actions">
                <button class="lib-btn lib-btn-open" data-act="open">📂 Abrir</button>
                <button class="lib-btn" data-act="rename" title="Renomear">✏️</button>
                <button class="lib-btn" data-act="dup" title="Duplicar">📋</button>
                <button class="lib-btn lib-btn-del" data-act="del" title="Excluir">🗑️</button>
            </div>
        </div>
    `).join('');
    container.querySelectorAll('.lib-card').forEach(card => {
        const id = card.dataset.id;
        card.querySelectorAll('[data-act]').forEach(b => {
            b.onclick = () => {
                if (b.dataset.act === 'open') openSaved(id);
                else if (b.dataset.act === 'rename') renameSaved(id);
                else if (b.dataset.act === 'dup') duplicateSaved(id);
                else if (b.dataset.act === 'del') deleteSaved(id);
            };
        });
    });
}
function openSaved(id) {
    const item = savedItems.find(i => i.id === id);
    if (!item) return;
    if (item.lang === 'html' || item.lang === 'python') {
        savedContent[item.lang] = item.code;
        document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
        document.querySelector(`.lang-btn[data-lang="${item.lang}"]`).classList.add('active');
        switchMode(item.lang);
        if (item.lang === 'html') updateHtmlPreview();
    } else {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(item.code).then(() => alert(`📋 Código copiado!`)).catch(() => alert(item.code.substring(0, 1500)));
        } else { alert(item.code.substring(0, 1500)); }
    }
}
async function renameSaved(id) {
    const item = savedItems.find(i => i.id === id);
    if (!item) return;
    const n = await showModal('✏️ Renomear', item.title, 'Novo nome...');
    if (!n) return;
    const next = savedItems.map(i => i.id === id ? { ...i, title: n, updatedAt: Date.now() } : i);
    if (commitSaved(next)) renderLibrary(document.getElementById('library-search').value);
}
function duplicateSaved(id) {
    const item = savedItems.find(i => i.id === id);
    if (!item) return;
    const next = [...savedItems, { ...item, id: uuid(), title: item.title + ' (cópia)', createdAt: Date.now(), updatedAt: Date.now() }];
    if (commitSaved(next)) { updateSavedBadge(); renderLibrary(document.getElementById('library-search').value); }
}
function deleteSaved(id) {
    const item = savedItems.find(i => i.id === id);
    if (!item || !confirm(`Excluir "${item.title}"?`)) return;
    const next = savedItems.filter(i => i.id !== id);
    if (commitSaved(next)) { updateSavedBadge(); renderLibrary(document.getElementById('library-search').value); }
}
document.getElementById('library-search').addEventListener('input', e => renderLibrary(e.target.value));
document.getElementById('library-export-btn').onclick = () => {
    if (!savedItems.length) { alert('Nada para exportar.'); return; }
    const blob = new Blob([JSON.stringify(savedItems, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'meu-laboratorio-codigos-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
};
document.getElementById('library-import-btn').onclick = () => document.getElementById('library-import-input').click();
document.getElementById('library-import-input').onchange = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) { alert('Arquivo muito grande para importar (limite: 20 MB).'); return; }
    try {
        const data = JSON.parse(await file.text());
        if (!Array.isArray(data)) throw new Error('O arquivo precisa conter uma lista de códigos.');
        const incoming = LabPure.sanitizeSavedItems(data, savedItems.map(i => i.id));
        if (!incoming.length) throw new Error('Nenhum código válido encontrado no arquivo.');
        const skipped = data.length - incoming.length;
        if (commitSaved([...savedItems, ...incoming])) {
            updateSavedBadge();
            renderLibrary();
            alert(`✅ ${incoming.length} código(s) importado(s).` + (skipped > 0 ? `\n⚠️ ${skipped} item(ns) ignorado(s) por estarem inválidos.` : ''));
        }
    } catch (err) { alert('Erro ao importar: ' + err.message); }
};

function wrapHtml(title, body, extraHead = '') {
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<title>${title}</title>
<style>
* { box-sizing: border-box; }
body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; display: flex; justify-content: center; align-items: center; min-height: 100vh; margin: 0; padding: 20px; background: linear-gradient(135deg, #0a0e1a, #141a2e); color: #e4e7eb; }
.demo { background: rgba(20, 26, 46, 0.9); padding: 28px 32px; border-radius: 16px; border: 1px solid rgba(0, 212, 255, 0.3); box-shadow: 0 0 40px rgba(0, 212, 255, 0.15); max-width: 520px; width: 100%; }
h2 { background: linear-gradient(135deg, #00d4ff, #a855f7); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text; margin: 0 0 20px; font-size: 20px; }
input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([type="submit"]):not([type="image"]):not([type="file"]), textarea, select { width: 100%; padding: 10px 14px; border: 1px solid rgba(0, 212, 255, 0.3); border-radius: 8px; background: rgba(7, 11, 20, 0.6); color: #e4e7eb; font-size: 15px; font-family: inherit; outline: none; box-sizing: border-box; transition: border-color 0.2s; }
input:focus, textarea:focus, select:focus { border-color: #00d4ff; }
label { display: block; margin-bottom: 6px; font-size: 14px; color: #b0b8c8; }
p { line-height: 1.6; }
a { color: #00d4ff; }
button { background: linear-gradient(135deg, #00d4ff, #6366f1); color: #fff; border: none; padding: 10px 20px; border-radius: 8px; cursor: pointer; font-weight: 600; font-family: inherit; transition: 0.2s; }
button:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(0, 212, 255, 0.4); }
table { width: 100%; border-collapse: collapse; margin: 10px 0; }
th, td { padding: 8px 12px; border: 1px solid rgba(0, 212, 255, 0.3); text-align: left; }
th { background: rgba(0, 212, 255, 0.1); color: #00d4ff; }
</style>
${extraHead}
</head>
<body>
<div class="demo">
<h2>${title}</h2>
${body}
</div>
</body>
</html>`;
}

const generators = {
    /* === FORMULÁRIOS === */
    button: wrapHtml('Button', `<button onclick="alert('Botão clicado!')">Clique em mim</button>`),
    checkbox: wrapHtml('Checkbox', `<label style="display: flex; gap: 10px; align-items: center; cursor: pointer; font-size: 15px;"><input type="checkbox" checked style="width: 20px; height: 20px; accent-color: #00d4ff; cursor: pointer;"> Aceito os termos e condições</label>`),
    radio: wrapHtml('Radio Button', `<fieldset style="border: 1px solid rgba(0, 212, 255, 0.3); padding: 16px; border-radius: 10px; margin: 0;"><legend style="padding: 0 8px; color: #00d4ff; font-weight: 600;">Escolha uma cor:</legend><label style="display: flex; gap: 10px; align-items: center; cursor: pointer; padding: 6px 0;"><input type="radio" name="cor" value="azul" checked style="accent-color: #00d4ff;"> Azul</label><label style="display: flex; gap: 10px; align-items: center; cursor: pointer; padding: 6px 0;"><input type="radio" name="cor" value="verde" style="accent-color: #00d4ff;"> Verde</label><label style="display: flex; gap: 10px; align-items: center; cursor: pointer; padding: 6px 0;"><input type="radio" name="cor" value="vermelho" style="accent-color: #00d4ff;"> Vermelho</label></fieldset>`),
    email: wrapHtml('Email Input', `<label>Email:</label><input type="email" placeholder="voce@exemplo.com" required><p style="font-size: 12px; color: #888; margin: 8px 0 0;">O navegador valida automaticamente o formato.</p>`),
    color: wrapHtml('Color Input', `<label>Escolha uma cor:</label><input type="color" value="#00d4ff" oninput="document.getElementById('color-val').textContent = this.value" style="width: 100%; height: 60px; border: 2px solid rgba(0, 212, 255, 0.4); border-radius: 10px; cursor: pointer; padding: 4px; background: rgba(7, 11, 20, 0.6);"><p style="text-align: center; color: #00d4ff; font-weight: 700; margin: 12px 0 0;" id="color-val">#00d4ff</p>`),
    datetime: wrapHtml('Date & Time Input', `<label>Data:</label><input type="date" value="2025-01-15" style="margin-bottom: 16px;"><label>Hora:</label><input type="time" value="14:30" style="margin-bottom: 16px;"><label>Data e Hora:</label><input type="datetime-local">`),
    file: wrapHtml('File Input', `<label>Escolha um arquivo:</label><input type="file" onchange="document.getElementById('file-name').textContent = this.files[0] ? this.files[0].name : 'Nenhum arquivo';" style="color: #e4e7eb; padding: 10px; border: 1px dashed rgba(0, 212, 255, 0.4); border-radius: 8px; background: rgba(7, 11, 20, 0.6); cursor: pointer; width: 100%; box-sizing: border-box;"><p id="file-name" style="font-size: 13px; color: #00d4ff; margin: 10px 0 0;">Nenhum arquivo selecionado</p>`),
    image: wrapHtml('Image Input', `<p style="font-size: 14px; margin-bottom: 12px;">Botão com imagem (input type="image"):</p><input type="image" src="data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='48'%3E%3Crect width='140' height='48' rx='8' fill='%2300d4ff'/%3E%3Ctext x='70' y='30' font-family='sans-serif' font-size='14' font-weight='600' fill='white' text-anchor='middle'%3EEnviar%3C/text%3E%3C/svg%3E" alt="Enviar" onclick="alert('Enviado via imagem!')" style="cursor: pointer;">`),
    number: wrapHtml('Number Input', `<label>Quantidade (1 a 100):</label><input type="number" min="1" max="100" step="1" value="50">`),
    password: wrapHtml('Password Input', `<label>Senha:</label><input type="password" placeholder="Digite sua senha">`),
    range: wrapHtml('Range Input', `<label>Volume: <span id="range-val" style="color: #00d4ff; font-weight: 700;">50</span></label><input type="range" min="0" max="100" value="50" oninput="document.getElementById('range-val').textContent = this.value" style="width: 100%; accent-color: #00d4ff; cursor: pointer;">`),
    search: wrapHtml('Search Input', `<label>Buscar:</label><input type="search" placeholder="Digite para buscar...">`),
    submit: wrapHtml('Submit Input', `<form onsubmit="event.preventDefault(); alert('Formulário enviado!');"><label>Nome:</label><input type="text" name="nome" required style="margin-bottom: 12px;"><input type="submit" value="Enviar Formulário"></form>`),
    tel: wrapHtml('Telephone Input', `<label>Telefone:</label><input type="tel" placeholder="(11) 99999-9999" pattern="[0-9]{2}[0-9]{5}[0-9]{4}"><p style="font-size: 12px; color: #888; margin: 8px 0 0;">Aceita apenas números (padrão brasileiro).</p>`),
    text: wrapHtml('Text Input', `<label>Nome:</label><input type="text" placeholder="Digite seu nome">`),
    textarea: wrapHtml('Textarea', `<label>Mensagem:</label><textarea rows="5" placeholder="Digite sua mensagem..."></textarea>`),
    url: wrapHtml('URL Input', `<label>URL:</label><input type="url" placeholder="https://exemplo.com">`),

    /* === MÍDIA === */
    audio: wrapHtml('Audio — Upload & Base64', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label style="display:flex;flex-direction:column;gap:8px;cursor:pointer;">
    <span style="font-size:14px;color:#b0b8c8;">🎵 Escolha um arquivo de áudio:</span>
    <input type="file" accept="audio/*" id="audio-input" style="padding:10px;border:1px dashed rgba(0,212,255,0.4);border-radius:8px;background:rgba(7,11,20,0.6);color:#e4e7eb;cursor:pointer;font-size:13px;width:100%;box-sizing:border-box;">
  </label>
  <div id="audio-preview-wrap" style="display:none;flex-direction:column;gap:12px;">
    <div style="padding:12px;background:rgba(7,11,20,0.5);border-radius:10px;">
      <audio id="audio-preview" controls style="width:100%;display:block;"></audio>
    </div>
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
        <span style="font-size:13px;color:#b0b8c8;">📝 Código HTML gerado:</span>
        <button onclick="copyAudioCode()" id="copy-audio-btn" style="padding:5px 12px;font-size:12px;">📋 Copiar código</button>
      </div>
      <textarea id="audio-code" rows="5" readonly style="width:100%;padding:10px;font-family:'JetBrains Mono',monospace;font-size:11px;background:rgba(7,11,20,0.85);color:#22c55e;border:1px solid rgba(0,212,255,0.2);border-radius:8px;resize:vertical;word-break:break-all;box-sizing:border-box;"></textarea>
      <p id="audio-size" style="font-size:12px;color:#888;margin:8px 0 0;"></p>
    </div>
  </div>
</div>
<script>
(function(){
  var input = document.getElementById('audio-input');
  var previewWrap = document.getElementById('audio-preview-wrap');
  var previewAudio = document.getElementById('audio-preview');
  var codeArea = document.getElementById('audio-code');
  var sizeInfo = document.getElementById('audio-size');
  input.addEventListener('change', function(e){
    var file = e.target.files[0]; if(!file) return;
    var reader = new FileReader();
    reader.onload = function(ev){
      var dataUrl = ev.target.result;
      var mime = file.type || 'audio/mpeg';
      previewAudio.src = dataUrl;
      codeArea.value = '<audio controls>\\n  <source src="' + dataUrl + '" type="' + mime + '">\\n  Seu navegador não suporta áudio.\\n</audio>';
      var kb = (dataUrl.length/1024).toFixed(1);
      var mb = (dataUrl.length/1024/1024).toFixed(2);
      sizeInfo.textContent = '📊 Base64: ' + (dataUrl.length > 1024*1024 ? mb + ' MB' : kb + ' KB') + ' · Original: ' + (file.size/1024).toFixed(1) + ' KB · ' + file.name;
      previewWrap.style.display = 'flex';
    };
    reader.readAsDataURL(file);
  });
  window.copyAudioCode = function(){
    codeArea.select();
    try { if(navigator.clipboard) navigator.clipboard.writeText(codeArea.value); else document.execCommand('copy'); }
    catch(err){ try { document.execCommand('copy'); } catch(e2){} }
    var btn = document.getElementById('copy-audio-btn'); var orig = btn.textContent;
    btn.textContent = '✓ Copiado!'; setTimeout(function(){ btn.textContent = orig; }, 1500);
  };
})();
<\/script>
`),

    'image-tag': wrapHtml('Image Tag — Upload & Base64', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label style="display:flex;flex-direction:column;gap:8px;cursor:pointer;">
    <span style="font-size:14px;color:#b0b8c8;">📁 Escolha uma imagem:</span>
    <input type="file" accept="image/*" id="img-input" style="padding:10px;border:1px dashed rgba(0,212,255,0.4);border-radius:8px;background:rgba(7,11,20,0.6);color:#e4e7eb;cursor:pointer;font-size:13px;width:100%;box-sizing:border-box;">
  </label>
  <div id="preview-wrap" style="display:none;flex-direction:column;gap:12px;">
    <div style="padding:12px;background:rgba(7,11,20,0.5);border-radius:10px;text-align:center;">
      <img id="preview-img" alt="Preview" style="max-width:100%;max-height:200px;border-radius:8px;box-shadow:0 0 20px rgba(0,212,255,0.3);">
    </div>
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
        <span style="font-size:13px;color:#b0b8c8;">📝 Código HTML gerado:</span>
        <button onclick="copyImgCode()" id="copy-img-btn" style="padding:5px 12px;font-size:12px;">📋 Copiar código</button>
      </div>
      <textarea id="img-code" rows="6" readonly style="width:100%;padding:10px;font-family:'JetBrains Mono',monospace;font-size:11px;background:rgba(7,11,20,0.85);color:#22c55e;border:1px solid rgba(0,212,255,0.2);border-radius:8px;resize:vertical;word-break:break-all;box-sizing:border-box;"></textarea>
      <p id="img-size" style="font-size:12px;color:#888;margin:8px 0 0;"></p>
    </div>
  </div>
</div>
<script>
(function(){
  var input = document.getElementById('img-input');
  var previewWrap = document.getElementById('preview-wrap');
  var previewImg = document.getElementById('preview-img');
  var codeArea = document.getElementById('img-code');
  var sizeInfo = document.getElementById('img-size');
  input.addEventListener('change', function(e){
    var file = e.target.files[0]; if(!file) return;
    var reader = new FileReader();
    reader.onload = function(ev){
      var dataUrl = ev.target.result;
      previewImg.src = dataUrl;
      var safeName = file.name.replace(/"/g, '&quot;');
      codeArea.value = '<img src="' + dataUrl + '" alt="' + safeName + '">';
      sizeInfo.textContent = '📊 Base64: ' + (dataUrl.length/1024).toFixed(1) + ' KB · Original: ' + (file.size/1024).toFixed(1) + ' KB · ' + file.name;
      previewWrap.style.display = 'flex';
    };
    reader.readAsDataURL(file);
  });
  window.copyImgCode = function(){
    codeArea.select();
    try { if(navigator.clipboard) navigator.clipboard.writeText(codeArea.value); else document.execCommand('copy'); }
    catch(err){ try { document.execCommand('copy'); } catch(e2){} }
    var btn = document.getElementById('copy-img-btn'); var orig = btn.textContent;
    btn.textContent = '✓ Copiado!'; setTimeout(function(){ btn.textContent = orig; }, 1500);
  };
})();
<\/script>
`),

    video: wrapHtml('Video — Upload & Base64', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label style="display:flex;flex-direction:column;gap:8px;cursor:pointer;">
    <span style="font-size:14px;color:#b0b8c8;">🎬 Escolha um vídeo:</span>
    <input type="file" accept="video/*" id="video-input" style="padding:10px;border:1px dashed rgba(0,212,255,0.4);border-radius:8px;background:rgba(7,11,20,0.6);color:#e4e7eb;cursor:pointer;font-size:13px;width:100%;box-sizing:border-box;">
  </label>
  <div id="video-preview-wrap" style="display:none;flex-direction:column;gap:12px;">
    <div style="padding:12px;background:rgba(7,11,20,0.5);border-radius:10px;">
      <video id="video-preview" controls style="width:100%;max-height:220px;border-radius:8px;display:block;box-shadow:0 0 20px rgba(0,212,255,0.3);"></video>
    </div>
    <div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;flex-wrap:wrap;">
        <span style="font-size:13px;color:#b0b8c8;">📝 Código HTML gerado:</span>
        <button onclick="copyVideoCode()" id="copy-video-btn" style="padding:5px 12px;font-size:12px;">📋 Copiar código</button>
      </div>
      <textarea id="video-code" rows="5" readonly style="width:100%;padding:10px;font-family:'JetBrains Mono',monospace;font-size:11px;background:rgba(7,11,20,0.85);color:#22c55e;border:1px solid rgba(0,212,255,0.2);border-radius:8px;resize:vertical;word-break:break-all;box-sizing:border-box;"></textarea>
      <p id="video-size" style="font-size:12px;color:#888;margin:8px 0 0;"></p>
    </div>
  </div>
</div>
<script>
(function(){
  var input = document.getElementById('video-input');
  var previewWrap = document.getElementById('video-preview-wrap');
  var previewVideo = document.getElementById('video-preview');
  var codeArea = document.getElementById('video-code');
  var sizeInfo = document.getElementById('video-size');
  input.addEventListener('change', function(e){
    var file = e.target.files[0]; if(!file) return;
    var reader = new FileReader();
    reader.onload = function(ev){
      var dataUrl = ev.target.result;
      var mime = file.type || 'video/mp4';
      previewVideo.src = dataUrl;
      codeArea.value = '<video controls width="100%">\\n  <source src="' + dataUrl + '" type="' + mime + '">\\n  Seu navegador não suporta vídeo.\\n</video>';
      var kb = (dataUrl.length/1024).toFixed(1);
      var mb = (dataUrl.length/1024/1024).toFixed(2);
      sizeInfo.textContent = '📊 Base64: ' + (dataUrl.length > 1024*1024 ? mb + ' MB' : kb + ' KB') + ' · Original: ' + (file.size > 1024*1024 ? (file.size/1024/1024).toFixed(2) + ' MB' : (file.size/1024).toFixed(1) + ' KB') + ' · ' + file.name;
      previewWrap.style.display = 'flex';
    };
    reader.readAsDataURL(file);
  });
  window.copyVideoCode = function(){
    codeArea.select();
    try { if(navigator.clipboard) navigator.clipboard.writeText(codeArea.value); else document.execCommand('copy'); }
    catch(err){ try { document.execCommand('copy'); } catch(e2){} }
    var btn = document.getElementById('copy-video-btn'); var orig = btn.textContent;
    btn.textContent = '✓ Copiado!'; setTimeout(function(){ btn.textContent = orig; }, 1500);
  };
})();
<\/script>
`),

    iframe: wrapHtml('iFrame', `<iframe srcdoc="<body style='font-family:sans-serif;background:#f0f4f8;margin:0;padding:20px'><h3 style='color:#0066cc;margin-top:0'>Olá do iframe!</h3><p>Este conteúdo está dentro de um iframe.</p></body>" width="100%" height="180" style="border: 1px solid rgba(0, 212, 255, 0.3); border-radius: 10px;" title="Exemplo"></iframe>`),

    /* === TEXTO === */
    bdo: wrapHtml('BDO Tag', `<p>Texto normal: Olá Mundo</p><p>Com <strong>&lt;bdo dir="rtl"&gt;</strong>: <bdo dir="rtl" style="color: #00d4ff; font-weight: 600;">Olá Mundo</bdo></p>`),
    code: wrapHtml('Code Tag', `<p>Use <code style="background: rgba(0, 212, 255, 0.15); color: #00d4ff; padding: 3px 8px; border-radius: 4px; font-family: monospace;">console.log()</code> para depurar.</p><p>Exemplo: <code style="background: rgba(168, 85, 247, 0.15); color: #a855f7; padding: 3px 8px; border-radius: 4px; font-family: monospace;">npm install</code></p>`),
    cite: wrapHtml('Cite Tag', `<p>O livro <cite style="color: #00d4ff; font-style: italic;">Dom Casmurro</cite> foi escrito por Machado de Assis.</p>`),
    mark: wrapHtml('Mark Tag', `<p>Este texto tem uma <mark style="background: #ffeb3b; color: #1a1a1a; padding: 2px 6px; border-radius: 3px;">parte destacada</mark> importante.</p>`),
    strong: wrapHtml('Strong Tag', `<p>Isso é <strong style="color: #00d4ff;">muito importante</strong> para você!</p>`),
    em: wrapHtml('Emphasize', `<p>Você <em style="color: #00d4ff; font-style: italic;">realmente</em> precisa ver isso.</p>`),
    strikethrough: wrapHtml('Strikethrough', `<p>Preço: <del style="color: #ef4444;">R$ 199,90</del> <strong style="color: #22c55e;">R$ 99,90</strong></p><p>Ou com <code>&lt;s&gt;</code>: <s style="color: #ef4444;">desatualizado</s></p>`),
    supsub: wrapHtml('Superscript & Subscript', `<p>Área: 5 m<sup>2</sup></p><p>Fórmula da água: H<sub>2</sub>O</p>`),
    underline: wrapHtml('Underline Text', `<p>Este texto está <u style="color: #00d4ff; text-decoration: underline; text-decoration-color: #00d4ff;">sublinhado</u>.</p>`),
    quote: wrapHtml('Quote & Blockquote', `<blockquote cite="https://exemplo.com" style="border-left: 4px solid #00d4ff; padding: 12px 20px; margin: 0 0 16px; background: rgba(0, 212, 255, 0.05); border-radius: 0 8px 8px 0; font-style: italic; color: #b0b8c8;">"A tecnologia move o mundo."<footer style="margin-top: 8px; font-size: 13px; color: #888;">— <cite>Steve Jobs</cite></footer></blockquote><p>Ele disse <q style="color: #00d4ff;">que a tecnologia move o mundo</q>.</p>`),
    hyperlink: wrapHtml('Hyperlink', `<p>Visite o <a href="https://developer.mozilla.org" target="_blank" style="color: #00d4ff; text-decoration: none; border-bottom: 1px solid #00d4ff;">MDN Web Docs</a> para aprender mais.</p><p>Ou envie um <a href="mailto:contato@exemplo.com" style="color: #a855f7;">email</a>.</p>`),
    list: wrapHtml('List Tags', `<h4 style="color: #00d4ff; margin: 0 0 8px;">Lista não ordenada:</h4><ul style="margin: 0 0 20px; padding-left: 20px;"><li>Maçã</li><li>Banana</li><li>Laranja</li></ul><h4 style="color: #00d4ff; margin: 0 0 8px;">Lista ordenada:</h4><ol style="margin: 0; padding-left: 20px;"><li>Primeiro</li><li>Segundo</li><li>Terceiro</li></ol>`),

    /* === INTERATIVOS === */
    details: wrapHtml('Details', `<details style="background: rgba(0, 212, 255, 0.05); padding: 14px 18px; border-radius: 10px; border: 1px solid rgba(0, 212, 255, 0.2);"><summary style="cursor: pointer; font-weight: 600; color: #00d4ff;">Clique para expandir</summary><p style="margin: 12px 0 0;">Este é o conteúdo que estava escondido!</p></details>`),
    dialog: wrapHtml('Dialog', `<button onclick="document.getElementById('myDialog').showModal()">Abrir Diálogo</button><dialog id="myDialog" style="background: #141a2e; color: #e4e7eb; border: 1px solid rgba(0, 212, 255, 0.4); border-radius: 12px; padding: 24px; max-width: 400px;"><h3 style="margin: 0 0 12px; color: #00d4ff;">Olá!</h3><p style="margin: 0 0 16px;">Este é um diálogo nativo do HTML.</p><button onclick="document.getElementById('myDialog').close()" style="background: #ef4444;">Fechar</button></dialog>`),

    /* === DADOS === */
    table: wrapHtml('Table', `<table><thead><tr><th>Nome</th><th>Idade</th><th>Cidade</th></tr></thead><tbody><tr><td>Ana</td><td>28</td><td>São Paulo</td></tr><tr><td>Bruno</td><td>34</td><td>Rio de Janeiro</td></tr><tr><td>Carla</td><td>22</td><td>Belo Horizonte</td></tr></tbody></table>`),
    meter: wrapHtml('Meter Tag', `<label>Uso de disco: 70%</label><meter value="70" min="0" max="100" low="40" high="80" optimum="20" style="width: 100%; height: 26px;"></meter>`),
    progress: wrapHtml('Progress Tag', `<label>Progresso: 65%</label><progress value="65" max="100" style="width: 100%; height: 26px; accent-color: #00d4ff;"></progress><p style="font-size: 13px; color: #888; margin: 16px 0 6px;">Barra indeterminada:</p><progress style="width: 100%; height: 26px; accent-color: #a855f7;"></progress>`),

    /* === FERRAMENTAS EXTRAS === */
    'color-palette': wrapHtml('Paleta de Cores', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <button onclick="generateColors()" style="margin-bottom:10px;">🎨 Gerar Novas Cores</button>
  <div id="colors-container" style="display:grid;grid-template-columns:repeat(5,1fr);gap:10px;height:150px;"></div>
  <p style="font-size:12px;color:#888;text-align:center;">Clique em uma cor para copiar o código HEX.</p>
</div>
<script>
function generateColors() {
  const container = document.getElementById('colors-container');
  container.innerHTML = '';
  for(let i=0; i<5; i++) {
    const hex = '#' + Math.floor(Math.random()*16777215).toString(16).padStart(6, '0');
    const div = document.createElement('div');
    div.style.cssText = 'background:' + hex + ';border-radius:8px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:10px;cursor:pointer;transition:transform 0.2s;';
    div.innerHTML = '<span style="background:rgba(0,0,0,0.6);color:#fff;padding:4px 8px;border-radius:4px;font-size:12px;font-family:monospace;">' + hex + '</span>';
    div.onclick = async () => {
      const span = div.querySelector('span');
      const original = span.textContent;
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(hex);
        else {
          const field = document.createElement('textarea'); field.value = hex;
          field.style.position = 'fixed'; field.style.opacity = '0'; document.body.appendChild(field);
          field.select(); const copied = document.execCommand('copy'); field.remove();
          if (!copied) throw new Error('Cópia bloqueada');
        }
        span.textContent = '✓ Copiado!';
      } catch (err) {
        span.textContent = hex + ' · selecione para copiar';
      }
      setTimeout(() => span.textContent = original, 1600);
    };
    div.onmouseover = () => div.style.transform = 'scale(1.05)';
    div.onmouseout = () => div.style.transform = 'scale(1)';
    container.appendChild(div);
  }
}
generateColors();
<\/script>
`),

    'yaml-json': wrapHtml('YAML ⇄ JSON', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
    <div>
      <label>YAML:</label>
      <textarea id="yaml-input" rows="8" placeholder="cole yaml aqui..."></textarea>
    </div>
    <div>
      <label>JSON:</label>
      <textarea id="json-input" rows="8" placeholder="cole json aqui..."></textarea>
    </div>
  </div>
  <div style="display:flex;gap:10px;">
    <button onclick="yamlToJson()" style="flex:1;">⬇️ YAML para JSON</button>
    <button onclick="jsonToYaml()" style="flex:1;background:linear-gradient(135deg,#a855f7,#6366f1);">⬆️ JSON para YAML</button>
  </div>
  <p id="yaml-error" style="color:#ef4444;font-size:12px;text-align:center;"></p>
</div>
<script>
function yamlToJson() {
  try {
    if (!window.jsyaml) throw new Error('A biblioteca YAML não carregou. Atualize a página.');
    const yamlText = document.getElementById('yaml-input').value;
    const json = jsyaml.load(yamlText);
    document.getElementById('json-input').value = JSON.stringify(json, null, 2);
    document.getElementById('yaml-error').textContent = '';
  } catch(e) {
    document.getElementById('yaml-error').textContent = 'Erro: ' + e.message;
  }
}
function jsonToYaml() {
  try {
    if (!window.jsyaml) throw new Error('A biblioteca YAML não carregou. Atualize a página.');
    const jsonText = document.getElementById('json-input').value;
    const obj = JSON.parse(jsonText);
    document.getElementById('yaml-input').value = jsyaml.dump(obj);
    document.getElementById('yaml-error').textContent = '';
  } catch(e) {
    document.getElementById('yaml-error').textContent = 'Erro: ' + e.message;
  }
}
<\/script>
`),

    'html-to-md': wrapHtml('HTML → Markdown', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label>HTML:</label>
  <textarea id="html-in" rows="5" placeholder="<h1>Olá</h1><p>Mundo</p>"></textarea>
  <button onclick="convertToMd()">⬇️ Converter para Markdown</button>
  <label>Markdown:</label>
  <textarea id="md-out" rows="5" readonly placeholder="resultado..."></textarea>
</div>
<script>
function convertToMd() {
  const html = document.getElementById('html-in').value;
  const output = document.getElementById('md-out');
  try {
    if (!window.TurndownService) throw new Error('A biblioteca HTML → Markdown não carregou. Atualize a página.');
    output.value = new TurndownService().turndown(html);
  } catch (err) {
    output.value = 'Erro: ' + err.message;
  }
}
<\/script>
`),

    'seo-check': wrapHtml('SEO & Acessibilidade', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label>Cole seu HTML para análise:</label>
  <textarea id="seo-in" rows="6" placeholder="<html>...</html>"></textarea>
  <button onclick="analisarHtml()">🕵️ Analisar HTML</button>
  <div id="seo-results" style="display:none;background:rgba(0,0,0,0.2);border-radius:8px;padding:16px;font-size:14px;line-height:1.8;">
  </div>
</div>
<script>
function analisarHtml() {
  const html = document.getElementById('seo-in').value;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const results = document.getElementById('seo-results');
  
  let h1 = doc.querySelectorAll('h1').length;
  let imgs = doc.querySelectorAll('img').length;
  let imgsSemAlt = doc.querySelectorAll('img:not([alt])').length;
  let metaDesc = doc.querySelector('meta[name="description"]') ? true : false;
  let text = doc.body.textContent || "";
  let words = text.trim().split(/\\s+/).filter(w => w.length > 0).length;

  let htmlRes = '<h4 style="color:#00d4ff;margin-bottom:10px;">Resultados:</h4>';
  
  htmlRes += '<div style="display:flex;gap:8px;margin-bottom:8px;">';
  htmlRes += h1 === 1 ? '✅ <span>Tag &lt;h1&gt; encontrada.</span>' : '❌ <span style="color:#ef4444;">Falta tag &lt;h1&gt; (ou há mais de uma).</span>';
  htmlRes += '</div>';

  htmlRes += '<div style="display:flex;gap:8px;margin-bottom:8px;">';
  htmlRes += metaDesc ? '✅ <span>Meta description presente.</span>' : '⚠️ <span style="color:#f59e0b;">Falta meta description (SEO).</span>';
  htmlRes += '</div>';

  htmlRes += '<div style="display:flex;gap:8px;margin-bottom:8px;">';
  htmlRes += imgsSemAlt === 0 ? '✅ <span>Todas as imagens têm alt.</span>' : '⚠️ <span style="color:#ef4444;">' + imgsSemAlt + ' imagem(ns) sem atributo alt (Acessibilidade).</span>';
  htmlRes += '</div>';

  htmlRes += '<div style="display:flex;gap:8px;">';
  htmlRes += '📝 <span>Contagem de palavras: ' + words + '</span>';
  htmlRes += '</div>';

  results.innerHTML = htmlRes;
  results.style.display = 'block';
}
<\/script>
`),

    /* === IA & TEXTO === */
    'keyword-extractor': wrapHtml('Extrator de Palavras-chave', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label>Cole o texto (artigo, página, etc.):</label>
  <textarea id="kw-input" rows="6" placeholder="Cole seu texto aqui..."></textarea>
  <button onclick="extractKeywords()">🔑 Extrair Palavras-chave</button>
  <div id="kw-results" style="display:flex;flex-wrap:wrap;gap:8px;min-height:40px;"></div>
</div>
<script>
function extractKeywords() {
  const text = document.getElementById('kw-input').value.toLowerCase();
  const stopWords = ['a','o','e','de','da','do','das','dos','em','um','uma','para','com','por','no','na','nos','nas','se','que','é','como','mas','ao','aos','à','às','the','and','is','in','to','of','for','on','with','as','at','by','an','be','this','that','from','or','it','are','was'];
  const words = text.match(/\\b[a-záàâãéèêíïóôõöúçñ]{3,}\\b/g) || [];
  
  const freq = {};
  words.forEach(w => { if(!stopWords.includes(w)) freq[w] = (freq[w]||0)+1; });
  
  const sorted = Object.entries(freq).sort((a,b) => b[1]-a[1]).slice(0, 15);
  
  const container = document.getElementById('kw-results');
  if(sorted.length === 0) {
    container.innerHTML = '<span style="color:#888;font-size:13px;">Nenhuma palavra-chave encontrada.</span>';
    return;
  }
  
  container.innerHTML = sorted.map(s => 
    '<span style="background:rgba(0,212,255,0.15);color:#00d4ff;border:1px solid rgba(0,212,255,0.3);padding:6px 12px;border-radius:20px;font-size:13px;font-weight:600;cursor:default;">' 
    + s[0] + ' <span style="opacity:0.6;font-size:11px;">(' + s[1] + 'x)</span></span>'
  ).join('');
}
<\/script>
`),

    'web-summarizer': wrapHtml('Resumo de Texto', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label>Cole o texto longo:</label>
  <textarea id="sum-input" rows="6" placeholder="Cole o texto que deseja resumir..."></textarea>
  <button onclick="summarizeText()">📄 Gerar Resumo</button>
  <label>Resumo:</label>
  <textarea id="sum-output" rows="5" readonly placeholder="O resumo aparecerá aqui..."></textarea>
</div>
<script>
function summarizeText() {
  const input = document.getElementById('sum-input').value.trim();
  const output = document.getElementById('sum-output');
  if (!input) { output.value = 'Cole um texto para gerar o resumo.'; return; }
  const sentences = input.match(/[^.!?]+(?:[.!?]+|$)/g) || [input];
  if (sentences.length <= 2) { output.value = input; return; }
  const stopWords = new Set(['a','o','e','de','da','do','das','dos','em','um','uma','para','com','por','no','na','nos','nas','que','é','como','mas','ao','aos','à','às','the','and','is','in','to','of','for','on','with','as','at','by','an','be','this','that','from','or','it','are','was']);
  const words = input.toLocaleLowerCase('pt-BR').match(/\\b[a-záàâãéèêíïóôõöúçñ]{3,}\\b/g) || [];
  const freq = {};
  words.forEach(word => { if (!stopWords.has(word)) freq[word] = (freq[word] || 0) + 1; });
  const scored = sentences.map((sentence, index) => {
    const tokens = sentence.toLocaleLowerCase('pt-BR').match(/\\b[a-záàâãéèêíïóôõöúçñ]{3,}\\b/g) || [];
    const meaningful = tokens.filter(word => !stopWords.has(word));
    const score = meaningful.reduce((sum, word) => sum + (freq[word] || 0), 0) / Math.max(1, meaningful.length);
    return { sentence: sentence.trim(), score, index };
  });
  const count = Math.max(1, Math.min(5, Math.ceil(sentences.length * 0.25)));
  output.value = scored.sort((a, b) => b.score - a.score).slice(0, count).sort((a, b) => a.index - b.index).map(item => item.sentence).join(' ');
}
<\/script>
`),

    'ai-prompt-generator': wrapHtml('Gerador de Prompt IA', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <div>
    <label>Papel (Role):</label>
    <input type="text" id="p-role" placeholder="Ex: Analista de Marketing Sênior">
  </div>
  <div>
    <label>Tarefa (Task):</label>
    <input type="text" id="p-task" placeholder="Ex: Escrever um post para o LinkedIn">
  </div>
  <div>
    <label>Contexto/Detalhes:</label>
    <textarea id="p-context" rows="3" placeholder="Ex: Público B2B, tom profissional, foco em IA..."></textarea>
  </div>
  <button onclick="generatePrompt()">🤖 Gerar Prompt Perfeito</button>
  <label>Resultado:</label>
  <textarea id="p-out" readonly rows="6" placeholder="Seu prompt estruturado aparecerá aqui..."></textarea>
</div>
<script>
function generatePrompt() {
  const role = document.getElementById('p-role').value || '[Papel]';
  const task = document.getElementById('p-task').value || '[Tarefa]';
  const context = document.getElementById('p-context').value || '[Contexto]';
  
  const prompt = 'Atue como um ' + role + '.\\n\\nSua tarefa é: ' + task + '.\\n\\nConsidere o seguinte contexto e restrições:\\n' + context + '\\n\\nForneça uma resposta estruturada, detalhada e pronta para uso.';
  
  document.getElementById('p-out').value = prompt;
}
<\/script>
`),

    /* === DEV TOOLS === */
    'doc-converter': wrapHtml('Conversor de Documentos', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <p style="font-size:13px;color:#b0b8c8;text-align:center;">Converta arquivos <b>.docx</b> para PDF ou <b>.pdf</b> para Word (.docx).</p>
  <label style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:30px;border:2px dashed rgba(0,212,255,0.4);border-radius:12px;background:rgba(7,11,20,0.6);cursor:pointer;transition:0.2s;" id="drop-zone">
    <span style="font-size:2rem;margin-bottom:10px;">📄</span>
    <span style="font-size:14px;color:#00d4ff;font-weight:600;">Clique para selecionar o arquivo</span>
    <span style="font-size:12px;color:#888;margin-top:4px;">(Aceita .docx ou .pdf)</span>
    <input type="file" id="doc-conv-input" accept=".docx, .pdf" style="display:none;">
  </label>
  <div id="doc-conv-status" style="font-size:14px;color:#00d4ff;text-align:center;min-height:20px;font-weight:600;">Aguardando arquivo...</div>
</div>
<script>
const dropZone = document.getElementById('drop-zone');
const fileInput = document.getElementById('doc-conv-input');
const statusDiv = document.getElementById('doc-conv-status');

dropZone.addEventListener('dragover', (e) => { e.preventDefault(); dropZone.style.borderColor = '#00d4ff'; dropZone.style.background = 'rgba(0,212,255,0.1)'; });
dropZone.addEventListener('dragleave', () => { dropZone.style.borderColor = 'rgba(0,212,255,0.4)'; dropZone.style.background = 'rgba(7,11,20,0.6)'; });
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.style.borderColor = 'rgba(0,212,255,0.4)';
  dropZone.style.background = 'rgba(7,11,20,0.6)';
  if (e.dataTransfer.files.length) {
    fileInput.files = e.dataTransfer.files;
    handleFile(e.dataTransfer.files[0]);
  }
});

fileInput.addEventListener('change', (e) => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

async function handleFile(file) {
  if (!file) return;
  const ext = file.name.split('.').pop().toLowerCase();
  statusDiv.textContent = '⏳ Processando ' + file.name + '...';

  try {
    if (ext === 'docx') {
      if (!window.mammoth || !window.html2canvas || !window.jspdf) {
        throw new Error('Uma biblioteca necessária não carregou. Atualize a página e tente novamente.');
      }
      const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = result.value;
      tempDiv.style.cssText = 'padding:40px;font-family:Arial,sans-serif;color:#000;background:#fff;width:800px;position:fixed;left:-10000px;top:0;';
      document.body.appendChild(tempDiv);
      try {
        const canvas = await html2canvas(tempDiv, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
        const jsPDF = window.jspdf.jsPDF;
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const sourcePageHeight = Math.floor(canvas.width * pageHeight / pageWidth);
        let page = 0;
        for (let y = 0; y < canvas.height; y += sourcePageHeight) {
          const sliceHeight = Math.min(sourcePageHeight, canvas.height - y);
          const pageCanvas = document.createElement('canvas');
          pageCanvas.width = canvas.width;
          pageCanvas.height = sliceHeight;
          pageCanvas.getContext('2d').drawImage(canvas, 0, y, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
          if (page > 0) pdf.addPage();
          const image = pageCanvas.toDataURL('image/jpeg', 0.92);
          const renderedHeight = sliceHeight * pageWidth / canvas.width;
          pdf.addImage(image, 'JPEG', 0, 0, pageWidth, renderedHeight, undefined, 'FAST');
          page++;
        }
        pdf.save(file.name.replace(/\.docx$/i, '.pdf'));
      } finally {
        tempDiv.remove();
      }
      statusDiv.innerHTML = '✅ <span style="color:#22c55e;">Word convertido para PDF. Confira a paginação e a formatação do documento.</span>';
      return;
    }

    if (ext === 'pdf') {
      const pdfjsLib = window.pdfjsLib || window['pdfjs-dist/build/pdf'];
      if (!pdfjsLib || !window.docx) {
        throw new Error('PDF.js ou a biblioteca DOCX não carregou. Atualize a página e tente novamente.');
      }
      pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      const { Document, Packer, Paragraph, TextRun } = window.docx;
      const children = [];
      for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
        const page = await pdf.getPage(pageNumber);
        const content = await page.getTextContent();
        const lines = [];
        content.items.forEach(item => {
          const y = item.transform ? Math.round(item.transform[5] / 3) * 3 : 0;
          let line = lines.find(entry => Math.abs(entry.y - y) <= 3);
          if (!line) { line = { y, x: item.transform ? item.transform[4] : 0, parts: [] }; lines.push(line); }
          line.parts.push({ x: item.transform ? item.transform[4] : 0, text: item.str || '' });
        });
        lines.sort((a, b) => b.y - a.y);
        lines.forEach(line => {
          line.parts.sort((a, b) => a.x - b.x);
          const value = line.parts.map(part => part.text).join(' ').trim();
          if (value) children.push(new Paragraph({ children: [new TextRun(value)] }));
        });
        if (pageNumber < pdf.numPages) children.push(new Paragraph({ children: [new TextRun('')], pageBreakBefore: true }));
      }
      const doc = new Document({ sections: [{ children }] });
      const blob = await Packer.toBlob(doc);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name.replace(/\.pdf$/i, '.docx');
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      statusDiv.innerHTML = '✅ <span style="color:#22c55e;">Texto do PDF exportado para Word. A conversão preserva o texto extraível, não o layout original; PDFs digitalizados podem exigir OCR.</span>';
      return;
    }
    throw new Error('Formato não suportado. Selecione um arquivo .docx ou .pdf.');
  } catch (err) {
    statusDiv.textContent = '❌ ' + (err && err.message ? err.message : 'Não foi possível converter o arquivo.');
  }
}
<\/script>
`),

    'excel-to-html': wrapHtml('Excel/CSV para HTML', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <label>Selecione um arquivo .xlsx ou .csv:</label>
  <input type="file" id="excel-input" accept=".xlsx, .xls, .csv" style="padding:10px;border:1px dashed rgba(0,212,255,0.4);border-radius:8px;background:rgba(7,11,20,0.6);color:#e4e7eb;cursor:pointer;">
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
    <button type="button" id="excel-download" style="display:none;">⬇️ Baixar HTML</button>
    <button type="button" id="excel-copy" style="display:none;background:linear-gradient(135deg,#a855f7,#6366f1);">📋 Copiar HTML</button>
  </div>
  <p id="excel-status" style="font-size:12px;color:#b0b8c8;min-height:18px;"></p>
  <div id="excel-preview" style="max-height:300px;overflow:auto;background:#fff;color:#000;border-radius:8px;display:none;"></div>
</div>
<script>
(function(){
  const input = document.getElementById('excel-input');
  const preview = document.getElementById('excel-preview');
  const status = document.getElementById('excel-status');
  const download = document.getElementById('excel-download');
  const copy = document.getElementById('excel-copy');
  let htmlDocument = '';
  input.addEventListener('change', function(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(evt) {
      try {
        if (!window.XLSX) throw new Error('A biblioteca de planilhas não carregou. Atualize a página.');
        const workbook = XLSX.read(new Uint8Array(evt.target.result), { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        if (!firstSheetName) throw new Error('A planilha não contém abas com dados.');
        const worksheet = workbook.Sheets[firstSheetName];
        const tableHtml = XLSX.utils.sheet_to_html(worksheet);
        htmlDocument = '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>' +
          file.name.replace(/[&<>"]/g, '') + '</title><style>body{font-family:Arial,sans-serif;padding:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:6px;text-align:left}</style><body>' +
          tableHtml + '</body></html>';
        preview.innerHTML = tableHtml;
        preview.style.display = 'block';
        const table = preview.querySelector('table');
        if (table) {
          table.style.width = '100%';
          table.style.borderCollapse = 'collapse';
          table.querySelectorAll('td, th').forEach(cell => {
            cell.style.border = '1px solid #ccc';
            cell.style.padding = '6px';
          });
        }
        download.style.display = copy.style.display = 'inline-block';
        status.textContent = '✓ Aba "' + firstSheetName + '" carregada. Você pode baixar ou copiar o HTML.';
      } catch (err) {
        htmlDocument = '';
        preview.style.display = 'none';
        download.style.display = copy.style.display = 'none';
        status.textContent = '❌ ' + err.message;
      }
    };
    reader.onerror = () => { status.textContent = '❌ Não foi possível ler o arquivo.'; };
    reader.readAsArrayBuffer(file);
  });
  download.addEventListener('click', () => {
    if (!htmlDocument) return;
    const url = URL.createObjectURL(new Blob([htmlDocument], { type: 'text/html;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = 'planilha-convertida.html'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  copy.addEventListener('click', async () => {
    if (!htmlDocument) return;
    try { await navigator.clipboard.writeText(htmlDocument); status.textContent = '✓ HTML copiado.'; }
    catch (err) { status.textContent = '❌ O navegador bloqueou a cópia. Use Baixar HTML.'; }
  });
})();
<\/script>
`),

    'email-generator': wrapHtml('Gerador de Email', `
<div style="display:flex;flex-direction:column;gap:16px;">
  <div><label>Para:</label><input type="email" id="em-to" placeholder="destinatario@exemplo.com"></div>
  <div><label>Assunto:</label><input type="text" id="em-sub" placeholder="Reunião de Alinhamento"></div>
  <div><label>Mensagem:</label><textarea id="em-body" rows="4" placeholder="Olá, vamos agendar..."></textarea></div>
  <button onclick="genEmail()">📧 Gerar Link e Copiar</button>
  <textarea id="em-out" readonly rows="3" style="margin-top:10px;"></textarea>
</div>
<script>
async function genEmail() {
  const toInput = document.getElementById('em-to');
  const to = toInput.value.trim();
  const out = document.getElementById('em-out');
  if (to && !toInput.checkValidity()) {
    toInput.reportValidity();
    return;
  }
  const params = new URLSearchParams();
  const subject = document.getElementById('em-sub').value;
  const body = document.getElementById('em-body').value;
  if (subject) params.set('subject', subject);
  if (body) params.set('body', body);
  const link = 'mailto:' + to + (params.toString() ? '?' + params.toString() : '');
  out.value = link;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(link);
    } else {
      out.focus(); out.select();
      if (!document.execCommand('copy')) throw new Error('Cópia bloqueada');
    }
    alert('Link mailto gerado e copiado. Abra-o para iniciar o aplicativo de e-mail.');
  } catch (err) {
    out.focus(); out.select();
    alert('Link gerado. A cópia automática foi bloqueada; copie o texto selecionado.');
  }
}
<\/script>
`),

    'barcode-generator': wrapHtml('Código de Barras', `
<div style="display:flex;flex-direction:column;gap:16px;align-items:center;">
  <div style="width:100%;">
    <label>Valor:</label>
    <input type="text" id="bar-val" value="123456789012" style="margin-bottom:10px;">
    <label>Formato:</label>
    <select id="bar-format">
      <option value="CODE128">CODE128</option>
      <option value="EAN13">EAN-13</option>
      <option value="UPC">UPC</option>
      <option value="CODE39">CODE39</option>
    </select>
  </div>
  <button onclick="genBarcode()">📊 Gerar Código</button>
  <div style="background:#fff;padding:16px;border-radius:8px;margin-top:10px;">
    <svg id="barcode-svg"></svg>
  </div>
</div>
<script>
function genBarcode() {
  try {
    const val = document.getElementById('bar-val').value;
    const fmt = document.getElementById('bar-format').value;
    JsBarcode("#barcode-svg", val, { format: fmt, lineColor: "#000", width: 2, height: 80, displayValue: true });
  } catch(e) {
    alert('Valor inválido para este formato: ' + e.message);
  }
}
genBarcode();
<\/script>
`),

    'image-manipulator': wrapHtml('Manipulador de Imagem', `
<div style="display:flex;flex-direction:column;gap:16px;align-items:center;">
  <input type="file" id="img-manip-input" accept="image/*" style="padding:10px;border:1px dashed rgba(0,212,255,0.4);border-radius:8px;background:rgba(7,11,20,0.6);color:#e4e7eb;cursor:pointer;width:100%;">
  <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;">
    <button onclick="manipImg('rotate')">🔄 Girar 90º</button>
    <button onclick="manipImg('flipH')">↔️ Inverter H</button>
    <button onclick="manipImg('flipV')">↕️ Inverter V</button>
    <button onclick="downloadImg()" style="background:#22c55e;">⬇️ Baixar</button>
  </div>
  <canvas id="img-canvas" style="max-width:100%;border-radius:8px;box-shadow:0 0 20px rgba(0,212,255,0.2);margin-top:10px;"></canvas>
</div>
<script>
let imgObj = new Image();
let angle = 0, flipH = 1, flipV = 1;

document.getElementById('img-manip-input').addEventListener('change', function(e) {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    imgObj.onload = function() { drawCanvas(); };
    imgObj.src = ev.target.result;
  };
  reader.readAsDataURL(file);
});

function drawCanvas() {
  const canvas = document.getElementById('img-canvas');
  const ctx = canvas.getContext('2d');
  
  if(angle % 180 !== 0) {
    canvas.width = imgObj.height;
    canvas.height = imgObj.width;
  } else {
    canvas.width = imgObj.width;
    canvas.height = imgObj.height;
  }
  
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.save();
  ctx.translate(canvas.width/2, canvas.height/2);
  ctx.rotate(angle * Math.PI / 180);
  ctx.scale(flipH, flipV);
  ctx.drawImage(imgObj, -imgObj.width/2, -imgObj.height/2);
  ctx.restore();
}

function manipImg(action) {
  if(!imgObj.src) return;
  if(action === 'rotate') angle = (angle + 90) % 360;
  if(action === 'flipH') flipH *= -1;
  if(action === 'flipV') flipV *= -1;
  drawCanvas();
}

function downloadImg() {
  const canvas = document.getElementById('img-canvas');
  if(!imgObj.src) return;
  const link = document.createElement('a');
  link.download = 'imagem-editada.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
}
<\/script>
`)
};

const genMeta = {
    button: { icon: '🔘', name: 'Button', desc: 'Botão clicável' },
    checkbox: { icon: '☑️', name: 'Checkbox', desc: 'Caixa de marcar' },
    radio: { icon: '🔘', name: 'Radio Button', desc: 'Opção única' },
    email: { icon: '📧', name: 'Email Input', desc: 'Campo de email' },
    color: { icon: '🎨', name: 'Color Input', desc: 'Seletor de cor' },
    datetime: { icon: '📅', name: 'Date & Time', desc: 'Data e hora' },
    file: { icon: '📁', name: 'File Input', desc: 'Upload de arquivo' },
    image: { icon: '🖼️', name: 'Image Input', desc: 'Botão com imagem' },
    number: { icon: '🔢', name: 'Number Input', desc: 'Campo numérico' },
    password: { icon: '🔒', name: 'Password Input', desc: 'Campo de senha' },
    range: { icon: '📊', name: 'Range Input', desc: 'Slider' },
    search: { icon: '🔍', name: 'Search Input', desc: 'Campo de busca' },
    submit: { icon: '📤', name: 'Submit Input', desc: 'Enviar formulário' },
    tel: { icon: '📞', name: 'Telephone', desc: 'Campo de telefone' },
    text: { icon: '📝', name: 'Text Input', desc: 'Campo de texto' },
    textarea: { icon: '📄', name: 'Textarea', desc: 'Área de texto' },
    url: { icon: '🔗', name: 'URL Input', desc: 'Campo de URL' },
    audio: { icon: '🎵', name: 'Audio', desc: 'Upload + Base64' },
    'image-tag': { icon: '🖼️', name: 'Image Tag', desc: 'Upload + Base64' },
    video: { icon: '🎬', name: 'Video', desc: 'Upload + Base64' },
    iframe: { icon: '🪟', name: 'iFrame', desc: 'Página embutida' },
    bdo: { icon: '↔️', name: 'BDO Tag', desc: 'Direção do texto' },
    code: { icon: '💻', name: 'Code Tag', desc: 'Trecho de código' },
    cite: { icon: '📚', name: 'Cite Tag', desc: 'Citação de obra' },
    mark: { icon: '🖍️', name: 'Mark Tag', desc: 'Texto destacado' },
    strong: { icon: '💪', name: 'Strong Tag', desc: 'Texto forte' },
    em: { icon: '✍️', name: 'Emphasize', desc: 'Ênfase em itálico' },
    strikethrough: { icon: '🚫', name: 'Strikethrough', desc: 'Texto riscado' },
    supsub: { icon: '²', name: 'Sup & Sub', desc: 'Sobrescrito/subscrito' },
    underline: { icon: '⬇️', name: 'Underline', desc: 'Texto sublinhado' },
    quote: { icon: '💬', name: 'Quote', desc: 'Citação / blockquote' },
    hyperlink: { icon: '🔗', name: 'Hyperlink', desc: 'Link <a>' },
    list: { icon: '📋', name: 'List Tags', desc: 'ul / ol / li' },
    details: { icon: '📂', name: 'Details', desc: 'Conteúdo colapsável' },
    dialog: { icon: '💬', name: 'Dialog', desc: 'Janela modal nativa' },
    table: { icon: '📊', name: 'Table', desc: 'Tabela com dados' },
    meter: { icon: '📏', name: 'Meter Tag', desc: 'Medida dentro de faixa' },
    progress: { icon: '⏳', name: 'Progress Tag', desc: 'Barra de progresso' },
    'color-palette': { icon: '🎨', name: 'Cores', desc: 'Paleta aleatória' },
    'yaml-json': { icon: '🔄', name: 'YAML ⇄ JSON', desc: 'Conversor de dados' },
    'html-to-md': { icon: '📝', name: 'HTML → MD', desc: 'Converter para Markdown' },
    'seo-check': { icon: '🕵️', name: 'SEO & A11y', desc: 'Analisador HTML' },
    'keyword-extractor': { icon: '🔑', name: 'Palavras-chave', desc: 'Extrator de texto' },
    'web-summarizer': { icon: '📄', name: 'Resumo de Texto', desc: 'Sumarizador de texto' },
    'ai-prompt-generator': { icon: '🤖', name: 'Gerador de Prompt', desc: 'Estruturar prompts IA' },
    'doc-converter': { icon: '📑', name: 'Conversor Docs', desc: 'Word ⇄ PDF' },
    'excel-to-html': { icon: '📊', name: 'Excel/CSV', desc: 'Converter para HTML' },
    'email-generator': { icon: '📧', name: 'Gerador Email', desc: 'Links Mailto' },
    'barcode-generator': { icon: '🛒', name: 'Cód. de Barras', desc: 'Gerador 1D' },
    'image-manipulator': { icon: '🖼️', name: 'Manipular Imagem', desc: 'Girar e Inverter' }
};

const genCategories = [
    { title: '📝 Formulários e Inputs', keys: ['button', 'checkbox', 'radio', 'email', 'color', 'datetime', 'file', 'image', 'number', 'password', 'range', 'search', 'submit', 'tel', 'text', 'textarea', 'url'] },
    { title: '🖼️ Mídia', keys: ['audio', 'image-tag', 'video', 'iframe'] },
    { title: '✍️ Texto e Formatação', keys: ['bdo', 'code', 'cite', 'mark', 'strong', 'em', 'strikethrough', 'supsub', 'underline', 'quote', 'hyperlink', 'list'] },
    { title: '🔧 Interativos', keys: ['details', 'dialog'] },
    { title: '📊 Estrutura e Dados', keys: ['table', 'meter', 'progress'] },
    { title: '🛠️ Ferramentas Extras', keys: ['color-palette', 'yaml-json', 'html-to-md', 'seo-check'] },
    { title: '🤖 IA & Texto', keys: ['keyword-extractor', 'web-summarizer', 'ai-prompt-generator'] },
    { title: '🚀 Dev Tools (Docs & Data)', keys: ['doc-converter', 'excel-to-html', 'email-generator', 'barcode-generator', 'image-manipulator'] }
];

function renderGenerators() {
    const container = document.getElementById('gen-categories');
    container.innerHTML = genCategories.map(cat => `
        <div class="gen-category">
            <h4>${cat.title}</h4>
            <div class="gen-grid">
                ${cat.keys.map(key => {
                    const m = genMeta[key] || { icon: '❓', name: key, desc: '' };
                    return `<button class="gen-card" data-gen="${key}" title="${escapeHtml(m.name)}">
                        <span class="gen-icon">${m.icon}</span>
                        <span class="gen-name">${escapeHtml(m.name)}</span>
                        <span class="gen-desc">${escapeHtml(m.desc)}</span>
                    </button>`;
                }).join('')}
            </div>
        </div>
    `).join('');
    container.querySelectorAll('.gen-card').forEach(card => {
        card.addEventListener('click', () => loadGenerator(card.dataset.gen));
    });
}

function loadGenerator(key) {
    const code = generators[key];
    if (!code) return;
    if (currentLang === 'html' && editor) savedContent.html = editor.getValue();
    savedContent.html = code;
    currentLang = 'html';
    document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.lang-btn[data-lang="html"]').classList.add('active');
    document.getElementById('editor-container').style.display = 'block';
    document.getElementById('generator-container').classList.remove('active');
    document.getElementById('library-container').classList.remove('active');
    document.getElementById('qr-container').classList.remove('active');
    document.getElementById('network-container').classList.remove('active');
    document.getElementById('output').style.display = 'block';
    document.getElementById('console-output').style.display = 'none';
    document.getElementById('qr-output').classList.remove('active');
    document.getElementById('network-output').classList.remove('active');
    document.getElementById('domain-output').style.display = 'none';
    ['save-btn', 'run-btn', 'delete-btn', 'format-btn', 'minify-btn'].forEach(id => {
        document.getElementById(id).style.display = 'inline-block';
    });
    document.getElementById('pane-title').textContent = 'Código';
    document.getElementById('output-title').textContent = 'Resultado';
    if (editor && editor.getModel()) {
        monaco.editor.setModelLanguage(editor.getModel(), 'html');
        editor.setValue(code);
    }
    updateHtmlPreview();
}

if (typeof require !== 'function') {
    document.getElementById('editor-container').innerHTML = '<div class="qr-placeholder" style="padding:24px;color:#fca5a5;">Editor indisponível: não foi possível carregar o Monaco (verifique a conexão). As demais ferramentas continuam funcionando.</div>';
} else {
require.config({ paths: { 'vs': 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min/vs' } });
require(['vs/editor/editor.main'], function () {
    monaco.editor.defineTheme('tech-dark', {
        base: 'vs-dark', inherit: true,
        rules: [
            { token: 'comment', foreground: '5a6478', fontStyle: 'italic' },
            { token: 'keyword', foreground: 'a3e635' },
            { token: 'string', foreground: '22c55e' },
            { token: 'number', foreground: 'bef264' },
            { token: 'tag', foreground: '00d4ff' },
            { token: 'attribute.name', foreground: 'a855f7' },
            { token: 'attribute.value', foreground: '22c55e' },
        ],
        colors: {
            'editor.background': '#0d1220', 'editor.foreground': '#e4e7eb',
            'editorLineNumber.foreground': '#3d4760', 'editorLineNumber.activeForeground': '#A3E635',
            'editor.selectionBackground': '#A3E63533', 'editor.inactiveSelectionBackground': '#A3E6351a',
            'editorCursor.foreground': '#A3E635', 'editor.lineHighlightBackground': '#141a2e',
            'editorIndentGuide.background': '#1e2540', 'editorIndentGuide.activeBackground': '#A3E63555',
            'editorWidget.background': '#141a2e', 'editorWidget.border': '#A3E63555',
        }
    });
    editor = monaco.editor.create(document.getElementById('editor-container'), {
        value: samples.html, language: 'html', theme: 'tech-dark',
        automaticLayout: true, minimap: { enabled: false }, fontSize: 14,
        fontFamily: "'JetBrains Mono', monospace", fontLigatures: true, wordWrap: 'on',
        scrollBeyondLastLine: false, padding: { top: 12, bottom: 12 },
        smoothScrolling: true, cursorBlinking: 'smooth', cursorSmoothCaretAnimation: 'on',
        renderLineHighlight: 'all', roundedSelection: true,
    });
    editor.onDidChangeModelContent(() => {
        if (currentLang === 'html') updateHtmlPreview();
        if (currentLang === 'html' || currentLang === 'python') savedContent[currentLang] = editor.getValue();
    });
    updateHtmlPreview();
});
}

document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        switchMode(btn.dataset.lang);
    });
});

function switchMode(lang) {
    document.body.classList.remove('lab-devtool-open');
    if ((currentLang === 'html' || currentLang === 'python') && editor && editor.getModel()) {
        savedContent[currentLang] = editor.getValue();
    }
    const prev = currentLang;
    currentLang = lang;
    const edEl = document.getElementById('editor-container');
    const genEl = document.getElementById('generator-container');
    const libEl = document.getElementById('library-container');
    const qrEl = document.getElementById('qr-container');
    const netEl = document.getElementById('network-container');
    const image64El = document.getElementById('imagebase64-container');
    const iframe = document.getElementById('output');
    const con = document.getElementById('console-output');
    const qrOut = document.getElementById('qr-output');
    const netOut = document.getElementById('network-output');
    const domOut = document.getElementById('domain-output');
    const saveBtn = document.getElementById('save-btn');
    const runBtn = document.getElementById('run-btn');
    const delBtn = document.getElementById('delete-btn');
    const fmtBtn = document.getElementById('format-btn');
    const minBtn = document.getElementById('minify-btn');
    const title = document.getElementById('pane-title');
    const outputTitle = document.getElementById('output-title');
    
    edEl.style.display = 'none';
    genEl.classList.remove('active');
    libEl.classList.remove('active');
    qrEl.classList.remove('active');
    netEl.classList.remove('active');
    image64El.classList.remove('active');
    document.body.classList.remove('lab-imagebase64-active');
    
    iframe.style.display = 'none';
    con.style.display = 'none';
    qrOut.classList.remove('active');
    netOut.classList.remove('active');
    domOut.style.display = 'none';
    
    [saveBtn, runBtn, delBtn, fmtBtn, minBtn].forEach(b => b.style.display = 'none');
    
    if (lang === 'library') {
        libEl.classList.add('active'); title.textContent = 'Códigos Salvos'; outputTitle.textContent = 'Resultado';
        iframe.style.display = 'block'; renderLibrary(document.getElementById('library-search').value); return;
    }
    if (lang === 'imagebase64') { image64El.classList.add('active'); document.body.classList.add('lab-imagebase64-active'); title.textContent='🖼️ Imagem para Base64'; outputTitle.textContent='Conversão local'; return; }
    if (lang === 'qr') {
        qrEl.classList.add('active'); title.textContent = '📱 Gerador de QR Code'; outputTitle.textContent = '📱 QR Code';
        qrOut.classList.add('active'); generateQR(); return;
    }
    if (lang === 'generator') {
        genEl.classList.add('active'); title.textContent = '🎨 Gerador HTML'; outputTitle.textContent = 'Resultado';
        iframe.style.display = 'block'; return;
    }
    if (lang === 'network') {
        netEl.classList.add('active'); title.textContent = '🌐 Tabela de Redes'; outputTitle.textContent = '📊 Resultado da Análise';
        // Se o domain output estava visível, mantém visível ao trocar de aba, caso contrário mostra o network normal
        if(domOut.style.display === 'none' || !domOut.innerHTML.includes('table')) {
            netOut.classList.add('active');
        } else {
            domOut.style.display = 'flex';
        }
        return;
    }
    
    edEl.style.display = 'block';
    [saveBtn, runBtn, delBtn, fmtBtn, minBtn].forEach(b => b.style.display = 'inline-block');
    title.textContent = 'Código'; outputTitle.textContent = 'Resultado';
    if (editor && editor.getModel()) {
        monaco.editor.setModelLanguage(editor.getModel(), lang === 'html' ? 'html' : 'python');
        editor.setValue(savedContent[lang] || '');
    }
    if (lang === 'html') {
        iframe.style.display = 'block'; updateHtmlPreview();
    } else {
        con.style.display = 'block';
        if (prev !== 'python') con.textContent = '// O resultado aparecerá aqui.\n// Clique em ▶ Executar.';
    }
}

function updateHtmlPreview() { if (!editor) return; document.getElementById('output').srcdoc = editor.getValue(); }

renderGenerators();
updateSavedBadge();
