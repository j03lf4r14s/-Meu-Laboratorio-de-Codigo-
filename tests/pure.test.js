const test = require('node:test');
const assert = require('node:assert/strict');
const { minifyHtmlCode, sanitizeSavedItems, sanitizeSavedItem } = require('../js/lib/pure.js');

test('minificador mantém espaço entre tags inline', () => {
    assert.equal(minifyHtmlCode('<p><b>Preço</b> <i>final</i></p>'), '<p><b>Preço</b> <i>final</i></p>');
});

test('minificador remove espaço entre tags de bloco', () => {
    assert.equal(minifyHtmlCode('<div>\n  <p>a</p>\n  <p>b</p>\n</div>'), '<div><p>a</p><p>b</p></div>');
});

test('minificador preserva conteúdo de pre e textarea', () => {
    assert.equal(minifyHtmlCode('<pre>  x\n  y </pre>  <span>z</span>'), '<pre>  x\n  y </pre> <span>z</span>');
});

test('minificador remove comentários comuns', () => {
    assert.equal(minifyHtmlCode('<div><!-- nota --><p>oi</p></div>'), '<div><p>oi</p></div>');
});

test('sanitize ignora valores que não são objetos', () => {
    assert.deepEqual(sanitizeSavedItems([null, 3, 'x', [], { code: '' }]), []);
});

test('sanitize não aceita título numérico nem código ausente', () => {
    assert.equal(sanitizeSavedItem({ title: 123, code: '' }), null);
    const item = sanitizeSavedItem({ title: 123, code: 'x' });
    assert.equal(item.title, 'Sem título');
});

test('sanitize normaliza linguagem desconhecida e corta títulos longos', () => {
    const item = sanitizeSavedItem({ title: 'a'.repeat(500), lang: 'cobol', code: 'x' });
    assert.equal(item.lang, 'text');
    assert.equal(item.title.length, 200);
});

test('sanitize gera ids únicos em importações repetidas', () => {
    const items = sanitizeSavedItems([{ id: 'a', code: '1' }, { id: 'a', code: '2' }], ['b']);
    assert.equal(items.length, 2);
    assert.notEqual(items[0].id, items[1].id);
    assert.notEqual(items[0].id, 'b');
});

test('sanitize substitui timestamps inválidos', () => {
    const item = sanitizeSavedItem({ code: 'x', createdAt: 'ontem', updatedAt: -5 });
    assert.ok(Number.isFinite(item.createdAt) && item.createdAt > 0);
    assert.ok(Number.isFinite(item.updatedAt) && item.updatedAt > 0);
});
