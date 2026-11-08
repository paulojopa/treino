# App de Treino (PWA)

HTML/CSS/JS puro, sem build. Arquivos: `index.html`, `styles.css`, `app.js` (lógica), `program.js` (plano: séries, reps, descanso, incremento), `seed.js` (histórico inicial), `photos.js` (fotos da avaliação, IndexedDB), `export.js` (planilha .xlsx), `sw.js`, `manifest.webmanifest`, `icons/`.

## Publicar (precisa de HTTPS)
Qualquer hospedagem estática serve. Ex.: GitHub Pages ou arrastar a pasta em https://app.netlify.com/drop.
No iPhone: abrir a URL no Safari → Compartilhar → "Adicionar à Tela de Início".

## Testar localmente
    python3 -m http.server 8000   # e abrir http://localhost:8000

## Atualizar
Depois de mudar arquivos, troque `CACHE = 'treino-v1'` em `sw.js` (ex.: `v2`). O app pega a versão nova na abertura seguinte.
Os dados ficam no `localStorage` do iPhone. Use Ajustes → Exportar backup de vez em quando.
