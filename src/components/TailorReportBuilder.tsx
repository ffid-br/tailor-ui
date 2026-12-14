import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '../cn';
import type {
  DateGrain, ReportBuilderApi, ReportChartType, ReportDateField, ReportDefinition, ReportDimension, ReportEntity, ReportFields,
  ReportFilter, ReportItems, ReportRow, ReportPreset, ReportResult, ReportVisibility, SavedReport,
} from '../reports/types';
import { downloadReportCsv } from '../reports/csv';
import { TailorButton } from './TailorButton';
import { TailorChart, formatReportValue } from './TailorChart';
import { TailorEmpty } from './TailorEmpty';
import { TailorField } from './TailorField';
import { TailorSkeleton } from './TailorSkeleton';
import { TailorTable } from './TailorTable';

export type TailorReportBuilderProps = {
  api: ReportBuilderApi;
  /** Relatório salvo (edita: salva com `update`) ou só uma definição (novo, já preenchido). */
  initial?: SavedReport | ReportDefinition;
  onSaved?: (r: SavedReport) => void;
  /** Mostra "Criar com IA" (precisa de `api.draft`). */
  aiEnabled?: boolean;
};

const ENTIDADES: Record<ReportEntity, string> = { deals: 'Negócios', activities: 'Atividades', leads: 'Leads' };
const PERIODOS: Record<ReportPreset | 'custom', string> = {
  today: 'Hoje', last_7d: 'Últimos 7 dias', last_30d: 'Últimos 30 dias', this_month: 'Este mês', last_month: 'Mês passado',
  this_quarter: 'Este trimestre', this_year: 'Este ano', custom: 'Personalizado',
};
const GRAOS: Record<DateGrain, string> = { day: 'Dia', week: 'Semana', month: 'Mês', quarter: 'Trimestre' };
const GRAFICOS: Record<ReportChartType, string> = { column: 'Colunas', bar: 'Barras', line: 'Linha', pie: 'Pizza', number: 'Número', table: 'Tabela' };
const MAX_FILTROS = 10;
const SINGULAR: Record<ReportEntity, [string, string]> = { deals: ['negócio', 'negócios'], activities: ['atividade', 'atividades'], leads: ['lead', 'leads'] };
const CAMPOS_DATA: Record<ReportDateField, string> = { created_at: 'Criado em', won_at: 'Ganho em', lost_at: 'Perdido em', due_at: 'Vence em' };
const DATAS_POR_ENTIDADE: Record<ReportEntity, ReportDateField[]> = { deals: ['created_at', 'won_at', 'lost_at'], activities: ['created_at', 'due_at'], leads: ['created_at'] };
const ICONES: Record<ReportChartType, React.ReactNode> = {
  column: <path d="M3 13V7M8 13V3M13 13V9" />,
  bar: <path d="M3 3h6M3 8h10M3 13h4" />,
  line: <path d="M2 12l4-5 3 3 5-7" />,
  pie: <><circle cx="8" cy="8" r="6" /><path d="M8 8V2M8 8l5 3" /></>,
  number: <path d="M6 2L5 14M11 2l-1 12M2 6h12M1.5 10h12" />,
  table: <><rect x="2" y="3" width="12" height="10" /><path d="M2 7h12M7 7v6" /></>,
};
const Icone = ({ children }: { children: React.ReactNode }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">{children}</svg>
);

export const novaDefinicao = (entity: ReportEntity = 'deals'): ReportDefinition => ({
  entity, measure: { op: 'count' }, filters: [], period: { preset: 'last_30d' }, compare_previous: false, chart: 'number',
});

/** Frase para o erro de uma chamada (400/422/402). Aceita erro de fetch (`status`) e de axios (`response.status`). */
export function reportErrorMessage(e: unknown): string {
  const x = e as { status?: number; code?: string; response?: { status?: number; data?: { code?: string } } };
  // Erro do axios traz code próprio (ERR_BAD_REQUEST): o código da API vem no corpo.
  if (x?.response?.data?.code === 'DRAFT_UNAVAILABLE' || x?.code === 'DRAFT_UNAVAILABLE') return 'A IA não conseguiu montar esse relatório agora. Monte pelos campos ou tente de novo com outra frase.';
  switch (x?.status ?? x?.response?.status) {
    case 402: return 'Sem créditos para usar a IA';
    case 422: return 'Relatório pesado demais: diminua o período ou tire um agrupamento';
    case 400: return 'Esse relatório não é válido: confira o agrupamento, a separação e os filtros';
    default: return 'Não foi possível gerar agora. Tente de novo.';
  }
}

const medidaKey = (m: ReportDefinition['measure']) => (m.op === 'count' ? 'count' : `${m.op}:${m.field}`);
const ehSalvo = (x: SavedReport | ReportDefinition | undefined): x is SavedReport => !!x && 'definition' in x;

/** Data do item em dd/mm/aaaa no fuso de São Paulo; texto que não é data passa como veio. */
export function dataCurta(v: string): string {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

export function TailorReportBuilder({ api, initial, onSaved, aiEnabled }: TailorReportBuilderProps) {
  const salvo = ehSalvo(initial) ? initial : undefined;
  const [def, setDef] = useState<ReportDefinition>(() => (salvo ? salvo.definition : (initial as ReportDefinition | undefined) ?? novaDefinicao()));
  const [name, setName] = useState(salvo?.name ?? '');
  const [visibility, setVisibility] = useState<ReportVisibility>(salvo?.visibility ?? 'private');
  const [fields, setFields] = useState<ReportFields | null>(null);
  const [result, setResult] = useState<ReportResult | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drill, setDrill] = useState<{ grupo?: string; label: string; data: ReportItems | null; error?: string } | null>(null);
  const [aiText, setAiText] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiNote, setAiNote] = useState<{ ok: boolean; text: string } | null>(null);
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const seq = useRef(0);
  // Tipo escolhido à mão (ou vindo salvo/IA): o padrão automático não mexe mais nele.
  const manual = useRef(def.chart !== 'number');
  const [sel, setSel] = useState<{ group_key: string; segment_key?: string } | null>(null);

  useEffect(() => { api.fields().then(setFields).catch(() => setError('Não foi possível carregar os campos. Tente de novo.')); }, [api]);

  // Prévia ao vivo: roda 400 ms depois da última mudança; resposta velha é descartada.
  useEffect(() => {
    const id = ++seq.current;
    setRunning(true);
    const t = setTimeout(() => {
      api.run(def)
        .then((r) => { if (id === seq.current) { setResult(r); setError(null); } })
        .catch((e) => { if (id === seq.current) { setResult(null); setError(reportErrorMessage(e)); } })
        .finally(() => { if (id === seq.current) setRunning(false); });
    }, 400);
    return () => clearTimeout(t);
  }, [api, def]);
  useEffect(() => { setDrill(null); setSel(null); }, [def]);
  useEffect(() => {
    if (!drill) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setDrill(null); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [drill]);

  const set = (p: Partial<ReportDefinition>) => setDef((d) => ({ ...d, ...p }));
  const ent = fields?.entities[def.entity];
  const dims = ent?.dimensions ?? [];
  const filtrosDims = dims.filter((d) => d.key !== 'date');
  const medidas = ent?.measures?.length ? ent.measures : [{ op: 'count' as const, label: 'Quantidade' }];
  const presets = def.entity === 'deals' ? ent?.presets ?? [] : [];
  const presetAtual = presets.find((p) => p.patch.measure && medidaKey(p.patch.measure) === medidaKey(def.measure) && p.patch.date_field === def.date_field);
  const medirValue = presetAtual ? `preset:${presetAtual.key}` : medidaKey(def.measure);
  const medirPor = (v: string) => {
    const p = presets.find((x) => `preset:${x.key}` === v);
    set(p ? p.patch : { measure: medidas.find((m) => medidaKey(m) === v) ?? { op: 'count' }, date_field: undefined });
  };
  const semSegmento = def.chart === 'pie' || def.chart === 'number';
  const campoData = def.date_field ?? 'created_at';
  const mostraMeta = def.entity === 'deals' && def.filters.some((f) => f.dimension === 'status' && f.op === 'in' && f.values.includes('won'))
    && (def.group_by?.dimension === 'owner' || (def.group_by?.dimension === 'date' && def.group_by.grain === 'month'));

  // Número não agrupa e os outros gráficos exigem agrupamento: o tipo acompanha o "Agrupar por".
  const grupo = (campo: 'group_by' | 'segment_by', dimension: string) => {
    if (!dimension) {
      if (campo === 'group_by') { const { group_by: _g, segment_by: _s, ...semGrupo } = def; manual.current = false; setDef({ ...semGrupo, chart: 'number' }); return; }
      const { segment_by: _s, ...semSeg } = def; setDef(semSeg); return;
    }
    const valor = dimension === 'date' ? { dimension, grain: 'month' as DateGrain } : { dimension: dimension as ReportDimension };
    setDef({ ...def, [campo]: valor, ...(campo === 'group_by' && (def.chart === 'number' || !manual.current) && def.chart !== 'table' ? { chart: dimension === 'date' ? 'line' : 'bar' } : {}) } as ReportDefinition);
  };
  const grao = (campo: 'group_by' | 'segment_by', grain: DateGrain) => set({ [campo]: { dimension: 'date', grain } });
  const filtro = (i: number, p: Partial<ReportFilter>) => set({ filters: def.filters.map((f, j) => (j === i ? { ...f, ...p } : f)) });
  const periodo = (p: string) => set({ period: p === 'custom' ? { preset: 'custom', from: '', to: '' } : { preset: p as ReportPreset } });
  const trocaGrafico = (chart: ReportChartType) => {
    manual.current = true;
    const { segment_by: _s, group_by: _g, ...semGrupo } = def;
    const { segment_by: _s2, ...semSeg } = def;
    setDef({ ...(chart === 'number' ? semGrupo : chart === 'pie' ? semSeg : def), chart });
  };

  const seletorGrupo = (campo: 'group_by' | 'segment_by', rotulo: string, vazio: string, excluir?: string, desligado?: boolean, motivo?: string) => {
    const g = def[campo];
    return (
      <>
        <TailorField label={rotulo} className="tailor-rb__inline">
          <select value={g?.dimension ?? ''} disabled={desligado} title={desligado ? motivo : undefined} onChange={(e) => grupo(campo, e.target.value)}>
            <option value="">{vazio}</option>
            {dims.filter((d) => d.key !== excluir).map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
          </select>
        </TailorField>
        {g?.dimension === 'date' && (
          <TailorField label="Grão" className="tailor-rb__inline">
            <select value={g.grain ?? 'month'} onChange={(e) => grao(campo, e.target.value as DateGrain)}>
              {Object.entries(GRAOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </TailorField>
        )}
      </>
    );
  };

  const abrir = (group_key: string, segment_key?: string) => {
    const linha = result?.data.find((r) => r.key === group_key);
    setSel({ group_key, segment_key });
    setDrill({ grupo: linha?.label ?? group_key, label: [linha?.label ?? group_key, segment_key && result?.series.find((s) => s.key === segment_key)?.label].filter(Boolean).join(' · '), data: null });
    api.items(def, group_key, segment_key)
      .then((data) => setDrill((d) => d && { ...d, data }))
      .catch((e) => setDrill((d) => d && { ...d, error: reportErrorMessage(e) }));
  };

  const criarComIa = async () => {
    if (!api.draft || !aiText.trim()) return;
    setAiBusy(true); setAiNote(null);
    try {
      const r = await api.draft(aiText.trim());
      manual.current = r.definition.chart !== 'number';
      setDef(r.definition);
      setAiNote({ ok: true, text: r.explanation });
    } catch (e) { setAiNote({ ok: false, text: reportErrorMessage(e) }); }
    setAiBusy(false);
  };

  const salvar = async () => {
    setSaving(true); setSaveMsg(null);
    try {
      const input = { name: name.trim(), definition: def, visibility, on_dashboard: salvo?.on_dashboard };
      const r = salvo ? await api.update(salvo.id, input) : await api.save(input);
      setSaveMsg({ ok: true, text: 'Relatório salvo' });
      onSaved?.(r);
    } catch (e) { setSaveMsg({ ok: false, text: reportErrorMessage(e) }); }
    setSaving(false);
  };

  const [singular, plural] = SINGULAR[def.entity];
  const colunas = result ? [
    { key: 'label', header: 'Grupo', total: 'Total' },
    ...result.series.map((s) => ({
      key: s.key, header: s.label, type: result.format, align: 'right' as const,
      total: (rs: ReportRow[]) => rs.reduce((t, r) => t + (Number(r[s.key]) || 0), 0),
      cell: (r: ReportRow) => <button type="button" className="tailor-rb__cell" onClick={(e) => { e.stopPropagation(); abrir(r.key, result.series.length > 1 ? s.key : undefined); }}>{formatReportValue(r[s.key], result.format)}</button>,
    })),
    ...(result.series.length > 1 ? [{ key: 'total', header: 'Total', type: result.format, align: 'right' as const, value: (r: ReportRow) => result.series.reduce((t, x) => t + (Number(r[x.key]) || 0), 0), total: (rs: ReportRow[]) => rs.reduce((t, r) => t + result.series.reduce((u, x) => u + (Number(r[x.key]) || 0), 0), 0) }] : []),
  ] : [];

  const tabelaDados = (r: ReportResult) => <TailorTable caption="Dados do relatório" rows={r.data} rowKey={(x) => x.key} columns={colunas} onRowClick={(x) => abrir(x.key)} />;
  const prévia = error ? <TailorEmpty title={error} action={{ label: 'Tentar de novo', onClick: () => set({}) }} />
    : !result ? <TailorSkeleton shape="block" height="233px" label="Montando a prévia" />
    : (
      <div aria-busy={running || undefined} className={cn('tailor-rb__preview', running && 'tailor-rb__stale')}>
        <TailorChart result={result} selected={drill ? sel : null} onSelect={abrir} height={321} showTable={false}
          table={result.data.length > 0 ? tabelaDados(result) : undefined} />
        {result.chart !== 'number' && result.chart !== 'table' && result.data.length > 0 && tabelaDados(result)}
      </div>
    );

  const entidades = fields ? (Object.keys(fields.entities) as ReportEntity[]) : [];

  return (
    <section className="tailor-rb" aria-label="Montar relatório">
      <header className="tailor-rb__top">
        <div className="tailor-rb__top-main">
          <input type="text" className="tailor-rb__name" aria-label="Nome do relatório" placeholder="Relatório sem nome" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          {aiEnabled && api.draft && (
            <form className="tailor-rb__ai" onSubmit={(e) => { e.preventDefault(); void criarComIa(); }}>
              <input type="text" aria-label="Criar com IA" placeholder="Criar com IA: diga o que quer ver, como vendas por corretor neste mês" value={aiText} onChange={(e) => setAiText(e.target.value)} />
              <TailorButton type="submit" variant="secondary" size="sm" loading={aiBusy} loadingText="Criando" disabled={!aiText.trim()}>Criar</TailorButton>
            </form>
          )}
          {aiNote && <p role={aiNote.ok ? 'status' : 'alert'} className={cn('tailor-rb__note', !aiNote.ok && 'tailor-rb__note--error')}>{aiNote.text}</p>}
        </div>
        <div className="tailor-rb__top-side">
          <select aria-label="Quem vê" value={visibility} onChange={(e) => setVisibility(e.target.value as ReportVisibility)}>
            <option value="private">Só eu</option><option value="account">Toda a conta</option>
          </select>
          {result && !error && <TailorButton variant="secondary" onClick={() => downloadReportCsv(result, name || undefined)}>Exportar CSV</TailorButton>}
          <TailorButton loading={saving} loadingText="Salvando" disabled={!name.trim() || !!error} onClick={() => void salvar()}>Salvar</TailorButton>
        </div>
        {saveMsg && <p role={saveMsg.ok ? 'status' : 'alert'} className={cn('tailor-rb__note', !saveMsg.ok && 'tailor-rb__note--error')}>{saveMsg.text}</p>}
      </header>

      <div className="tailor-rb__body">
        <aside className="tailor-rb__side" aria-label="Filtros">
          <button type="button" className="tailor-rb__toggle" aria-expanded={filtrosAbertos} aria-controls="tailor-rb-filtros" onClick={() => setFiltrosAbertos((v) => !v)}>Filtros</button>
          <div id="tailor-rb-filtros" className="tailor-rb__controls" data-open={filtrosAbertos}>
            <p className="tailor-rb__heading">Filtros</p>
            {!fields ? <TailorSkeleton shape="text" lines={8} label="Carregando os campos" /> : (
              <>
                <div role="tablist" aria-label="O que ver" className="tailor-rb__tabs">
                  {entidades.map((k) => (
                    <button key={k} type="button" role="tab" aria-selected={def.entity === k}
                      onClick={() => def.entity !== k && setDef({ ...novaDefinicao(k), period: def.period, compare_previous: def.compare_previous })}>{ENTIDADES[k]}</button>
                  ))}
                </div>

                <TailorField label="Data">
                  <select value={campoData} onChange={(e) => set({ date_field: e.target.value as ReportDateField })}>
                    {DATAS_POR_ENTIDADE[def.entity].map((k) => <option key={k} value={k}>{CAMPOS_DATA[k]}</option>)}
                  </select>
                </TailorField>
                <TailorField label="Período">
                  <select value={def.period.preset} onChange={(e) => periodo(e.target.value)}>
                    {Object.entries(PERIODOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </TailorField>
                {def.period.preset === 'custom' && (
                  <div className="tailor-rb__pair">
                    <TailorField label="De"><input type="date" value={def.period.from} onChange={(e) => set({ period: { preset: 'custom', from: e.target.value, to: (def.period as { to: string }).to } })} /></TailorField>
                    <TailorField label="Até"><input type="date" value={def.period.to} onChange={(e) => set({ period: { preset: 'custom', from: (def.period as { from: string }).from, to: e.target.value } })} /></TailorField>
                  </div>
                )}

                {def.filters.map((f, i) => {
                  const opts = dims.find((d) => d.key === f.dimension)?.options;
                  return (
                    <div key={i} className="tailor-rb__filter">
                      <select aria-label="Filtrar por" value={f.dimension} onChange={(e) => filtro(i, { dimension: e.target.value as ReportFilter['dimension'], values: [] })}>
                        {filtrosDims.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}
                      </select>
                      <select aria-label="Condição" value={f.op} onChange={(e) => filtro(i, { op: e.target.value as ReportFilter['op'] })}>
                        <option value="in">é</option><option value="not_in">não é</option>
                      </select>
                      <button type="button" className="tailor-rb__x" aria-label="Remover condição" title="Remover condição" onClick={() => set({ filters: def.filters.filter((_, j) => j !== i) })}>
                        <Icone><path d="M3 3l10 10M13 3L3 13" /></Icone>
                      </button>
                      {opts ? (
                        <select multiple size={Math.min(4, opts.length)} aria-label="Valores" value={f.values} onChange={(e) => filtro(i, { values: Array.from(e.target.selectedOptions, (o) => o.value) })}>
                          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                      ) : (
                        <input type="text" aria-label="Valores, separados por vírgula" defaultValue={f.values.join(', ')} onChange={(e) => filtro(i, { values: e.target.value.split(',').map((v) => v.trim()).filter(Boolean).slice(0, 50) })} />
                      )}
                    </div>
                  );
                })}
                <TailorButton variant="secondary" size="sm" disabled={def.filters.length >= MAX_FILTROS || !filtrosDims.length}
                  onClick={() => set({ filters: [...def.filters, { dimension: filtrosDims[0].key as ReportFilter['dimension'], op: 'in', values: [] }] })}>
                  + Adicionar condição
                </TailorButton>
              </>
            )}
          </div>
        </aside>

        <div className="tailor-rb__main">
          {fields && (
            <div className="tailor-rb__builder">
              <div role="group" aria-label="Tipo de gráfico" className="tailor-rb__types">
                {(Object.keys(GRAFICOS) as ReportChartType[]).map((k) => (
                  <button key={k} type="button" aria-pressed={def.chart === k} aria-label={GRAFICOS[k]} title={GRAFICOS[k]}
                    onClick={() => trocaGrafico(k)}>
                    <Icone>{ICONES[k]}</Icone>
                  </button>
                ))}
              </div>
              <TailorField label="Medir por" className="tailor-rb__inline">
                <select value={medirValue} onChange={(e) => medirPor(e.target.value)}>
                  {presets.map((p) => <option key={p.key} value={`preset:${p.key}`}>{p.label}</option>)}
                  {medidas.map((m) => <option key={medidaKey(m)} value={medidaKey(m)}>{m.label}</option>)}
                </select>
              </TailorField>
              {seletorGrupo('group_by', 'Ver por', 'Nada (um número só)', def.segment_by?.dimension)}
              {seletorGrupo('segment_by', 'Segmentar por', 'Não segmentar', def.group_by?.dimension, semSegmento || !def.group_by,
                !def.group_by ? 'Escolha o "Ver por" para segmentar' : def.chart === 'pie' ? 'Pizza não segmenta' : 'Número não segmenta')}
              <label className="tailor-rb__check"><input type="checkbox" checked={def.compare_previous} onChange={(e) => set({ compare_previous: e.target.checked })} /> Comparar com o período anterior</label>
              {mostraMeta && <label className="tailor-rb__check"><input type="checkbox" checked={!!def.show_goal} onChange={(e) => set({ show_goal: e.target.checked })} /> Mostrar a meta</label>}
            </div>
          )}
          {prévia}
        </div>
      </div>

      {drill && (
        <aside className="tailor-rb__drill" aria-label="Itens do recorte">
          <div className="tailor-rb__drill-head">
            <div>
              {drill.data ? <><p className="tailor-rb__drill-num">{drill.data.total} <span>{drill.data.total === 1 ? singular : plural}</span></p><p className="tailor-rb__scope">{drill.label}</p></> : <p className="tailor-rb__title">{drill.label}</p>}
            </div>
            <button type="button" className="tailor-rb__x" aria-label="Fechar" title="Fechar (Esc)" onClick={() => setDrill(null)}><Icone><path d="M3 3l10 10M13 3L3 13" /></Icone></button>
          </div>
          {drill.error ? <p role="alert" className="tailor-rb__note tailor-rb__note--error">{drill.error}</p>
            : !drill.data ? <TailorSkeleton shape="text" lines={5} label="Carregando os itens" />
            : !drill.data.items.length ? <TailorEmpty title="Nenhum item neste recorte" />
            : (
              <>
                {drill.data.total > drill.data.items.length && <p className="tailor-rb__scope">Mostrando {drill.data.items.length} de {drill.data.total}</p>}
                <ul className="tailor-rb__items">
                  {drill.data.items.map((it) => (
                    <li key={it.id}>
                      <a href={it.url}>{it.title}</a>
                      <span>{[it.value != null && formatReportValue(it.value, 'currency'), it.owner, it.stage, it.date && dataCurta(it.date)].filter(Boolean).join(' · ')}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
        </aside>
      )}
    </section>
  );
}
