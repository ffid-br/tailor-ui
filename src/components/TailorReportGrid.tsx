import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '../cn';
import type { ReportResult, SavedReport } from '../reports/types';
import { TailorChart } from './TailorChart';
import { TailorEmpty } from './TailorEmpty';
import { TailorSkeleton } from './TailorSkeleton';
import { downloadReportCsv } from '../reports/csv';

export type TailorReportGridItem = {
  saved: SavedReport; result?: ReportResult; loading?: boolean; error?: string | null;
  /** Posição e largura; sem isso vale `saved.dashboard_position` e `saved.dashboard_width`. */
  layout?: { position: number; width: 1 | 2 };
};
export type TailorReportLayout = { id: string; position: number; width: 1 | 2 }[];

export type TailorReportGridProps = {
  items: TailorReportGridItem[];
  onOpen?: (saved: SavedReport) => void;
  onEdit?: (saved: SavedReport) => void;
  /** Tira o relatório do painel (não apaga). */
  onRemove?: (saved: SavedReport) => void;
  /** Liga arrastar, mover pelo teclado e a largura. Chamada ao soltar ou mudar a largura. */
  onLayoutChange?: (layout: TailorReportLayout) => void;
  className?: string;
};

type Slot = { id: string; width: 1 | 2 };

const ordenados = (items: TailorReportGridItem[]): Slot[] =>
  items
    .map((it, i) => ({ id: it.saved.id, width: (it.layout?.width ?? it.saved.dashboard_width ?? 1) as 1 | 2, pos: it.layout?.position ?? it.saved.dashboard_position ?? i, i }))
    .sort((a, b) => a.pos - b.pos || a.i - b.i)
    .map(({ id, width }) => ({ id, width }));

/** Painel de relatórios salvos: grade responsiva, um cartão por relatório; arrasta, move com setas e muda a largura. */
export function TailorReportGrid({ items, onOpen, onEdit, onRemove, onLayoutChange, className }: TailorReportGridProps) {
  const assinatura = items.map((it) => `${it.saved.id}:${it.layout?.position ?? it.saved.dashboard_position ?? ''}:${it.layout?.width ?? it.saved.dashboard_width ?? ''}`).join('|');
  const [slots, setSlots] = useState<Slot[]>(() => ordenados(items));
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [sobre, setSobre] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const foco = useRef<string | null>(null);
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => setSlots(ordenados(items)), [assinatura]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!foco.current) return;
    raiz.current?.querySelector<HTMLElement>(`[data-alca="${CSS.escape(foco.current)}"]`)?.focus();
    foco.current = null;
  });

  const emite = (lista: Slot[]) => onLayoutChange?.(lista.map((s, position) => ({ id: s.id, position, width: s.width })));
  const nomeDe = (id: string) => items.find((it) => it.saved.id === id)?.saved.name ?? '';
  const mover = (id: string, para: number) => {
    const de = slots.findIndex((s) => s.id === id);
    const alvo = Math.max(0, Math.min(slots.length - 1, para));
    if (de < 0 || de === alvo) return;
    const lista = [...slots];
    lista.splice(alvo, 0, lista.splice(de, 1)[0]);
    setSlots(lista); emite(lista);
    setAviso(`${nomeDe(id)} movido para a posição ${alvo + 1} de ${lista.length}`);
  };
  const largura = (id: string) => {
    const lista = slots.map((s) => (s.id === id ? { ...s, width: (s.width === 1 ? 2 : 1) as 1 | 2 } : s));
    setSlots(lista); emite(lista);
    setAviso(`${nomeDe(id)} com ${lista.find((s) => s.id === id)!.width} ${lista.find((s) => s.id === id)!.width === 1 ? 'coluna' : 'colunas'}`);
  };
  const tecla = (e: React.KeyboardEvent, id: string) => {
    const i = slots.findIndex((s) => s.id === id);
    const passo = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
    if (!passo) return;
    e.preventDefault(); foco.current = id; mover(id, i + passo);
  };
  if (!items.length) return <TailorEmpty title="Nenhum relatório no painel" description="Pergunte algo acima e fixe a resposta, ou monte um relatório." />;
  const edita = !!onLayoutChange;
  return (
    <div className="tailor-rg-wrap">
      <div className={cn('tailor-rg', className)} ref={raiz}>
        {slots.map(({ id, width }) => {
          const it = items.find((x) => x.saved.id === id);
          if (!it) return null;
          const { saved, result, loading, error } = it;
          return (
            <article key={id} className={cn('tailor-rg__card', sobre === id && arrastando !== id && 'tailor-rg__card--over', arrastando === id && 'tailor-rg__card--drag')}
              data-width={width} aria-busy={loading || undefined}
              draggable={edita || undefined}
              onDragStart={edita ? (e) => { setArrastando(id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); } : undefined}
              onDragOver={edita ? (e) => { if (arrastando) { e.preventDefault(); setSobre(id); } } : undefined}
              onDrop={edita ? (e) => { e.preventDefault(); if (arrastando) mover(arrastando, slots.findIndex((s) => s.id === id)); setArrastando(null); setSobre(null); } : undefined}
              onDragEnd={edita ? () => { setArrastando(null); setSobre(null); } : undefined}>
              {edita && (
                <div className="tailor-rg__tools">
                  <button type="button" className="tailor-rg__handle" data-alca={id} aria-label={`Mover ${saved.name}`} title="Arraste ou use as setas" onKeyDown={(e) => tecla(e, id)}>
                    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M5 3h2v2H5zM9 3h2v2H9zM5 7h2v2H5zM9 7h2v2H9zM5 11h2v2H5zM9 11h2v2H9z" /></svg>
                  </button>
                  <button type="button" className="tailor-rg__link" aria-pressed={width === 2} title={`${width} ${width === 1 ? 'coluna' : 'colunas'}`} onClick={() => largura(id)}>Largura</button>
                </div>
              )}
              {loading ? <><h3 className="tailor-rg__title">{saved.name}</h3><TailorSkeleton shape="block" height="144px" label={`${saved.name}: carregando`} /></>
                : error ? <><h3 className="tailor-rg__title">{saved.name}</h3><p role="alert" className="tailor-rb__note tailor-rb__note--error">{error}</p></>
                : result ? <TailorChart result={result} heading={saved.name} height={144} showTable={false} />
                : <h3 className="tailor-rg__title">{saved.name}</h3>}
              {!result && <p className="tailor-rg__scope">{saved.visibility === 'account' ? 'Toda a conta' : 'Só você'}</p>}
              <div className="tailor-rg__actions">
                {onOpen && <button type="button" className="tailor-rg__link" onClick={() => onOpen(saved)}>Abrir</button>}
                {onEdit && saved.can_edit && <button type="button" className="tailor-rg__link" onClick={() => onEdit(saved)}>Editar</button>}
                {result && <button type="button" className="tailor-rg__link" onClick={() => downloadReportCsv(result, saved.name)}>Exportar CSV</button>}
                {onRemove && <button type="button" className="tailor-rg__link" onClick={() => onRemove(saved)}>Tirar do painel</button>}
              </div>
            </article>
          );
        })}
      </div>
      <p className="tailor-chart__sr" aria-live="polite" role="status">{aviso}</p>
    </div>
  );
}
