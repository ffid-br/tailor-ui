import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { TailorChart, TailorReportAsk, reportSuggestions, TailorReportBuilder, TailorReportGrid, reportToCsv, dataCurta, reportErrorMessage, drillTarget, formatReportValue, reportVariation, type ReportBuilderApi, type ReportDefinition, type ReportResult, type SavedReport } from './index';

const result: ReportResult = {
  title: 'Negócios por responsável', scope: 'Toda a conta', chart: 'table', total: 3, previous_total: 2, format: 'currency',
  series: [{ key: 'v', label: 'Valor' }], data: [{ key: 'u1', label: 'Ana', v: 1500.5 }], truncated: false, generated_at: '2026-12-13',
};
const fields = { entities: { deals: { measures: [{ op: 'count' as const, label: 'Quantidade' }], dimensions: [{ key: 'owner' as const, label: 'Responsável' }, { key: 'date' as const, label: 'Data' }] } } };
const def: ReportDefinition = { entity: 'deals', measure: { op: 'count' }, filters: [], period: { preset: 'last_30d' }, compare_previous: false, chart: 'number' };
const saved = (id = 's1'): SavedReport => ({ id, name: 'Meu', definition: def, visibility: 'private', on_dashboard: false, owner_id: 'u', owner_name: 'U', created_at: '', updated_at: '', can_edit: true });
const mkApi = (over: Partial<ReportBuilderApi> = {}): ReportBuilderApi => ({
  fields: vi.fn().mockResolvedValue(fields), run: vi.fn().mockResolvedValue(result), items: vi.fn().mockResolvedValue({ items: [], total: 0 }),
  save: vi.fn().mockResolvedValue(saved()), update: vi.fn().mockResolvedValue(saved()), ...over,
});

describe('formatação e cálculo', () => {
  it('422 da IA não vira "pesado demais"', () => {
    expect(reportErrorMessage({ response: { status: 422, data: { code: 'DRAFT_UNAVAILABLE' } } })).toMatch(/A IA não conseguiu/);
    expect(reportErrorMessage({ code: 'ERR_BAD_REQUEST', response: { status: 422, data: { code: 'DRAFT_UNAVAILABLE' } } })).toMatch(/A IA não conseguiu/);
    expect(reportErrorMessage({ response: { status: 422, data: { code: 'REPORT_TOO_HEAVY' } } })).toMatch(/pesado demais/);
  });
  it('data do item em dd/mm/aaaa no fuso de São Paulo', () => {
    expect(dataCurta('2026-12-13T03:52:04.526Z')).toBe('13/12/2026');
    expect(dataCurta('2026-12-13T02:00:00.000Z')).toBe('12/12/2026');
    expect(dataCurta('sem data')).toBe('sem data');
  });
  it('formata BRL e número', () => {
    expect(formatReportValue(1500.5, 'currency')).toBe('R$\u00a01.500,50');
    expect(formatReportValue(1200, 'number')).toBe('1.200');
  });
  it('variação contra o período anterior', () => {
    expect(reportVariation(120, 100)?.text).toBe('▲ +20%');
    expect(reportVariation(75, 100)?.label).toBe('▼ −25% contra o período anterior');
    expect(reportVariation(10, 0)).toBeNull();
    expect(reportVariation(10, null)).toBeNull();
  });
  it('drill-down: segmento só quando há mais de uma série', () => {
    expect(drillTarget({ series: [{ key: 'a', label: 'A' }] }, 'g1', 'a')).toEqual({ group_key: 'g1' });
    expect(drillTarget({ series: [{ key: 'a', label: 'A' }, { key: 'b', label: 'B' }] }, 'g1', 'b')).toEqual({ group_key: 'g1', segment_key: 'b' });
  });
});

describe('TailorChart', () => {
  it('número mostra total e variação com texto; tabela chama onSelect', () => {
    const { rerender } = render(<TailorChart result={{ ...result, chart: 'number', total: 120, previous_total: 100 }} />);
    expect(screen.getByText(/R\$\s120,00/)).toBeInTheDocument();
    expect(screen.getByText('▲ +20% contra o período anterior')).toBeInTheDocument();
    const onSelect = vi.fn();
    rerender(<TailorChart result={result} onSelect={onSelect} />);
    fireEvent.click(screen.getByText('Ana'));
    expect(onSelect).toHaveBeenCalledWith('u1');
  });
  it('sem período anterior diz "sem comparação"', () => {
    render(<TailorChart result={{ ...result, chart: 'number', previous_total: null }} />);
    expect(screen.getByText('sem comparação')).toBeInTheDocument();
  });
  it('vazio dá saída', () => {
    render(<TailorChart result={{ ...result, data: [] }} />);
    expect(screen.getByText('Sem dados neste período')).toBeInTheDocument();
  });
});

describe('TailorReportGrid', () => {
  it('mostra o cartão e as ações', () => {
    const onEdit = vi.fn();
    render(<TailorReportGrid items={[{ saved: saved(), result }]} onEdit={onEdit} onRemove={() => {}} />);
    fireEvent.click(screen.getByText('Editar'));
    expect(onEdit).toHaveBeenCalled();
    expect(screen.getByText('Toda a conta')).toBeInTheDocument();
  });
});

describe('TailorReportGrid: layout', () => {
  const itens = ['a', 'b', 'c'].map((id) => ({ saved: { ...saved(id), name: `R${id}` }, result }));
  it('mover pelo teclado chama onLayoutChange com a nova ordem e avisa', () => {
    const onLayoutChange = vi.fn();
    render(<TailorReportGrid items={itens} onLayoutChange={onLayoutChange} />);
    fireEvent.keyDown(screen.getByRole('button', { name: 'Mover Ra' }), { key: 'ArrowRight' });
    expect(onLayoutChange).toHaveBeenCalledWith([{ id: 'b', position: 0, width: 1 }, { id: 'a', position: 1, width: 1 }, { id: 'c', position: 2, width: 1 }]);
    expect(screen.getByRole('status')).toHaveTextContent('Ra movido para a posição 2 de 3');
  });
  it('alterna a largura e ordena por dashboard_position', () => {
    const onLayoutChange = vi.fn();
    const ord = [{ saved: { ...saved('a'), dashboard_position: 1 }, result }, { saved: { ...saved('b'), dashboard_position: 0 }, result }];
    render(<TailorReportGrid items={ord} onLayoutChange={onLayoutChange} />);
    expect(screen.getAllByRole('button', { name: /^Mover/ })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Largura' })[0]);
    expect(onLayoutChange).toHaveBeenCalledWith([{ id: 'b', position: 0, width: 2 }, { id: 'a', position: 1, width: 1 }]);
  });
});

describe('TailorReportBuilder', () => {
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
  afterEach(() => { vi.useRealTimers(); });
  it('roda a prévia 400 ms depois de mudar um controle', async () => {
    const api = mkApi();
    render(<TailorReportBuilder api={api} />);
    await screen.findByLabelText('Período');
    await act(async () => { vi.advanceTimersByTime(400); });
    await waitFor(() => expect(api.run).toHaveBeenCalledTimes(1));
    fireEvent.change(screen.getByLabelText('Período'), { target: { value: 'this_year' } });
    expect(api.run).toHaveBeenCalledTimes(1);
    await act(async () => { vi.advanceTimersByTime(400); });
    await waitFor(() => expect(api.run).toHaveBeenLastCalledWith(expect.objectContaining({ period: { preset: 'this_year' } })));
  });

  it('agrupar troca número por coluna e tirar o agrupamento volta para número', async () => {
    const api = mkApi();
    render(<TailorReportBuilder api={api} />);
    await screen.findByLabelText('Ver por');
    fireEvent.change(screen.getByLabelText('Ver por'), { target: { value: 'owner' } });
    await act(async () => { vi.advanceTimersByTime(400); });
    await waitFor(() => expect(api.run).toHaveBeenLastCalledWith(expect.objectContaining({ group_by: { dimension: 'owner' }, chart: 'bar' })));
    fireEvent.change(screen.getByLabelText('Ver por'), { target: { value: '' } });
    await act(async () => { vi.advanceTimersByTime(400); });
    await waitFor(() => expect(api.run).toHaveBeenLastCalledWith(expect.objectContaining({ chart: 'number' })));
    expect(vi.mocked(api.run).mock.calls[vi.mocked(api.run).mock.calls.length - 1]?.[0]).not.toHaveProperty('group_by');
  });

  it('data vira linha e a escolha manual do tipo é respeitada', async () => {
    const api = mkApi();
    render(<TailorReportBuilder api={api} />);
    await screen.findByLabelText('Ver por');
    fireEvent.change(screen.getByLabelText('Ver por'), { target: { value: 'date' } });
    await act(async () => { vi.advanceTimersByTime(400); });
    await waitFor(() => expect(api.run).toHaveBeenLastCalledWith(expect.objectContaining({ chart: 'line' })));
    fireEvent.click(screen.getByRole('button', { name: 'Colunas' }));
    fireEvent.change(screen.getByLabelText('Ver por'), { target: { value: 'owner' } });
    await act(async () => { vi.advanceTimersByTime(400); });
    await waitFor(() => expect(api.run).toHaveBeenLastCalledWith(expect.objectContaining({ group_by: { dimension: 'owner' }, chart: 'column' })));
  });

  it('coluna Total só com mais de uma série', async () => {
    const um = render(<TailorReportBuilder api={mkApi()} initial={{ ...def, group_by: { dimension: 'owner' }, chart: 'column' }} />);
    await screen.findByText('Ana');
    expect(screen.queryByRole('columnheader', { name: 'Total' })).toBeNull();
    um.unmount();
    const dois = { ...result, series: [{ key: 'v', label: 'Valor' }, { key: 'w', label: 'Outro' }], data: [{ key: 'u1', label: 'Ana', v: 1, w: 2 }] };
    render(<TailorReportBuilder api={mkApi({ run: vi.fn().mockResolvedValue(dois) })} initial={{ ...def, group_by: { dimension: 'owner' }, chart: 'column' }} />);
    await screen.findByText('Ana');
    expect(screen.getByRole('columnheader', { name: 'Total' })).toBeInTheDocument();
  });

  it('preenche os controles a partir do draft e mostra a explicação', async () => {
    const api = mkApi({ draft: vi.fn().mockResolvedValue({ definition: { ...def, group_by: { dimension: 'owner' }, chart: 'column' }, explanation: 'Contei negócios por responsável.' }) });
    render(<TailorReportBuilder api={api} aiEnabled />);
    await screen.findByLabelText('Período');
    fireEvent.change(screen.getByLabelText('Criar com IA'), { target: { value: 'negócios por responsável' } });
    fireEvent.click(screen.getByText('Criar'));
    expect(await screen.findByText('Contei negócios por responsável.')).toBeInTheDocument();
    expect((screen.getByLabelText('Ver por') as HTMLSelectElement).value).toBe('owner');
    expect(screen.getByRole('button', { name: 'Colunas' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('402 no draft vira frase útil', async () => {
    const api = mkApi({ draft: vi.fn().mockRejectedValue({ status: 402 }) });
    render(<TailorReportBuilder api={api} aiEnabled />);
    await screen.findByLabelText('Período');
    fireEvent.change(screen.getByLabelText('Criar com IA'), { target: { value: 'x' } });
    fireEvent.click(screen.getByText('Criar'));
    expect(await screen.findByText('Sem créditos para usar a IA')).toBeInTheDocument();
  });

  it('salva com update quando já existe', async () => {
    const api = mkApi();
    const onSaved = vi.fn();
    render(<TailorReportBuilder api={api} initial={saved('abc')} onSaved={onSaved} />);
    await screen.findByLabelText('Período');
    fireEvent.click(screen.getByText('Salvar'));
    await waitFor(() => expect(api.update).toHaveBeenCalledWith('abc', expect.objectContaining({ name: 'Meu', visibility: 'private' })));
    expect(onSaved).toHaveBeenCalled();
  });

  it('botões de tipo de gráfico trocam o chart', async () => {
    const api = mkApi();
    render(<TailorReportBuilder api={api} initial={{ ...def, group_by: { dimension: 'owner' }, chart: 'column' }} />);
    await screen.findByLabelText('Período');
    const linha = screen.getByRole('button', { name: 'Linha' });
    expect(screen.getByRole('button', { name: 'Colunas' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(linha);
    expect(linha).toHaveAttribute('aria-pressed', 'true');
    await act(async () => { vi.advanceTimersByTime(400); });
    await waitFor(() => expect(api.run).toHaveBeenLastCalledWith(expect.objectContaining({ chart: 'line' })));
  });

  it('linha da tabela de dados abre o drill-down e Esc fecha', async () => {
    const api = mkApi();
    render(<TailorReportBuilder api={api} initial={{ ...def, group_by: { dimension: 'owner' }, chart: 'column' }} />);
    fireEvent.click(await screen.findByText('Ana'));
    await waitFor(() => expect(api.items).toHaveBeenCalledWith(expect.objectContaining({ chart: 'column' }), 'u1', undefined));
    expect(await screen.findByLabelText('Itens do recorte')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByLabelText('Itens do recorte')).toBeNull();
  });
});

describe('TailorReportAsk', () => {
  const resp = { definition: def, explanation: 'Vendas deste mês por corretor', result };
  const mk = (over = {}) => {
    const p = { onAsk: vi.fn().mockResolvedValue(resp), onSave: vi.fn(), onPin: vi.fn(), onEdit: vi.fn(), suggestions: ['Leads da semana por origem'], ...over };
    render(<TailorReportAsk {...p} />);
    return p;
  };
  const campo = () => screen.getByLabelText('Pergunte sobre suas vendas, leads ou atividades');
  it('pergunta mostra a frase e o gráfico; fixar chama onPin com o nome da pergunta', async () => {
    const p = mk();
    fireEvent.change(campo(), { target: { value: 'vendas do mês' } });
    fireEvent.click(screen.getByText('Perguntar'));
    expect(await screen.findByText('Vendas deste mês por corretor')).toBeTruthy();
    expect(screen.getByText(/^R\$.3(,00)?$/)).toBeTruthy();
    fireEvent.click(screen.getByText('Fixar no painel'));
    await waitFor(() => expect(p.onPin).toHaveBeenCalledWith(def, 'vendas do mês'));
    fireEvent.click(screen.getByText('Ajustar à mão'));
    expect(p.onEdit).toHaveBeenCalledWith(def);
    expect(screen.queryByText('Me mandar toda semana')).toBeNull();
  });
  it('erro mostra a mensagem', async () => {
    mk({ onAsk: vi.fn().mockRejectedValue({ status: 402 }) });
    fireEvent.change(campo(), { target: { value: 'x' } });
    fireEvent.click(screen.getByText('Perguntar'));
    expect(await screen.findByText('Sem créditos para usar a IA')).toBeTruthy();
  });
  it('sugestão preenche e pergunta', async () => {
    const p = mk();
    fireEvent.click(screen.getByText('Leads da semana por origem'));
    await waitFor(() => expect(p.onAsk).toHaveBeenCalledWith('Leads da semana por origem'));
    expect((campo() as HTMLInputElement).value).toBe('Leads da semana por origem');
  });
});

describe('reportToCsv', () => {
  it('BOM, separador ; e decimal com vírgula; escapa aspas e ;', () => {
    const csv = reportToCsv({ series: [{ key: 'v', label: 'Valor' }, { key: 'n', label: 'Qtd' }], data: [{ key: 'a', label: 'Ana; "A"', v: 1500.5, n: 2 }] });
    expect(csv).toBe('﻿Grupo;Valor;Qtd\r\n"Ana; ""A""";1500,5;2\r\n');
  });
});

describe('presets de Negócios', () => {
  const vgv = { key: 'vgv' as const, label: 'VGV', patch: { measure: { op: 'sum' as const, field: 'value' as const }, date_field: 'won_at' as const, filters: [{ dimension: 'status' as const, op: 'in' as const, values: ['won'] }] } };
  const sales = { key: 'sales' as const, label: 'Vendas', patch: { measure: { op: 'count' as const }, date_field: 'won_at' as const, filters: vgv.patch.filters } };
  const comPresets = (presets: typeof vgv[]) => ({ entities: { deals: { ...fields.entities.deals, presets } } });
  it('VGV aplica soma de value, won_at e filtro Ganho; vêm antes das medidas', async () => {
    const api = mkApi({ fields: vi.fn().mockResolvedValue(comPresets([sales, vgv] as never)) });
    render(<TailorReportBuilder api={api} />);
    const sel = await screen.findByLabelText('Medir por') as HTMLSelectElement;
    expect(Array.from(sel.options).map((o) => o.text)).toEqual(['Vendas', 'VGV', 'Quantidade']);
    fireEvent.change(sel, { target: { value: 'preset:vgv' } });
    await waitFor(() => expect(api.run).toHaveBeenLastCalledWith(expect.objectContaining({ measure: { op: 'sum', field: 'value' }, date_field: 'won_at', filters: vgv.patch.filters })));
    expect(sel.value).toBe('preset:vgv');
  });
  it('sem preset VGV a sugestão de VGV some', () => {
    expect(reportSuggestions(comPresets([sales] as never) as never)).toEqual(['Vendas deste mês por corretor', 'Leads da semana por origem']);
    expect(reportSuggestions(comPresets([sales, vgv] as never) as never)).toContain('VGV deste mês por corretor');
  });
});
