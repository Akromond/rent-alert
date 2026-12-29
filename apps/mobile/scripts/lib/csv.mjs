// Tiny CSV reader and writer for the translation spreadsheet (quoted cells, CRLF, BOM).
const BOM = String.fromCharCode(0xfeff);

export function parseCsv(text) {
  text = text.replace(new RegExp(`^${BOM}`), '');
  const rows = [];
  let row = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cur); cur = '';
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
    } else cur += ch;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

const cell = (s) => (s == null ? '' : `"${String(s).replace(/"/g, '""')}"`);

/** UTF-8 with BOM and CRLF so Excel opens Twi, Ga and Ewe letters correctly. */
export function writeCsv(rows) {
  return `${BOM}${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`;
}
