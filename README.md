# App de Treino (PWA)

HTML/CSS/JS puro, sem build. Arquivos: `index.html`, `styles.css`, `app.js` (lógica), `program.js` (plano atual em `PROGRAM`; plano anterior em `ARCHIVE`, só para o histórico), `seed.js` (dados iniciais: histórico exportado do iPhone em 22/12/2026), `photos.js` (fotos da avaliação, IndexedDB), `export.js` (planilha .xlsx), `sw.js`, `manifest.webmanifest`, `icons/`.

## Publicar (precisa de HTTPS)
Qualquer hospedagem estática serve. Ex.: GitHub Pages ou arrastar a pasta em https://app.netlify.com/drop.
No iPhone: abrir a URL no Safari → Compartilhar → "Adicionar à Tela de Início".

## Testar localmente
    python3 -m http.server 8000   # e abrir http://localhost:8000

## Atualizar
Depois de mudar arquivos, troque o número de `CACHE` em `sw.js` (hoje `treino-v3`). O app pega a versão nova na abertura seguinte.
Os dados ficam no `localStorage` do iPhone. Use Ajustes → Exportar backup de vez em quando.
