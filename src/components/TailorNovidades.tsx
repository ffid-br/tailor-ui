import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../cn';
import { useTailorLocale } from '../i18n';

export type TailorNovidade = {
  id: string;
  /** YYYY-MM-DD */
  data: string;
  titulo: string;
  itens: string[];
  /** Tela a que a mudança se refere (ex.: "Campanhas"). */
  tela?: string;
};

const chaveDe = (chave: string, usuario?: string) => `tailor-novidades:${chave}:${usuario || 'anon'}`;
const EVENTO = 'tailor-novidades-vistas';
const desde30Dias = () => new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
const ler = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };

/**
 * Quantas novidades (lista com a mais recente primeiro) são mais novas que a última vista.
 * Nunca viu: só as dos últimos 30 dias, para o histórico antigo não chegar como novo. Guarda o id mais recente visto no localStorage; storage bloqueado só não lembra.
 */
export function useNovidades(novidades: TailorNovidade[], { chave, usuario }: { chave: string; usuario?: string }) {
  const k = chaveDe(chave, usuario);
  const [visto, setVisto] = useState<string | null>(() => ler(k));
  useEffect(() => {
    setVisto(ler(k));
    // Duas instâncias (barra do celular + lateral) ficam em sincronia; 'storage' cobre outras abas.
    const doEvento = (e: Event) => { const d = (e as CustomEvent<{ k: string; id: string }>).detail; if (d?.k === k) setVisto(d.id); };
    const daAba = () => setVisto(ler(k));
    window.addEventListener(EVENTO, doEvento);
    window.addEventListener('storage', daAba);
    return () => { window.removeEventListener(EVENTO, doEvento); window.removeEventListener('storage', daAba); };
  }, [k]);
  const i = visto ? novidades.findIndex((n) => n.id === visto) : -1;
  // id fora da lista (entrada removida): ids começam pela data, então compara como texto.
  const naoVistas = !visto ? novidades.filter((n) => n.data >= desde30Dias()).length : i === -1 ? novidades.filter((n) => n.id > visto).length : i;
  const marcarVistas = useCallback(() => {
    const id = novidades[0]?.id;
    if (!id) return;
    setVisto(id);
    try { localStorage.setItem(k, id); } catch { /* sem storage: só não lembra */ }
    window.dispatchEvent(new CustomEvent(EVENTO, { detail: { k, id } }));
  }, [k, novidades]);
  return { naoVistas, marcarVistas };
}

type ProductUpdate = { id: string; date: string; title: string; items?: string[]; screen?: string | null };
const SEM_NOVIDADES: TailorNovidade[] = [];
const cacheDe = (app: string) => `tailor-novidades-api:${app}`;
const lerCache = (app: string): TailorNovidade[] | null => {
  try { const v = sessionStorage.getItem(cacheDe(app)); return v ? JSON.parse(v) : null; } catch { return null; }
};
const gravarCache = (app: string, lista: TailorNovidade[] | null) => {
  try { if (lista) sessionStorage.setItem(cacheDe(app), JSON.stringify(lista)); else sessionStorage.removeItem(cacheDe(app)); } catch { /* sem storage: só não guarda */ }
};

/**
 * Novidades publicadas pela API (`GET {apiUrl}/product-updates?app=<app>`), já no formato de `useNovidades`.
 * Sem token não busca. Erro de rede/HTTP fica com a última lista boa da sessão (sessionStorage) ou o `fallback`; lista vazia devolve o `fallback`.
 */
export function useNovidadesDaApi({ app, apiUrl, token, fallback = SEM_NOVIDADES }: { app: string; apiUrl: string; token?: string | null; fallback?: TailorNovidade[] }) {
  const [lista, setLista] = useState<TailorNovidade[] | null>(() => (token ? lerCache(app) : null));
  const [carregando, setCarregando] = useState(() => !!token);
  useEffect(() => {
    if (!token) { setLista(null); setCarregando(false); return; }
    setLista(lerCache(app));
    setCarregando(true);
    const ctrl = new AbortController();
    fetch(`${apiUrl.replace(/\/+$/, '')}/product-updates?app=${encodeURIComponent(app)}`, { headers: { Authorization: `Bearer ${token}` }, signal: ctrl.signal })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json() as Promise<{ data?: ProductUpdate[] }>; })
      .then((body) => {
        const novas: TailorNovidade[] = (Array.isArray(body?.data) ? body.data : []).map((u) => ({
          id: u.id, data: u.date, titulo: u.title, itens: Array.isArray(u.items) ? u.items : [], ...(u.screen ? { tela: u.screen } : {}),
        }));
        const boa = novas.length ? novas : null;
        gravarCache(app, boa);
        setLista(boa);
        setCarregando(false);
      })
      .catch(() => { if (!ctrl.signal.aborted) setCarregando(false); });
    return () => ctrl.abort();
  }, [app, apiUrl, token]);
  return { novidades: lista ?? fallback, carregando };
}

export type TailorNovidadesDialogProps = {
  aberto: boolean;
  onFechar: () => void;
  /** Mais recente primeiro. */
  novidades: TailorNovidade[];
  /** Quantas aparecem de início; o resto fica atrás de "Ver anteriores". Padrão: 5. */
  limite?: number;
  titulo?: string;
  subtitulo?: string;
};

/** Modal com o changelog do app. Esc, clique fora e o botão fechar devolvem o foco a quem abriu. */
export function TailorNovidadesDialog({ aberto, onFechar, novidades, limite = 5, titulo, subtitulo }: TailorNovidadesDialogProps) {
  const { messages, locale } = useTailorLocale();
  const [todas, setTodas] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const onFecharRef = useRef(onFechar);
  onFecharRef.current = onFechar;

  useEffect(() => {
    if (!aberto) return;
    const gatilho = document.activeElement as HTMLElement | null;
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return onFecharRef.current();
      if (e.key !== 'Tab') return;
      const foco = caixa.current?.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!foco?.length) return;
      const primeiro = foco[0], ultimo = foco[foco.length - 1], atual = document.activeElement;
      if (!caixa.current?.contains(atual)) { e.preventDefault(); primeiro.focus(); }
      else if (e.shiftKey && atual === primeiro) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && atual === ultimo) { e.preventDefault(); primeiro.focus(); }
    };
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('keydown', tecla); gatilho?.focus?.(); setTodas(false); };
  }, [aberto]);

  if (!aberto || typeof document === 'undefined') return null;
  const visiveis = todas ? novidades : novidades.slice(0, limite);
  const sub = subtitulo ?? messages.newsSubtitle;
  const data = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  return createPortal(
    <div className="tailor-nov__overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div ref={caixa} className="tailor-nov" role="dialog" aria-modal="true" aria-labelledby="tailor-nov-titulo">
        <header className="tailor-nov__head">
          <div>
            <h2 id="tailor-nov-titulo" className="tailor-nov__title">{titulo ?? messages.news}</h2>
            {sub && <p className="tailor-nov__sub">{sub}</p>}
          </div>
          <button ref={fechar} type="button" className="tailor-nov__close" aria-label={messages.close} onClick={onFechar}>
            <svg viewBox="-12 -12 24 24" width={16} height={16} aria-hidden="true"><path d="M-8 -8L8 8M8 -8L-8 8" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="square" /></svg>
          </button>
        </header>
        <div className="tailor-nov__body">
          {visiveis.map((n) => (
            <section key={n.id} className="tailor-nov__entry">
              <p className="tailor-nov__meta">
                <time dateTime={n.data}>{data(n.data)}</time>
                {n.tela && <span className="tailor-nov__tela">{n.tela}</span>}
              </p>
              <h3 className="tailor-nov__entry-title">{n.titulo}</h3>
              <ul className="tailor-nov__list">{n.itens.map((item) => <li key={item}>{item}</li>)}</ul>
            </section>
          ))}
          {!todas && novidades.length > limite && (
            <button type="button" className="tailor-nov__more" onClick={() => setTodas(true)}>{messages.seePrevious}</button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export type TailorNovidadesProps = {
  novidades: TailorNovidade[];
  /** Identifica o app no localStorage (ex.: "crm"). */
  chave: string;
  usuario?: string;
  limite?: number;
  /** Texto do gatilho. Padrão: "Novidades". */
  rotulo?: string;
  className?: string;
};

/** Gatilho compacto + modal. Contador verde com as não vistas (9+); abrir marca tudo como visto. */
export function TailorNovidades({ novidades, chave, usuario, limite, rotulo, className }: TailorNovidadesProps) {
  const { messages } = useTailorLocale();
  const { naoVistas, marcarVistas } = useNovidades(novidades, { chave, usuario });
  const [aberto, setAberto] = useState(false);
  const texto = rotulo ?? messages.news;
  return (
    <>
      <button type="button" className={cn('tailor-nov__trigger', className)} onClick={() => { setAberto(true); marcarVistas(); }}>
        <span className="tailor-nov__dot" aria-hidden="true" />
        {texto}
        {naoVistas > 0 && (
          <span className="tailor-nov__count" aria-label={messages.unseen(String(naoVistas))}>{naoVistas > 9 ? '9+' : naoVistas}</span>
        )}
      </button>
      <TailorNovidadesDialog aberto={aberto} onFechar={() => setAberto(false)} novidades={novidades} limite={limite} titulo={texto} />
    </>
  );
}
