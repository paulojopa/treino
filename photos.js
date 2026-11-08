'use strict';
/* Fotos da avaliação: guardadas no IndexedDB do próprio iPhone (não vão pro backup JSON nem pro Excel). */

const POSES = [
  ['frente', 'Frente'],
  ['costas', 'Costas'],
  ['frente-muque', 'Frente · muque'],
  ['costas-muque', 'Costas · muque'],
];
const poseLabel = (p) => (POSES.find((x) => x[0] === p) || [p, p])[1];

const Photos = (() => {
  let dbp = null;
  const keys = new Set();
  const urls = new Map();
  const db = () => (dbp ||= new Promise((res, rej) => {
    const r = indexedDB.open('treino-fotos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  async function run(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction('photos', mode);
      const req = fn(t.objectStore('photos'));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
      t.onabort = () => rej(t.error || new Error('Sem espaço para salvar a foto'));
    });
  }
  const forget = (k) => { if (urls.has(k)) { URL.revokeObjectURL(urls.get(k)); urls.delete(k); } };
  return {
    has: (k) => keys.has(k),
    async init() {
      try { (await run('readonly', (s) => s.getAllKeys())).forEach((k) => keys.add(k)); } catch {}
      try { navigator.storage?.persist?.(); } catch {}
    },
    async url(k) {
      if (urls.has(k)) return urls.get(k);
      const rec = await run('readonly', (s) => s.get(k));
      if (!rec) return null;
      const u = URL.createObjectURL(rec.blob);
      urls.set(k, u);
      return u;
    },
    async blob(k) { return (await run('readonly', (s) => s.get(k)))?.blob || null; },
    async put(k, blob) { await run('readwrite', (s) => s.put({ blob, savedAt: Date.now() }, k)); forget(k); keys.add(k); },
    async del(k) { await run('readwrite', (s) => s.delete(k)); forget(k); keys.delete(k); },
    async delMeasure(id) { for (const k of [...keys]) if (k.startsWith(id + '|')) await this.del(k); },
    async clear() { try { await run('readwrite', (s) => s.clear()); } catch {} keys.clear(); urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); },
  };
})();

// Reduz pra no máx. 1600px (JPEG) pra não lotar o armazenamento; respeita a rotação da câmera.
async function resizeImage(file, max = 1600) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {
    src = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('imagem inválida')); i.src = URL.createObjectURL(file); });
  }
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement('canvas');
  c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b || file), 'image/jpeg', 0.85));
}

async function hydratePhotos(root) {
  for (const img of root.querySelectorAll('img[data-photo]')) {
    const u = await Photos.url(img.dataset.photo).catch(() => null);
    if (u) img.src = u;
  }
}

function photoSlots(m) {
  return `<div class="ph-grid">${POSES.map(([p, l]) => {
    const key = `${m.id}|${p}`;
    return Photos.has(key)
      ? `<button class="ph has" data-a="ph-view" data-key="${key}"><img data-photo="${key}" alt="${l}"><small>${l}</small></button>`
      : `<label class="ph"><input type="file" accept="image/*" data-in="photo" data-key="${key}" hidden><span>+</span><small>${l}</small></label>`;
  }).join('')}</div>`;
}

/* Visualizador: mostra a mesma pose em todas as avaliações, lado a lado, pra comparar. */
function openViewer(key) {
  closeViewer();
  const [mid, pose] = key.split('|');
  const ms = [...S.measures].sort((a, b) => a.data.localeCompare(b.data)).filter((m) => Photos.has(`${m.id}|${pose}`));
  const el = document.createElement('div');
  el.id = 'viewer';
  el.innerHTML = `
    <div class="vw-top"><b>${esc(poseLabel(pose))}</b><span>${ms.length > 1 ? 'deslize pra comparar' : ''}</span><button class="btn sm" data-a="vw-close">Fechar</button></div>
    <div class="vw-strip ${ms.length > 1 ? 'two' : ''}">${ms.map((m) => {
      const k = `${m.id}|${pose}`;
      return `<figure class="${m.id === mid ? 'cur' : ''}" data-a="vw-pick" data-key="${k}"><img data-photo="${k}"><figcaption>${fmtDay(m.data)}</figcaption></figure>`;
    }).join('')}</div>
    <div class="vw-act">
      <button class="btn" data-a="ph-share">Salvar no Fotos</button>
      <label class="btn">Trocar<input type="file" accept="image/*" data-in="photo" hidden></label>
      <button class="btn danger-t" data-a="ph-del">Apagar</button>
    </div>
    <p class="vw-cur"></p>`;
  document.body.appendChild(el);
  document.body.classList.add('noscroll');
  setViewerKey(key);
  hydratePhotos(el).then(() => el.querySelector('figure.cur')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
}
function setViewerKey(key) {
  const el = document.getElementById('viewer');
  if (!el) return;
  el.dataset.key = key;
  el.querySelectorAll('figure').forEach((f) => f.classList.toggle('cur', f.dataset.key === key));
  el.querySelector('.vw-act input').dataset.key = key;
  const m = S.measures.find((x) => x.id === key.split('|')[0]);
  el.querySelector('.vw-cur').textContent = m ? `Selecionada: ${fmtDay(m.data)}` : '';
}
function closeViewer() { document.getElementById('viewer')?.remove(); document.body.classList.remove('noscroll'); }
const viewerKey = () => document.getElementById('viewer')?.dataset.key;

async function sharePhoto(key) {
  const blob = await Photos.blob(key);
  if (!blob) return;
  const m = S.measures.find((x) => x.id === key.split('|')[0]);
  const name = `avaliacao-${m ? m.data : 'foto'}-${key.split('|')[1]}.jpg`;
  const file = new File([blob], name, { type: 'image/jpeg' });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click();
}
