import { render, screen, fireEvent, renderHook, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { TailorNovidades, useNovidades, useNovidadesDaApi, type TailorNovidade } from './index';

const lista = (n: number): TailorNovidade[] =>
  Array.from({ length: n }, (_, i) => ({ id: `2026-10-${String(30 - i).padStart(2, '0')}`, data: `2026-10-${String(30 - i).padStart(2, '0')}`, titulo: `Mudança ${i + 1}`, itens: [`Item ${i + 1}`], tela: i === 0 ? 'Campanhas' : undefined }));

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-11-02T12:00:00Z'));
});
afterEach(() => vi.useRealTimers());

describe('TailorNovidades', () => {
  it('conta não vistas (9+) e abrir marca vistas', () => {
    render(<TailorNovidades novidades={lista(12)} chave="crm" usuario="u1" />);
    const gatilho = screen.getByRole('button', { name: /Novidades/ });
    expect(gatilho).toHaveTextContent('9+');
    fireEvent.click(gatilho);
    expect(localStorage.getItem('tailor-novidades:crm:u1')).toBe('2026-10-30');
    expect(gatilho).not.toHaveTextContent('9+');
  });

  it('duas instâncias ficam em sincronia', () => {
    render(<><TailorNovidades novidades={lista(3)} chave="crm" rotulo="A" /><TailorNovidades novidades={lista(3)} chave="crm" rotulo="B" /></>);
    fireEvent.click(screen.getByRole('button', { name: /^A/ }));
    expect(screen.getByRole('button', { name: /^B/ })).not.toHaveTextContent('3');
  });

  it('quem nunca viu conta só os últimos 30 dias', () => {
    const velhas = [...lista(2), { id: '2026-09-01', data: '2026-09-01', titulo: 'Antiga', itens: ['x'] }];
    render(<TailorNovidades novidades={velhas} chave="crm" />);
    expect(screen.getByRole('button', { name: /Novidades/ })).toHaveTextContent('2');
  });

  it('conta só as entradas acima da última vista', () => {
    localStorage.setItem('tailor-novidades:crm:anon', '2026-10-28');
    render(<TailorNovidades novidades={lista(5)} chave="crm" />);
    expect(screen.getByRole('button', { name: /Novidades/ })).toHaveTextContent('2');
  });

  it('mostra o limite e "Ver anteriores" expande; data longa e tela aparecem', () => {
    render(<TailorNovidades novidades={lista(7)} chave="crm" limite={3} />);
    fireEvent.click(screen.getByRole('button', { name: /Novidades/ }));
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(3);
    expect(screen.getByText('30 de outubro de 2026')).toBeInTheDocument();
    expect(screen.getByText('Campanhas')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ver anteriores' }));
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(7);
    expect(screen.queryByRole('button', { name: 'Ver anteriores' })).toBeNull();
  });

  it('Esc fecha e o foco volta ao gatilho; abrir põe o foco no fechar', () => {
    render(<TailorNovidades novidades={lista(2)} chave="crm" />);
    const gatilho = screen.getByRole('button', { name: /Novidades/ });
    gatilho.focus();
    fireEvent.click(gatilho);
    expect(screen.getByRole('button', { name: 'Fechar' })).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(gatilho).toHaveFocus();
  });

  it('Tab e Shift+Tab ciclam dentro do modal', () => {
    render(<TailorNovidades novidades={lista(7)} chave="crm" limite={2} />);
    fireEvent.click(screen.getByRole('button', { name: /Novidades/ }));
    const fechar = screen.getByRole('button', { name: 'Fechar' });
    const mais = screen.getByRole('button', { name: 'Ver anteriores' });
    mais.focus();
    expect(fireEvent.keyDown(mais, { key: 'Tab' })).toBe(false);
    expect(fechar).toHaveFocus();
    expect(fireEvent.keyDown(fechar, { key: 'Tab', shiftKey: true })).toBe(false);
    expect(mais).toHaveFocus();
  });

  it('funciona com storage bloqueado', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('x'); });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('x'); });
    function T() { const { naoVistas, marcarVistas } = useNovidades(lista(3), { chave: 'a' }); return <button onClick={marcarVistas}>n{naoVistas}</button>; }
    render(<T />);
    fireEvent.click(screen.getByRole('button', { name: 'n3' }));
    expect(screen.getByRole('button', { name: 'n0' })).toBeInTheDocument();
    get.mockRestore(); set.mockRestore();
  });
});

describe('useNovidadesDaApi', () => {
  const api = { data: [{ id: 'a1', date: '2026-12-01', title: 'Filtro novo', items: ['Escolha o período.'], screen: 'Campanhas' }, { id: 'a0', date: '2026-11-20', title: 'Outro', items: ['x'], screen: null }] };
  const fallback: TailorNovidade[] = [{ id: 'f', data: '2026-10-01', titulo: 'Local', itens: ['y'] }];
  const responde = (body: unknown, ok = true) => vi.fn().mockResolvedValue({ ok, status: ok ? 200 : 500, json: async () => body });
  beforeEach(() => sessionStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('busca com token e mapeia para o formato das Novidades', async () => {
    const f = responde(api);
    vi.stubGlobal('fetch', f);
    const { result } = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x/', token: 'tk', fallback }));
    expect(result.current.carregando).toBe(true);
    await waitFor(() => expect(result.current.carregando).toBe(false));
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][0]).toBe('https://api.x/product-updates?app=crm');
    expect(f.mock.calls[0][1].headers).toEqual({ Authorization: 'Bearer tk' });
    expect(result.current.novidades).toEqual([
      { id: 'a1', data: '2026-12-01', titulo: 'Filtro novo', itens: ['Escolha o período.'], tela: 'Campanhas' },
      { id: 'a0', data: '2026-11-20', titulo: 'Outro', itens: ['x'] },
    ]);
  });

  it('sem token não busca e devolve o fallback', () => {
    const f = responde(api);
    vi.stubGlobal('fetch', f);
    const { result } = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x', token: null, fallback }));
    expect(result.current).toEqual({ novidades: fallback, carregando: false });
    expect(f).not.toHaveBeenCalled();
  });

  it('erro HTTP, erro de rede e lista vazia devolvem o fallback (padrão [])', async () => {
    for (const f of [responde({}, false), vi.fn().mockRejectedValue(new TypeError('rede')), responde({ data: [] })]) {
      vi.stubGlobal('fetch', f);
      const { result, unmount } = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x', token: 'tk', fallback }));
      await waitFor(() => expect(result.current.carregando).toBe(false));
      expect(result.current.novidades).toBe(fallback);
      unmount();
    }
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('rede')));
    const { result } = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x', token: 'tk' }));
    await waitFor(() => expect(result.current.carregando).toBe(false));
    expect(result.current.novidades).toEqual([]);
  });

  it('guarda a lista boa no sessionStorage e abre com ela na próxima vez', async () => {
    vi.stubGlobal('fetch', responde(api));
    const primeiro = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x', token: 'tk' }));
    await waitFor(() => expect(primeiro.result.current.carregando).toBe(false));
    primeiro.unmount();
    expect(JSON.parse(sessionStorage.getItem('tailor-novidades-api:crm')!)[0].id).toBe('a1');
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    const { result } = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x', token: 'tk', fallback }));
    expect(result.current.carregando).toBe(true);
    expect(result.current.novidades[0].id).toBe('a1');
  });

  it('cancela a busca ao desmontar', () => {
    const f = vi.fn((_u: string, init: RequestInit) => new Promise(() => { void init; }));
    vi.stubGlobal('fetch', f);
    const { unmount } = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x', token: 'tk' }));
    unmount();
    expect((f.mock.calls[0][1] as RequestInit).signal!.aborted).toBe(true);
  });

  it('storage bloqueado não quebra', async () => {
    const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('x'); });
    const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('x'); });
    vi.stubGlobal('fetch', responde(api));
    const { result } = renderHook(() => useNovidadesDaApi({ app: 'crm', apiUrl: 'https://api.x', token: 'tk' }));
    await waitFor(() => expect(result.current.novidades).toHaveLength(2));
    get.mockRestore(); set.mockRestore();
  });
});
