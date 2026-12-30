# Meu Laboratório de Código

Um laboratório de código que roda no navegador, sem servidor e sem instalação: editores HTML e Python, geradores, ferramentas de rede e um conjunto de ferramentas para programadores.

## Como usar

Opção mais simples: abrir `index.html` no navegador.

Para evitar restrições de alguns navegadores com `file://`, rode um servidor local:

```bash
npm run serve        # http://localhost:8000
```

> Algumas funções usam bibliotecas via CDN (Monaco, Pyodide, jsPDF, etc.). Sem internet, o editor exibe uma mensagem e as ferramentas que não dependem de CDN continuam funcionando.

## Ferramentas

**Programação:** Editor HTML (com formatação e minificação), Editor Python (Pyodide), Geradores de elementos HTML.

**Redes:** Analisador de IPv4/CIDR, conversor de domínio para IP (DNS-over-HTTPS), diagnóstico de ping e traceroute via Globalping.

**Utilitários:** Imagem para Base64, QR Code, Meus projetos (biblioteca local com importar/exportar).

**Dev Web** (novo):

| Ferramenta | O que faz |
| --- | --- |
| Testador de Regex | Expressões JavaScript com destaque, grupos de captura, substituição e presets (e-mail, CPF, CEP, IPv4…). |
| Laboratório CSS | Gera CSS de flexbox, grid, sombra (`box-shadow`) e gradiente, com prévia ao vivo. |
| Meta tags e SEO | Gera o `<head>` com SEO, Open Graph e Twitter Card, e mostra a prévia do resultado de busca. |
| Unicode e entidades | Code points, bytes UTF-8, entidades HTML, decodificador e tabela ASCII. |
| Cores e contraste | Converte HEX/RGB/HSL e calcula a razão de contraste WCAG (AA/AAA). |

## Estrutura

```
index.html            Estrutura da página (markup e carregamento dos scripts)
css/
  app.css             Estilos base e tema
  devtools.css        Estilos das ferramentas Dev Web
js/
  lib/pure.js         Funções puras (minificador, saneamento de dados salvos) — testáveis no Node
  app.js              Editores, geradores, QR, Base64, rede e biblioteca
  controller.js       Navegação, favoritos, histórico e configurações
  workspace.js        Controles do editor HTML (divisória e fonte)
  image-base64.js     Conversor de imagem para Base64
  devtools/
    core.js           Registro das ferramentas Dev Web e utilitários compartilhados
    regex.js, css-lab.js, meta.js, unicode.js, color.js
tests/pure.test.js    Testes unitários
icons/lab-icon.svg    Ícone
manifest.webmanifest Manifesto PWA
```

Os scripts são carregados nesta ordem em `index.html`: `pure.js` → `app.js` → `controller.js` → `workspace.js` → `image-base64.js` → `devtools/*`. `controller.js` depende de funções de `app.js`, então a ordem importa.

## Como adicionar uma ferramenta Dev Web

1. Crie `js/devtools/minha-tool.js`:

   ```js
   window.LabDevTools.register({
       id: 'minhaTool',
       title: 'Minha ferramenta',
       render(panel, { el, copyText }) {
           panel.innerHTML = '<div class="dt-wrap">…</div>';
       }
   });
   ```

2. Adicione o script em `index.html`, depois de `devtools/core.js`.
3. Adicione um botão de navegação (`data-view="minhaTool"`) e um cartão (`data-tool="minhaTool"`) em `index.html`.
4. Adicione o nome em `names` dentro de `js/controller.js`.

O painel é criado na primeira vez que a ferramenta é aberta.

## Dados locais

Tudo fica no `localStorage` do navegador. Chaves usadas:

| Chave | Conteúdo |
| --- | --- |
| `lab_code_saved_v1` | Códigos salvos (Meus projetos) |
| `lab_ui_favorites_v1`, `lab_ui_recent_v1`, `lab_ui_prefs_v1` | Favoritos, histórico e preferências |
| `lab_html_split_width`, `lab_html_font_size`, `lab_sidebar_collapsed_v1` | Layout do editor e do menu |

O limite típico do `localStorage` é de cerca de 5 MB. Ao salvar mais que isso, o app pede confirmação ou avisa do erro. Itens importados são validados e os inválidos são descartados.

## Testes

```bash
npm test     # testes unitários (Node 18+, sem dependências)
npm run check  # verifica a sintaxe de todos os scripts
```

## Licença

Sem licença definida ainda.
