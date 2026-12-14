import { useState } from 'react';
import type { ReportDefinition, ReportFields, ReportResult } from '../reports/types';
import { TailorButton } from './TailorButton';
import { TailorChart } from './TailorChart';
import { reportErrorMessage } from './TailorReportBuilder';

export type TailorReportAskAnswer = { definition: ReportDefinition; explanation: string; result: ReportResult };

export type TailorReportAskProps = {
  /** Monta a definição com a IA e roda. Não salva nada. */
  onAsk: (text: string) => Promise<TailorReportAskAnswer>;
  onSave: (definition: ReportDefinition, name: string) => Promise<void> | void;
  onPin: (definition: ReportDefinition, name: string) => Promise<void> | void;
  /** "Ajustar à mão": abre o construtor com a definição. */
  onEdit: (definition: ReportDefinition) => void;
  /** Mostra "Me mandar toda semana". */
  onSchedule?: (definition: ReportDefinition, name: string) => Promise<void> | void;
  /** Perguntas prontas, em links abaixo do campo. */
  suggestions?: string[];
  className?: string;
};

/** Perguntas prontas a partir do que a conta tem: "VGV" só entra se o `/reports/fields` trouxer o atalho. */
export function reportSuggestions(fields?: ReportFields | null): string[] {
  const keys = new Set((fields?.entities.deals?.presets ?? []).map((p) => p.key));
  return [
    ...(keys.has('sales') || !fields ? ['Vendas deste mês por corretor'] : []),
    ...(keys.has('vgv') ? ['VGV deste mês por corretor'] : []),
    'Leads da semana por origem',
  ];
}

const nomeDe = (text: string) => text.trim().slice(0, 80);

/** Pergunta em uma frase e recebe o relatório pronto, sem salvar. Para quem não quer montar. */
export function TailorReportAsk({ onAsk, onSave, onPin, onEdit, onSchedule, suggestions, className }: TailorReportAskProps) {
  const [texto, setTexto] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [resp, setResp] = useState<(TailorReportAskAnswer & { nome: string }) | null>(null);
  const [acao, setAcao] = useState<string | null>(null);
  const [aviso, setAviso] = useState<{ ok: boolean; text: string } | null>(null);

  const perguntar = async (t: string) => {
    if (!t.trim() || busy) return;
    setBusy(true); setErro(null); setAviso(null);
    try { setResp({ ...(await onAsk(t.trim())), nome: nomeDe(t) }); } catch (e) { setResp(null); setErro(reportErrorMessage(e)); }
    setBusy(false);
  };
  const rodar = async (qual: string, fn: () => Promise<void> | void, ok: string) => {
    setAcao(qual); setAviso(null);
    try { await fn(); setAviso({ ok: true, text: ok }); } catch (e) { setAviso({ ok: false, text: reportErrorMessage(e) }); }
    setAcao(null);
  };

  return (
    <section className={`tailor-ra${className ? ` ${className}` : ''}`} aria-label="Perguntar sobre os dados">
      <form className="tailor-ra__form" onSubmit={(e) => { e.preventDefault(); void perguntar(texto); }}>
        <input type="text" aria-label="Pergunte sobre suas vendas, leads ou atividades" placeholder="Pergunte sobre suas vendas, leads ou atividades" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <TailorButton type="submit" variant="dark" loading={busy} loadingText="Montando…" disabled={!texto.trim()}>Perguntar</TailorButton>
      </form>
      {!!suggestions?.length && (
        <p className="tailor-ra__sugestoes">
          {suggestions.map((s) => <button key={s} type="button" className="tailor-rg__link" disabled={busy} onClick={() => { setTexto(s); void perguntar(s); }}>{s}</button>)}
        </p>
      )}
      {erro && <p role="alert" className="tailor-rb__note tailor-rb__note--error">{erro}</p>}
      {resp && (
        <div className="tailor-ra__resp" aria-live="polite">
          <p className="tailor-ra__frase">{resp.explanation}</p>
          <TailorChart result={resp.result} showTable={false} />
          <div className="tailor-ra__acoes">
            <TailorButton loading={acao === 'pin'} loadingText="Fixando" disabled={!!acao} onClick={() => void rodar('pin', () => onPin(resp.definition, resp.nome), 'Fixado no painel')}>Fixar no painel</TailorButton>
            <TailorButton variant="secondary" loading={acao === 'save'} loadingText="Salvando" disabled={!!acao} onClick={() => void rodar('save', () => onSave(resp.definition, resp.nome), 'Relatório salvo')}>Salvar</TailorButton>
            <TailorButton variant="secondary" disabled={!!acao} onClick={() => onEdit(resp.definition)}>Ajustar à mão</TailorButton>
            {onSchedule && <TailorButton variant="secondary" disabled={!!acao} onClick={() => void rodar('sch', () => onSchedule(resp.definition, resp.nome), 'Envio agendado')}>Me mandar toda semana</TailorButton>}
          </div>
          {aviso && <p role={aviso.ok ? 'status' : 'alert'} className={`tailor-rb__note${aviso.ok ? '' : ' tailor-rb__note--error'}`}>{aviso.text}</p>}
        </div>
      )}
    </section>
  );
}
