import type { ReportResult } from './types';

const campo = (v: unknown) => {
  const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v ?? '');
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV do resultado para Excel brasileiro: separador `;`, decimal com vírgula, BOM UTF-8. */
export function reportToCsv(result: Pick<ReportResult, 'series' | 'data'>): string {
  const linhas = [
    ['Grupo', ...result.series.map((s) => s.label)],
    ...result.data.map((r) => [r.label, ...result.series.map((s) => r[s.key])]),
  ];
  return '﻿' + linhas.map((l) => l.map(campo).join(';')).join('\r\n') + '\r\n';
}

/** Baixa o CSV no navegador. */
export function downloadReportCsv(result: ReportResult, name?: string) {
  const url = URL.createObjectURL(new Blob([reportToCsv(result)], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${(name ?? result.title).replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'relatorio'}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
