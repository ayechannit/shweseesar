// Build a CSV file in the browser and download it.
// Every field that needs it is quoted; a UTF-8 BOM keeps Myanmar text readable in Excel.
export const toCsv = (headers, rows) => {
  const esc = (val) => {
    if (val === null || val === undefined) return '';
    const s = String(val);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [headers.map(esc).join(',')];
  rows.forEach(r => lines.push(r.map(esc).join(',')));
  return '﻿' + lines.join('\r\n') + '\r\n';
};

export const saveCsv = (filename, headers, rows) => {
  const blob = new Blob([toCsv(headers, rows)], { type: 'text/csv;charset=utf-8' });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};
