import React from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, LabelList, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { cn } from '../cn';
import type { ReportResult, ReportRow } from '../reports/types';
import { formatValue, TailorTable } from './TailorTable';
import { statDelta } from './TailorStat';
import { TailorEmpty } from './TailorEmpty';

/** Escala de cinzas por tokens (tema claro e escuro em `.tailor-chart`). Verde só marca a seleção. */
const SERIES = ['var(--tailor-chart-s1)', 'var(--tailor-chart-s2)', 'var(--tailor-chart-s3)', 'var(--tailor-chart-s4)'];
const VERDE = 'var(--tailor-green)';
const cor = (i: number) => SERIES[i % SERIES.length];

/** Valor no formato do resultado: `currency` sempre em BRL. */
export const formatReportValue = (v: unknown, format: ReportResult['format']) => String(formatValue(v, format, 'pt-BR', 'BRL'));
const curto = (v: number, f: ReportResult['format']) =>
  f === 'currency' ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 }).format(v) : new Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(v);

/** Variação contra o período anterior: seta em texto, sinal e frase. `null` sem base de comparação. */
export function reportVariation(total: number, previous: number | null) {
  const d = previous === null ? null : statDelta(total, previous);
  if (!d) return null;
  const pct = new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(d.ratio).replace('-', '\u2212');
  const text = `${d.direction === 'up' ? '\u25B2' : d.direction === 'down' ? '\u25BC' : '='} ${pct}`;
  return { ...d, text, label: `${text} contra o período anterior` };
}

/** O que o clique em uma barra, fatia ou linha pede ao drill-down. Com uma série só, não há `segment_key`. */
export function drillTarget(result: Pick<ReportResult, 'series'>, rowKey: string, seriesKey?: string): { group_key: string; segment_key?: string } {
  return result.series.length > 1 && seriesKey ? { group_key: rowKey, segment_key: seriesKey } : { group_key: rowKey };
}

export type TailorChartProps = {
  result: ReportResult;
  /** Clique numa barra, fatia, ponto ou linha da tabela: abre a lista de itens. */
  onSelect?: (group_key: string, segment_key?: string) => void;
  /** Altura do gráfico. Padrão 233. */
  height?: number;
  /** Escolha aberta no drill-down: fica verde. */
  selected?: { group_key: string; segment_key?: string } | null;
  /** Título no lugar do `result.title` (ex.: o nome salvo do relatório). */
  heading?: string;
  /** Tabela própria (com drill, Total) no lugar da padrão. */
  table?: React.ReactNode;
  /** Mostra "Ver como tabela" sob o gráfico. Padrão true. */
  showTable?: boolean;
  className?: string;
};

export function TailorChart({ result, onSelect, selected, heading, table, height = 233, showTable = true, className }: TailorChartProps) {
  const { chart, series, data, format, goal } = result;
  const n = series.length;
  const click = (row: ReportRow | undefined, s?: string) => {
    if (!row || !onSelect) return;
    const t = drillTarget(result, row.key, s);
    onSelect(t.group_key, t.segment_key);
  };
  const eixo = { tick: { fontSize: 12, fill: 'var(--tailor-fg-secondary)' }, axisLine: false, tickLine: false } as const;
  const tip = <Tooltip formatter={((v: number) => formatReportValue(v, format)) as never} contentStyle={{ background: 'var(--tailor-bg)', border: '1px solid var(--tailor-border)', borderRadius: 0, boxShadow: 'none', fontSize: 13, color: 'var(--tailor-fg)' }} cursor={{ fill: 'var(--tailor-surface)' }} />;
  const grade = <CartesianGrid stroke="var(--tailor-border)" vertical={false} />;
  const legenda = n > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />;
  const rowOf = (p: unknown) => (p as { payload?: ReportRow })?.payload;
  const metas = (goal ?? []).map((g) => <ReferenceLine key={g.key} y={g.value} stroke="var(--tailor-fg)" strokeDasharray="4 4" label={{ value: 'Meta', fontSize: 11, fill: 'var(--tailor-fg-secondary)' }} />);

  const tabela = table ?? (
    <TailorTable
      caption={result.title}
      rows={data}
      rowKey={(r) => r.key}
      columns={[
        { key: 'label', header: 'Grupo' },
        ...series.map((s) => ({ key: s.key, header: s.label, type: format, align: 'right' as const })),
      ]}
      onRowClick={onSelect ? (r) => onSelect(r.key) : undefined}
    />
  );

  const v = reportVariation(result.total, result.previous_total);
  const cabeca = (
    <header className="tailor-chart__head">
      <div className="tailor-chart__number">
        <span className="tailor-chart__total">{formatReportValue(result.total, format)}</span>
        <span className="tailor-chart__delta">{v ? v.label : 'sem comparação'}</span>
      </div>
      <p className="tailor-chart__title">{heading ?? result.title}</p>
      <p className="tailor-chart__sub">{result.scope}</p>
    </header>
  );
  const cheio = (r: ReportRow, sKey: string, i: number) =>
    selected && selected.group_key === r.key && (n === 1 || !selected.segment_key || selected.segment_key === sKey) ? VERDE : cor(n === 1 ? 0 : i);
  const larguraRotulo = Math.min(233, Math.max(89, Math.max(0, ...data.map((r) => r.label.length)) * 7));

  let corpo: React.ReactNode;
  if (chart === 'number') {
    corpo = goal?.[0] ? <p className="tailor-chart__sub">Meta: {formatReportValue(goal[0].value, format)}</p> : null;
  } else if (!data.length) {
    corpo = <TailorEmpty title="Sem dados neste período" description="Aumente o período ou tire um filtro para ver resultados." />;
  } else if (chart === 'table') {
    corpo = tabela;
  } else {
    const grafico = chart === 'pie' ? (
      <PieChart>
        <Pie data={data} dataKey={series[0].key} nameKey="label" stroke="var(--tailor-bg)" label={(p: { name: string }) => p.name} onClick={(p) => click(rowOf(p))}>
          {data.map((r, i) => <Cell key={r.key} fill={selected?.group_key === r.key ? VERDE : cor(i)} cursor={onSelect ? 'pointer' : undefined} />)}
        </Pie>
        {tip}
      </PieChart>
    ) : chart === 'line' ? (
      <LineChart data={data} margin={{ top: 8, right: 13, left: 0, bottom: 0 }}>
        {grade}<XAxis dataKey="label" {...eixo} minTickGap={13} /><YAxis {...eixo} width={55} tickFormatter={(v: number) => curto(v, format)} />{tip}{legenda}{metas}
        {series.map((s, i) => <Line key={s.key} type="linear" dataKey={s.key} name={s.label} stroke={cor(i)} strokeWidth={2} dot={(p: { cx: number; cy: number; payload: ReportRow; index: number }) => <circle key={p.index} cx={p.cx} cy={p.cy} r={4} fill={cheio(p.payload, s.key, i)} stroke="var(--tailor-fg)" strokeWidth={1} cursor="pointer" onClick={() => click(p.payload, s.key)} />} activeDot={{ r: 5, onClick: (_: unknown, e: unknown) => click(rowOf(e), s.key) }} />)}
      </LineChart>
    ) : (
      <BarChart data={data} layout={chart === 'bar' ? 'vertical' : 'horizontal'} margin={{ top: 8, right: chart === 'bar' ? 55 : 13, left: 0, bottom: 0 }}>
        {grade}
        {chart === 'bar'
          ? <><XAxis type="number" {...eixo} tickFormatter={(v: number) => curto(v, format)} /><YAxis type="category" dataKey="label" {...eixo} width={larguraRotulo} interval={0} /></>
          : <><XAxis dataKey="label" {...eixo} interval={0} tickFormatter={(v: string) => (v.length > 12 ? `${v.slice(0, 11)}…` : v)} /><YAxis {...eixo} width={55} tickFormatter={(v: number) => curto(v, format)} /></>}
        {tip}{legenda}{metas}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} fill={cor(i)} maxBarSize={34} cursor={onSelect ? 'pointer' : undefined} onClick={(p) => click(rowOf(p), s.key)}>
            {data.map((r) => <Cell key={r.key} fill={cheio(r, s.key, i)} />)}
            {chart === 'bar' && n === 1 && <LabelList dataKey={s.key} position="right" formatter={((x: number) => curto(x, format)) as never} fill="var(--tailor-fg)" fontSize={12} />}
          </Bar>
        ))}
      </BarChart>
    );
    corpo = (
      <>
        <div className="tailor-chart__plot" role="img" aria-label={result.title} style={{ height: chart === 'bar' ? Math.max(height, data.length * 34 + 34) : height }}>
          <ResponsiveContainer width="100%" height="100%">{grafico}</ResponsiveContainer>
        </div>
        {result.truncated && <p className="tailor-chart__note">Mostrando os 50 primeiros grupos.</p>}
        {showTable && <details className="tailor-chart__alt"><summary>Ver como tabela</summary>{tabela}</details>}
      </>
    );
  }

  return <div className={cn('tailor-chart', className)}>{cabeca}{corpo}</div>;
}
