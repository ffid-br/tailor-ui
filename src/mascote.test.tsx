import { fireEvent, render, screen } from '@testing-library/react';
import { AgenteMascote, EquipeCarregando, EquipeDock } from './index';

describe('AgenteMascote', () => {
  it('desenha 64 quadradinhos e diz nome, estado e pendências no rótulo', () => {
    const { container } = render(<AgenteMascote agente="desk" nome="Alfred" estado="esperando" selo={4} />);
    expect(container.querySelectorAll('.tailor-mascote__pixel')).toHaveLength(64);
    expect(container.querySelectorAll('.tailor-mascote__verde')).toHaveLength(2);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Alfred: Esperando você, 4 pendentes');
  });

  it('desligado fecha os olhos e não mostra selo zerado; estado sempre com texto', () => {
    const { container } = render(<AgenteMascote agente="pm" nome="PM" estado="desligado" mostrarEstado />);
    expect(container.querySelectorAll('.tailor-mascote__olho')).toHaveLength(0);
    expect(container.querySelector('.tailor-mascote__selo')).toBeNull();
    expect(screen.getByText('Desligado')).toBeInTheDocument();
  });
});

describe('AgenteMascote estilo vetor', () => {
  it('desenha em SVG, com o olhar do estado e a fala no rótulo', () => {
    const { container } = render(<AgenteMascote agente="desk" nome="Alfred" estilo="vetor" estado="falando" fala="Achei 3 leads." />);
    expect(container.querySelector('.tailor-mascote__pixel')).toBeNull();
    expect(container.querySelector('.tailor-mv--falando svg')).not.toBeNull();
    expect(container.querySelectorAll('.tailor-mv__pupila')).toHaveLength(2);
    expect(screen.getByRole('img')).toHaveAttribute('aria-label', 'Alfred: Falando. Achei 3 leads.');
  });

  it('agente sem mapa 8x8 sai em vetor; dormindo fecha os olhos e o quadrado vira três z', () => {
    const { container } = render(<AgenteMascote agente="sdr" nome="SDR" estado="desligado" tema="natal" />);
    expect(container.querySelector('.tailor-mv--desligado')).not.toBeNull();
    expect(container.querySelectorAll('.tailor-mv__pupila')).toHaveLength(0);
    expect(container.querySelectorAll('.tailor-mv__zz')).toHaveLength(3);
    // o gorro veste mesmo dormindo; o presente não aparece: o "z" do estado vence
    expect(container.querySelector('polygon[points="24,33 72,33 56,2"]')).not.toBeNull();
    expect(container.querySelector('.tailor-mv__simbolo')).toBeNull();
  });

  it('expressão sobrescreve o olhar do estado', () => {
    const { container } = render(<AgenteMascote agente="pm" nome="PM" estilo="vetor" estado="parado" expressao="tonto" />);
    expect(container.querySelectorAll('.tailor-mv__pupila')).toHaveLength(0);
    expect(container.querySelector('.tailor-mv__olhos-tontos')).not.toBeNull();
  });
});

describe('EquipeDock', () => {
  const agentes = [
    { chave: 'desk' as const, nome: 'Alfred', estado: 'esperando' as const, selo: 3, conteudo: <p>feed do Alfred</p> },
    { chave: 'pergunte' as const, nome: 'Pergunte', estado: 'desligado' as const },
  ];

  it('botão soma as pendências e abre o painel com uma aba por agente', () => {
    render(<EquipeDock agentes={agentes} />);
    const botao = screen.getByRole('button', { name: 'Abrir equipe, 3 pendentes' });
    expect(screen.queryByRole('tablist')).toBeNull();
    fireEvent.click(botao);
    expect(botao).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('tab')).toHaveLength(2);
    expect(screen.getByText('feed do Alfred')).toBeInTheDocument();
  });

  it('mostra quem está trabalhando junto do principal', () => {
    render(<EquipeDock estilo="vetor" agentes={[
      { chave: 'desk', nome: 'Alfred', estado: 'analisando' },
      { chave: 'sdr', nome: 'SDR', estado: 'falando' },
      { chave: 'cred', nome: 'Cred', estado: 'analisando' },
      { chave: 'bi', nome: 'BI', estado: 'desligado' },
    ]} />);
    const botao = screen.getByRole('button', { name: 'Abrir equipe, 3 trabalhando' });
    expect(botao.querySelectorAll('[role="img"]')).toHaveLength(3);
  });

  it('aba sem conteúdo diz "Em breve"', () => {
    render(<EquipeDock agentes={agentes} abertoInicial />);
    fireEvent.click(screen.getAllByRole('tab')[1]);
    expect(screen.getByText('Em breve.')).toBeInTheDocument();
    expect(screen.getAllByRole('tab')[1]).toHaveAttribute('aria-selected', 'true');
  });
});

describe('EquipeDock pelo teclado', () => {
  const agentes = (['desk', 'sdr', 'cred'] as const).map((chave) => ({ chave, nome: chave }));

  it('setas, Home e End trocam a aba e levam o foco; só a aba atual entra no Tab', () => {
    render(<EquipeDock estilo="vetor" agentes={agentes} abertoInicial />);
    const abas = screen.getAllByRole('tab');
    expect(abas.map((a) => a.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
    abas[0].focus();
    fireEvent.keyDown(abas[0], { key: 'ArrowRight' });
    expect(abas[1]).toHaveAttribute('aria-selected', 'true');
    expect(abas[1]).toHaveFocus();
    fireEvent.keyDown(abas[1], { key: 'End' });
    expect(abas[2]).toHaveFocus();
    fireEvent.keyDown(abas[2], { key: 'ArrowRight' });
    expect(abas[0]).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(abas[0], { key: 'ArrowLeft' });
    expect(abas[2]).toHaveFocus();
  });

  it('Esc fecha o painel e devolve o foco ao botão', () => {
    render(<EquipeDock agentes={agentes} abertoInicial />);
    fireEvent.keyDown(screen.getAllByRole('tab')[0], { key: 'Escape' });
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.getByRole('button', { name: 'Abrir equipe' })).toHaveFocus();
  });
});

describe('desenho do vetor', () => {
  const vetor = (props: Partial<React.ComponentProps<typeof AgenteMascote>>) =>
    render(<AgenteMascote agente="cred" nome="Cred" estilo="vetor" estado="parado" {...props} />).container;
  const cartao = 'rect[x="81.5"][y="14"]';

  it('o quadro e o quadrado verde não mudam de lugar nem de tamanho, com ou sem tema', () => {
    for (const c of [vetor({ tamanho: 24 }), vetor({ tema: 'natal', tamanho: 24 }), vetor({ estado: 'erro', tamanho: 24 })]) {
      const svg = c.querySelector('svg')!;
      expect(svg).toHaveAttribute('viewBox', '0 0 120 120');
      expect(svg).toHaveAttribute('height', '24');
      expect(svg.style.marginTop).toBe('');
      expect(c.querySelector('.tailor-mv__quadrado')).toHaveAttribute('transform', 'translate(77 7) scale(1.25) translate(-77 -7)');
      const forma = c.querySelector('.tailor-mv__forma')!;
      expect(['x', 'y', 'width', 'height'].map((k) => forma.getAttribute(k))).toEqual(['77', '7', '24', '24']);
    }
  });

  it('agente sem símbolo fica com o quadrado liso, respirando', () => {
    const c = vetor({ agente: 'desk' });
    expect(c.querySelector('.tailor-mv__respira')).not.toBeNull();
    expect(c.querySelector('.tailor-mv__forma')).toBeNull();
  });

  it('símbolo do estado vence o do agente; parado e falando mostram o do agente', () => {
    expect(vetor({}).querySelector(cartao)).not.toBeNull();
    expect(vetor({ estado: 'falando' }).querySelector(cartao)).not.toBeNull();
    expect(vetor({ estado: 'falando' }).querySelector('.tailor-mv__boca-fala')).not.toBeNull();
    const oi = vetor({ estado: 'cumprimentando' });
    expect(oi.querySelector(cartao)).toBeNull();
    expect(oi.querySelector('.tailor-mv__simbolo')).toHaveTextContent('oi');
    const pensando = vetor({ estado: 'analisando' });
    expect(pensando.querySelectorAll('.tailor-mv__pensa')).toHaveLength(4);
    expect(pensando.querySelector('.tailor-mv__balao')).toBeNull();
    expect(vetor({ estado: 'feito', tema: 'natal' }).querySelector('.tailor-mv__simbolo polyline')).toHaveAttribute('points', '83,19.0 87.5,23.5 95,15.0');
  });

  it('esperando põe o número do selo no quadrado, sem selo por cima', () => {
    const c = vetor({ estado: 'esperando', selo: 4 });
    expect(c.querySelector('.tailor-mv__simbolo')).toHaveTextContent('4');
    expect(c.querySelector('.tailor-mascote__selo')).toBeNull();
    expect(vetor({ estado: 'esperando', selo: 120 }).querySelector('.tailor-mv__simbolo')).toHaveTextContent('99+');
  });

  it('atencao é vermelho com "!"; erro, vermelho com "?"; os dois no loop rápido', () => {
    render(<AgenteMascote agente="desk" nome="Alfred" estilo="vetor" estado="atencao" mostrarEstado />);
    expect(screen.getByText('Atenção')).toBeInTheDocument();
    expect(document.querySelector('.tailor-estado__ponto--atencao')).not.toBeNull();
    for (const [estado, sinal] of [['atencao', '!'], ['erro', '?']] as const) {
      const c = vetor({ estado });
      expect(c.querySelector('.tailor-mv__forma.tailor-mv__rapido')).toHaveAttribute('fill', 'var(--tailor-red-700)');
      expect(c.querySelector('.tailor-mv__simbolo')).toHaveTextContent(sinal);
    }
  });

  it('tema põe o objeto dentro do quadrado, que pode trocar de cor', () => {
    const natal = vetor({ tema: 'natal' });
    expect(natal.querySelector(cartao)).toBeNull();
    expect(natal.querySelector('.tailor-mv__simbolo rect[x="82"][y="17"]')).not.toBeNull();
    expect(natal.querySelector('.tailor-mv__forma')).toHaveAttribute('fill', 'var(--tailor-green)');
    expect(vetor({ tema: 'halloween' }).querySelector('.tailor-mv__forma')).toHaveAttribute('fill', 'var(--tailor-orange-700)');
  });

  it('BI e RH: o quadrado vira o gráfico ou o coração', () => {
    expect(vetor({ agente: 'bi' }).querySelectorAll('.tailor-mv__vira-q, .tailor-mv__vira-s')).toHaveLength(2);
    expect(vetor({ agente: 'rh', estado: 'feito' }).querySelector('.tailor-mv__vira-s')).toBeNull();
  });

  it('quem já usa chapéu troca o chapéu pelo acessório, sem empilhar', () => {
    expect(vetor({ agente: 'pilot' }).querySelector('.tailor-mv__chapeu')).not.toBeNull();
    expect(vetor({ agente: 'pilot', tema: 'natal' }).querySelector('.tailor-mv__chapeu')).toBeNull();
  });

  it('atrasos saem da chave do agente: dois desenhos do mesmo agente são iguais', () => {
    expect(vetor({ agente: 'sdr' }).innerHTML).toBe(vetor({ agente: 'sdr' }).innerHTML);
  });
});

describe('EquipeCarregando', () => {
  it('um mascote por agente, em onda, com rótulo de status', () => {
    const { container } = render(<EquipeCarregando agentes={['vigia', 'agenda', 'diretor', 'pm']} rotulo="Preparando" />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Preparando');
    const agentes = container.querySelectorAll<HTMLElement>('.tailor-equipe-carregando__agente');
    expect(agentes).toHaveLength(4);
    expect(Array.from(agentes, (a) => a.style.animationDelay)).toEqual(['0s', '0.12s', '0.24s', '0.36s']);
    expect(container.querySelectorAll('.tailor-mv__pupila')).toHaveLength(8);
  });
});
