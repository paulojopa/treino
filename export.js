'use strict';
/* Gera um .xlsx de verdade (zip + XML do Office), sem biblioteca externa — funciona offline. */

const XLSX = (() => {
  const enc = new TextEncoder();
  const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc32 = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return ~c >>> 0; };

  function zip(files) {
    const chunks = [], central = [];
    let offset = 0;
    for (const f of files) {
      const name = enc.encode(f.name), data = enc.encode(f.data), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true);
      h.setUint16(10, 0, true); h.setUint16(12, 0x21, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
      chunks.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(14, 0x21, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), name);
      offset += 30 + name.length + data.length;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, offset, true);
    return new Blob([...chunks, ...central, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  const x = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const col = (i) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const BASE = Date.UTC(1899, 11, 30);

  // Célula: string | number | {date: Date|'AAAA-MM-DD', time?: bool} | null
  function cell(v, r, c, header) {
    const ref = col(c) + r;
    if (v == null || v === '') return '';
    if (header) return `<c r="${ref}" t="inlineStr" s="1"><is><t>${x(v)}</t></is></c>`;
    if (typeof v === 'number') return isFinite(v) ? `<c r="${ref}"><v>${v}</v></c>` : '';
    if (typeof v === 'object' && v.date) {
      let ms;
      if (typeof v.date === 'string') { const [y, m, d] = v.date.slice(0, 10).split('-').map(Number); ms = Date.UTC(y, m - 1, d); }
      else { const d = v.date; ms = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()); }
      return `<c r="${ref}" s="${v.time ? 3 : 2}"><v>${(ms - BASE) / 86400000}</v></c>`;
    }
    return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`;
  }

  function sheet({ headers, rows, widths }) {
    const data = [headers, ...rows].map((row, ri) => `<row r="${ri + 1}">${row.map((v, ci) => cell(v, ri + 1, ci, ri === 0)).join('')}</row>`).join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${headers.map((h, i) => `<col min="${i + 1}" max="${i + 1}" width="${(widths && widths[i]) || Math.max(10, h.length + 2)}" customWidth="1"/>`).join('')}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:${col(headers.length - 1)}${rows.length + 1}"/></worksheet>`;
  }

  function build(sheets) {
    const files = [
      { name: '[Content_Types].xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>` },
      { name: '_rels/.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy hh:mm"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="14" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
      ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheet(s) })),
    ];
    return zip(files);
  }
  return { build };
})();

function workbookSheets() {
  const series = [], sessions = [];
  for (const g of HIST_GROUPS) {
    const day = g.day;
    for (const ex of g.exercises) {
      if (ex.cardio) continue;
      for (const e of S.history[ex.id] || []) {
        const when = e.date ? { date: new Date(e.date), time: true } : null;
        const reg = e.registrado ? 'Sim' : 'Não (cópia)';
        const orig = e.source === 'app' ? 'App' : 'Planilha';
        validSets(e).forEach((s, i) => series.push([when, e.week, day, ex.name, i + 1, s.w, s.r, s.t ?? null, reg, orig]));
        sessions.push([when, e.week, day, ex.name, e.raw ?? '', validSets(e).length, topW(e), vol(e) || null, e.dur ?? null, reg, orig, [e.note, e.incomplete ? 'incompleto' : ''].filter(Boolean).join(' · ')]);
      }
    }
  }
  const treinos = S.workouts.map((w) => {
    const st = w.items.filter((i) => !i.cardio);
    const cardio = w.items.find((i) => i.cardio);
    return [{ date: new Date(w.startedAt), time: true }, w.day, Math.round((new Date(w.endedAt) - new Date(w.startedAt)) / 60000), st.length,
      st.reduce((a, i) => a + i.sets.length, 0), Math.round(st.reduce((a, i) => a + vol(i), 0)), cardio ? cardio.minutes ?? null : null];
  });
  const medidas = [...S.measures].sort((a, b) => a.data.localeCompare(b.data))
    .map((m) => [{ date: m.data }, m.peso_kg, m.altura_m, m.ombros_cm, m.peitoral_cm, m.braco_cm, m.cintura_cm, m.coxa_cm, m.obs || '']);
  return [
    { name: 'Séries', headers: ['Data', 'Semana', 'Dia', 'Exercício', 'Série', 'Peso (kg)', 'Reps', 'Tempo da série (s)', 'Registrado', 'Origem'], rows: series, widths: [17, 8, 8, 40, 7, 10, 7, 18, 13, 10] },
    { name: 'Sessões', headers: ['Data', 'Semana', 'Dia', 'Exercício', 'Registro', 'Séries', 'Peso máx (kg)', 'Volume (kg)', 'Tempo do exercício (s)', 'Registrado', 'Origem', 'Obs'], rows: sessions, widths: [17, 8, 8, 40, 26, 7, 13, 12, 21, 13, 10, 18] },
    { name: 'Treinos', headers: ['Data', 'Dia', 'Duração (min)', 'Exercícios', 'Séries', 'Volume (kg)', 'Cardio (min)'], rows: treinos, widths: [17, 8, 14, 11, 8, 12, 13] },
    { name: 'Medidas', headers: ['Data', 'Peso (kg)', 'Altura (m)', 'Ombros (cm)', 'Peitoral (cm)', 'Braço (cm)', 'Cintura (cm)', 'Coxa (cm)', 'Obs'], rows: medidas, widths: [12, 10, 10, 12, 13, 11, 12, 10, 50] },
  ];
}

async function exportXlsx() {
  const blob = XLSX.build(workbookSheets());
  const name = `treino-${todayISO()}.xlsx`;
  const file = new File([blob], name, { type: blob.type });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
