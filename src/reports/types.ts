// Contrato do motor de relatórios (QD-0619). Fonte: tracking docs/demands/relatorios-dinamicos/contrato.md
export type ReportEntity = 'deals' | 'activities' | 'leads';
export type ReportMeasure = { op: 'count' } | { op: 'sum' | 'avg'; field: 'value' };
export type DateGrain = 'day' | 'week' | 'month' | 'quarter';
export type ReportDimension =
  | 'owner' | 'stage' | 'funnel' | 'status' | 'source' | 'channel' | 'product' | 'lost_reason'
  | 'activity_type' | 'activity_status'
  | 'lead_source' | 'lead_product'
  | 'date';
export type ReportGroup = { dimension: ReportDimension; grain?: DateGrain };
export type ReportFilter = { dimension: Exclude<ReportDimension, 'date'>; op: 'in' | 'not_in'; values: string[] };
export type ReportPreset = 'today' | 'last_7d' | 'last_30d' | 'this_month' | 'last_month' | 'this_quarter' | 'this_year';
export type ReportPeriod = { preset: ReportPreset } | { preset: 'custom'; from: string; to: string };
export type ReportChartType = 'column' | 'bar' | 'line' | 'pie' | 'number' | 'table';
export type ReportDateField = 'created_at' | 'won_at' | 'lost_at' | 'due_at';

export interface ReportDefinition {
  entity: ReportEntity;
  measure: ReportMeasure;
  group_by?: ReportGroup;
  segment_by?: ReportGroup;
  filters: ReportFilter[];
  period: ReportPeriod;
  date_field?: ReportDateField;
  compare_previous: boolean;
  chart: ReportChartType;
  show_goal?: boolean;
}

export type ReportRow = { key: string; label: string } & Record<string, number | string>;

export interface ReportResult {
  title: string;
  scope: string;
  chart: ReportChartType;
  total: number;
  previous_total: number | null;
  format: 'number' | 'currency';
  series: { key: string; label: string }[];
  data: ReportRow[];
  goal?: Array<{ key: string; value: number }>;
  truncated: boolean;
  generated_at: string;
}

export type ReportVisibility = 'private' | 'account';

export interface SavedReport {
  id: string;
  name: string;
  definition: ReportDefinition;
  visibility: ReportVisibility;
  on_dashboard: boolean;
  owner_id: string;
  owner_name: string;
  created_at: string;
  updated_at: string;
  can_edit: boolean;
  /** Posição e largura (1 ou 2 colunas) no painel. */
  dashboard_position?: number;
  dashboard_width?: 1 | 2;
}

export type SaveReportInput = { name: string; definition: ReportDefinition; visibility: ReportVisibility; on_dashboard?: boolean };

/** Atalho de Negócios ("Vendas", "VGV"): `patch` vale sobre a definição (medida, `date_field`, filtro de situação). */
export interface ReportMeasurePreset { key: 'sales' | 'vgv'; label: string; patch: Partial<ReportDefinition> }

/** Resposta de `GET /reports/fields`: o que cada entidade permite, já no recorte de quem pede. */
export interface ReportFields {
  entities: Partial<Record<ReportEntity, {
    measures: Array<ReportMeasure & { label: string }>;
    presets?: ReportMeasurePreset[];
    dimensions: Array<{ key: ReportDimension; label: string; options?: Array<{ value: string; label: string }> }>;
  }>>;
}

export interface ReportItem { id: string; title: string; value: number | null; owner: string; stage: string; date: string; url: string }
/** Resposta de `POST /reports/run/items`. */
export interface ReportItems { items: ReportItem[]; total: number }

export interface ReportBuilderApi {
  fields(): Promise<ReportFields>;
  run(def: ReportDefinition): Promise<ReportResult>;
  items(def: ReportDefinition, group_key: string, segment_key?: string): Promise<ReportItems>;
  save(input: SaveReportInput): Promise<SavedReport>;
  update(id: string, input: SaveReportInput): Promise<SavedReport>;
  draft?(text: string): Promise<{ definition: ReportDefinition; explanation: string }>;
}
