import React, { useState, useId } from 'react';
import { cn } from '../cn';
import { TailorButton } from './TailorButton';
import { TailorExplain } from './TailorExplain';
import { TailorSkeleton } from './TailorSkeleton';
import { TailorTable } from './TailorTable';

export type CreditBalance = {
  month: string; quota: number; used: number; remaining: number;
  overage_credits: number; overage_brl: number; overage_price: number; percent_used: number;
  source: 'default' | 'contract'; legacy: string[]; resets_on: string;
};
export type CreditItem = { created_at: string; type: string; service: string | null; credits: number; client_id: string; chat_id?: string | null };
export type CreditStatementData = {
  balance: CreditBalance;
  /** `types`: quantos usos de cada tipo formam o total. Sem ele, a linha mostra só os créditos. */
  by_service: { service: string | null; credits: number; types?: { type: string; count: number; credits: number }[] }[];
  by_day: { day: string; credits: number }[];
  by_account: { client_id: string; name?: string | null; credits: number }[];
  by_person: { user_id: string; name?: string | null; credits: number }[];
  items: CreditItem[];
};

export interface TailorCreditStatementProps {
  data: CreditStatementData | null;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  /** Mês do extrato, `AAAA-MM`. Com `onMonthChange`, aparece o seletor (atual + 5 anteriores). */
  month?: string;
  onMonthChange?: (month: string) => void;
  personLabel?: (userId: string) => string;
  accountLabel?: (clientId: string) => string;
  /** Visão FFID (custo, margem), abaixo do saldo. */
  adminExtras?: React.ReactNode;
  className?: string;
}

/** Slug do serviço (API em inglês) para o texto da tela. Slug novo sem rótulo aparece como veio. */
const SERVICO: Record<string, string> = {
  outbound_call: 'Ligação de saída',
  inbound_call: 'Ligação de entrada',
  call_summary: 'Resumo da ligação',
  agent_review: 'Revisão do agente',
  web_meeting: 'Reunião online',
  voice_generator: 'Gerador de Voz',
  assistant: 'Tailor.ia Assistente',
  conversation_analysis: 'Análise da conversa',
  maps: 'Locale Maps',
  name_normalization: 'Normalização de nomes',
  whatsapp_notification: 'Notificação por WhatsApp',
  sms_notification: 'Notificação por SMS',
  email_notification: 'Notificação por e-mail',
  push_notification: 'Notificação no navegador',
  image_caption: 'Legenda de imagem',
  delivery_date: 'Data de entrega',
  work_status: 'Status de obra',
  table_update: 'Atualização de tabela',
  desk_triage: 'Triagem de chamado (Desk)',
  director_proposal: 'Proposta do Diretor',
  eng_director_proposal: 'Proposta do Diretor de Engenharia',
  watcher_alert: 'Aviso do Vigia',
  scheduler_reminder: 'Lembrete da Agenda',
  pm_alert: 'Aviso do PM',
  audio_transcription: 'Transcrição de áudio',
  wiki_question: 'Pergunta à Wiki (Gestão)',
  email_writer: 'Jaiminho Carteiro (e-mail com IA)',
  attendance_notice: 'Aviso do Agente de Atendimento',
  attendance_action: 'Ação do Agente de Atendimento',
  chat_objection: 'Análise de objeção no chat',
  chat_appointment: 'Análise de agendamento no chat',
  whatsapp_writer: 'Modelo de WhatsApp com IA',
  report_composer: 'Relatório montado pela IA',
  copilot_insight: 'Dica do copiloto na videochamada',
  social_monitor: 'Monitoramento de redes',
};
const servico = (s: string | null) => (s ? SERVICO[s] ?? s : 'Outro');

/** Unidade de cada tipo de uso: singular e plural. Tipo novo sem entrada vira "uso". */
const UNIDADE: Record<string, [string, string]> = {
  voice_line_made: ['ligação, linha', 'ligações, linha'],
  voice_line_received: ['ligação, linha', 'ligações, linha'],
  voice_call_made: ['minuto', 'minutos'],
  voice_call_received: ['minuto', 'minutos'],
  voice_ai_made: ['ligação, fala da IA', 'ligações, fala da IA'],
  voice_ai_received: ['ligação, fala da IA', 'ligações, fala da IA'],
  voice_meet_participant: ['participação', 'participações'],
  voice_meet_summary: ['resumo', 'resumos'],
  voice_call_summary: ['resumo', 'resumos'],
  voice_summary: ['resumo', 'resumos'],
  voice_agent_review: ['revisão', 'revisões'],
  voice_ia: ['áudio', 'áudios'],
  voice_transcription: ['áudio', 'áudios'],
  assistant_request: ['pedido', 'pedidos'],
  assistant_analysis: ['análise', 'análises'],
  tailor_chat_objection: ['análise', 'análises'],
  tailor_chat_appointment: ['análise', 'análises'],
  notification_whatsapp: ['envio', 'envios'],
  notification_sms: ['envio', 'envios'],
  notification_email: ['envio', 'envios'],
  notification_webpush: ['envio', 'envios'],
  tailor_watcher: ['aviso', 'avisos'],
  tailor_pm: ['aviso', 'avisos'],
  attendance_notice: ['aviso', 'avisos'],
  attendance_action: ['ação', 'ações'],
  tailor_scheduler: ['lembrete', 'lembretes'],
  tailor_desk_triage: ['chamado', 'chamados'],
  wiki_question: ['pergunta', 'perguntas'],
  report_ai_compose: ['relatório', 'relatórios'],
  voice_copilot_insight: ['dica', 'dicas'],
  social_monitor_post: ['post', 'posts'],
  tailor_director: ['proposta', 'propostas'],
  tailor_eng_director: ['proposta', 'propostas'],
  email_ai_compose: ['versão', 'versões'],
  whatsapp_ai_compose: ['versão', 'versões'],
};
/** Cobrados pelo tempo: o crédito de cada uso varia, então a conta mostra o total e não "× peso". */
const POR_TEMPO = new Set(['voice_line_made', 'voice_line_received', 'voice_ai_made', 'voice_ai_received', 'voice_meet_participant']);

/** Contrato antigo para o texto da tela: o cliente não lê slug. */
const LEGADO: Record<string, string> = {
  'tailor-voice': 'Tailor.ia Voz', voice_ia: 'Gerador de Voz', 'tailor-assistente': 'Tailor.ia Assistente',
  google_api_locale: 'Locale Maps', nicknames: 'Normalização de nomes', caption_generator: 'Legenda de imagem',
  notificacao_whatsapp: 'Notificação por WhatsApp', notificacao_sms: 'Notificação por SMS',
  notificacao_email: 'Notificação por e-mail', notificacao_webpush: 'Notificação no navegador',
  process_delivery_date: 'Data de entrega', update_work_status: 'Status de obra', update_table: 'Atualização de tabela',
  voice_transcription: 'Transcrição de áudio', gpt: 'Tailor.ia Gestão', 'tailor-desk': 'Tailor.ia Desk',
  'tailor-pm': 'Tailor.ia PM', 'tailor-eng-director': 'Tailor.ia Diretor de Engenharia',
  'tailor-watcher': 'Tailor.ia Vigia', 'tailor-scheduler': 'Tailor.ia Agenda', 'tailor-director': 'Tailor.ia Diretor',
};

type Aba = 'service' | 'day' | 'account' | 'person' | 'detail';
const ABAS: [Aba, string][] = [['service', 'Por serviço'], ['day', 'Por dia'], ['account', 'Por conta'], ['person', 'Por pessoa'], ['detail', 'Detalhe']];

const num = (n: number) => n.toLocaleString('pt-BR');
const brl = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const preco = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 4 });
/** "186 pedidos × 20", ou "33 ligações, linha: 6.642" quando o preço varia com o tempo. */
const conta = (types: { type: string; count: number; credits: number }[] = []) => [...types].sort((a, c) => c.credits - a.credits).map((t) => {
  const [um, varios] = UNIDADE[t.type] ?? ['uso', 'usos'];
  const qtd = `${num(t.count)} ${t.count === 1 ? um : varios}`;
  const peso = t.credits / t.count;
  return POR_TEMPO.has(t.type) || !Number.isInteger(peso) ? `${qtd}: ${num(t.credits)}` : `${qtd} × ${num(peso)}`;
}).join(' · ');
const p2 = (n: number) => String(n).padStart(2, '0');
const diaMes = (iso: string) => { const m = /^\d{4}-(\d{2})-(\d{2})/.exec(iso); return m ? `${m[2]}/${m[1]}` : iso; };
const quando = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : `${p2(d.getDate())}/${p2(d.getMonth() + 1)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
};

function ultimosMeses(): { value: string; label: string }[] {
  const hoje = new Date();
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    return { value: `${d.getFullYear()}-${p2(d.getMonth() + 1)}`, label: `${p2(d.getMonth() + 1)}/${d.getFullYear()}` };
  });
}

function Barras({ rows, empty }: { rows: { key: string; label: string; credits: number; how?: string }[]; empty: string }) {
  if (!rows.length) return <p className="tailor-credit__empty">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.credits), 1);
  return (
    <ul className="tailor-credit__bars">
      {rows.map((r) => (
        <li key={r.key} className="tailor-credit__bar-row">
          <span className="tailor-credit__bar-label">{r.label}</span>
          <span className="tailor-credit__bar-track"><span style={{ width: `${(r.credits / max) * 100}%` }} /></span>
          <span className="tailor-credit__bar-value">{num(r.credits)}</span>
          {r.how && <span className="tailor-credit__bar-how">{r.how}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Extrato de créditos de IA do mês: saldo, uso por serviço, dia, conta e pessoa, e o detalhe. Só apresentação. */
export function TailorCreditStatement({
  data, loading = false, error, onRetry, month, onMonthChange, personLabel, accountLabel, adminExtras, className,
}: TailorCreditStatementProps) {
  const [aba, setAba] = useState<Aba>('service');
  // ids por instância: com dois extratos na página, os fixos repetiam e as abas apontavam para o painel errado
  const id = useId();
  // Nome do cadastro (API) vence a lista local; uso sem pessoa é a análise automática, que roda sozinha.
  const idPessoa = (id: string, nome?: string | null) => (id === 'unknown' ? 'Automático (análise da conversa)' : nome || (personLabel ? personLabel(id) : id));
  const nomeConta = new Map(data?.by_account.map((a) => [a.client_id, a.name]));
  const idConta = (id: string) => nomeConta.get(id) || (accountLabel ? accountLabel(id) : id);
  const seletor = onMonthChange ? (
    <label className="tailor-credit__month">
      <span>Mês</span>
      <select value={month ?? ultimosMeses()[0].value} onChange={(e) => onMonthChange(e.target.value)}>
        {/* mês fora da lista (mais antigo): entra como opção, senão o seletor mostrava outro mês sem avisar */}
        {month && !ultimosMeses().some((m) => m.value === month) && <option value={month}>{month}</option>}
        {ultimosMeses().map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
      </select>
    </label>
  ) : null;

  let corpo: React.ReactNode;
  if (error) {
    corpo = (
      <div className="tailor-credit__error" role="alert">
        <p>{error}</p>
        {onRetry && <TailorButton variant="secondary" onClick={onRetry}>Tentar de novo</TailorButton>}
      </div>
    );
  } else if (loading || !data) {
    corpo = loading ? <TailorSkeleton shape="block" label="Carregando o extrato" /> : null;
  } else {
    const b = data.balance;
    const vazio = 'Nenhum uso neste mês';
    corpo = (
      <>
        <section className="tailor-credit__balance" aria-label="Saldo do mês">
          <p className="tailor-credit__big">{`${num(b.used)} de ${num(b.quota)} créditos usados`}</p>
          {b.source === 'contract' && <span className="tailor-credit__tag">saldo combinado</span>}
          <div className="tailor-credit__meter" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(b.percent_used))} aria-label="Uso do mês">
            <span style={{ width: `${Math.min(100, b.percent_used)}%` }} />
            <i className="tailor-credit__mark" aria-hidden="true" title="Aviso por e-mail ao chegar em 80%" />
          </div>
          <p className="tailor-credit__sub">{`Restam ${num(b.remaining)}. Volta ao cheio em ${diaMes(b.resets_on)}. A marca na barra é o aviso de 80%.`}</p>
          {b.overage_credits > 0 && (
            <p className="tailor-credit__warn" role="status">{`Saldo do mês acabou: ${num(b.overage_credits)} créditos a mais × ${preco(b.overage_price)} = ${brl(b.overage_brl)} na fatura`}</p>
          )}
          {b.legacy.length > 0 && (
            <p className="tailor-credit__warn" role="status">{`Contrato antigo cobre ${b.legacy.map((l) => LEGADO[l] ?? l).join(', ')}: esse uso segue no contrato, o resto consome créditos`}</p>
          )}
        </section>
        <TailorExplain
          title="Como o crédito é contado"
          items={[
            { label: 'Crédito', text: 'É a medida de uso da IA, das ligações e dos envios. Cada recurso gasta uma quantidade: a conta de cada um está em Por serviço.' },
            { label: 'Saldo do mês', text: `São ${num(b.quota)} créditos, que voltam ao cheio todo mês. O que sobra não passa para o mês seguinte.` },
            { label: 'Quando o saldo acaba', text: `Nada para de funcionar. Cada crédito a mais custa ${preco(b.overage_price)} na fatura.` },
            { label: 'Ligação', text: 'Conta pelo tempo: a linha e, quando a IA fala, também o tempo dela. Na ligação feita pelo vendedor, conta só a linha.' },
          ]}
        />
        {adminExtras}
        <div className="tailor-credit__tabs" role="tablist" aria-label="Detalhar o uso"
          onKeyDown={(e) => {
            // setas, Home e End trocam a aba e levam o foco (padrão de abas)
            const i = ABAS.findIndex(([k]) => k === aba);
            const para = e.key === 'ArrowRight' ? (i + 1) % ABAS.length : e.key === 'ArrowLeft' ? (i - 1 + ABAS.length) % ABAS.length : e.key === 'Home' ? 0 : e.key === 'End' ? ABAS.length - 1 : -1;
            if (para < 0) return;
            e.preventDefault();
            setAba(ABAS[para][0]);
            document.getElementById(`${id}-tab-${ABAS[para][0]}`)?.focus();
          }}>
          {ABAS.map(([k, t]) => (
            <button key={k} type="button" role="tab" id={`${id}-tab-${k}`} aria-selected={aba === k} aria-controls={`${id}-panel`} tabIndex={aba === k ? 0 : -1} className="tailor-credit__tab" onClick={() => setAba(k)}>{t}</button>
          ))}
        </div>
        <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-tab-${aba}`}>
          {aba === 'service' && <Barras empty={vazio} rows={[...data.by_service].sort((a, c) => c.credits - a.credits).map((r) => ({ key: r.service ?? 'other', label: servico(r.service), credits: r.credits, how: conta(r.types) }))} />}
          {aba === 'day' && <Barras empty={vazio} rows={data.by_day.map((r) => ({ key: r.day, label: diaMes(r.day), credits: r.credits }))} />}
          {aba === 'account' && <Barras empty={vazio} rows={data.by_account.map((r) => ({ key: r.client_id, label: idConta(r.client_id), credits: r.credits }))} />}
          {aba === 'person' && <Barras empty="Só o Tailor.ia Assistente mostra quem usou." rows={data.by_person.map((r) => ({ key: r.user_id, label: idPessoa(r.user_id, r.name), credits: r.credits }))} />}
          {aba === 'detail' && data.items.length >= 200 && <p className="tailor-credit__sub">Mostra os 200 usos mais recentes.</p>}
          {aba === 'detail' && (
            <TailorTable<CreditItem>
              caption="Detalhe do uso de créditos"
              rows={data.items}
              rowKey={(r, i) => `${r.created_at}-${i}`}
              empty={vazio}
              pageSize={20}
              columns={[
                { key: 'created_at', header: 'Quando', cell: (r) => quando(r.created_at) },
                { key: 'service', header: 'Serviço', cell: (r) => servico(r.service) },
                { key: 'client_id', header: 'Conta', cell: (r) => idConta(r.client_id) },
                { key: 'credits', header: 'Créditos', type: 'number', align: 'right' },
              ]}
            />
          )}
        </div>
      </>
    );
  }

  return (
    <div className={cn('tailor-credit', className)}>
      {seletor}
      {corpo}
    </div>
  );
}
