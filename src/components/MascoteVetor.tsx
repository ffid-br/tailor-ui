import React, { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../reducedMotion';

/**
 * Mascotes em vetor: um rosto quadrado de cantos retos, igual para todos, olhos brancos que seguem
 * o cursor e piscam, boca sempre verde e em curva (mexe junto com os olhos, nunca vira símbolo) e
 * o quadrado verde (o Ponto) no canto, que diz o que o agente está fazendo. A identidade de cada
 * agente é o símbolo dentro do quadrado e, em alguns, um acessório fixo.
 * Desenho aprovado em https://claude.ai/artifact/6uRqUcdkVpy9zpWecGRsio
 * Cores por variável: `--tailor-mv-corpo` e `--tailor-mv-olho` (ver `superficie`).
 */

const CORPO = 'var(--tailor-mv-corpo, var(--tailor-black))';
const OLHO = 'var(--tailor-mv-olho, var(--tailor-white))';
const VERDE = 'var(--tailor-green)';
/** Boca e detalhe verde do agente: apagam junto com o rosto no desligado. */
const BOCA = 'var(--tailor-mv-boca, var(--tailor-green))';
/** O que vai dentro do quadrado é sempre preto (ou branco no vermelho), em qualquer superfície. */
const TINTA = 'var(--tailor-black)';
const BRANCO = 'var(--tailor-white)';
const VERMELHO = 'var(--tailor-mv-vermelho, var(--tailor-red-700))';
const LARANJA = 'var(--tailor-orange-700)';
const AMARELO = 'var(--tailor-yellow-700)';
const AZUL = 'var(--tailor-blue-700)';
const CINZA = 'var(--tailor-gray-500)';
const CINZA_ESCURO = 'var(--tailor-gray-700)';

export type EstadoDoMascote =
  | 'analisando' | 'esperando' | 'feito' | 'subiu' | 'desligado'
  | 'parado' | 'cumprimentando' | 'falando' | 'erro' | 'atencao';

const TRACO = { fill: 'none', stroke: TINTA, strokeWidth: 2.4, strokeLinecap: 'square' } as const;
/** Texto centrado no quadrado (centro em 89, 19). */
const texto = (t: string, tamanho: number, cor = TINTA) => (
  <text x="89" y={19 + tamanho * 0.36} textAnchor="middle" fontSize={tamanho} fill={cor} className="tailor-mv__texto">{t}</text>
);

/** O que o quadrado mostra: símbolo preto por cima; `cor` troca o verde; `vira` é a forma em que o quadrado se transforma. */
type Selo = { simbolo: React.ReactNode; cor?: string; rapido?: boolean; vira?: React.ReactNode };

type Agente = {
  selo?: Selo;
  /** Desenhado antes do rosto (headset, rabinho, pé). */
  atras?: React.ReactNode;
  /** Desenhado por cima do rosto, antes dos olhos. */
  frente?: React.ReactNode;
  /** Sai quando há acessório: nada de dois chapéus empilhados. */
  chapeu?: React.ReactNode;
};

const AGENTES = {
  desk: {},
  pergunte: {
    selo: { simbolo: texto('?', 17) },
    atras: <polygon points="30,100 30,114 46,100" fill={CORPO} />,
  },
  pm: {
    selo: { simbolo: <g fill={TINTA}>
      <rect x="82" y="13" width="3" height="3" /><rect x="87" y="13.5" width="9" height="2" />
      <rect x="82" y="18" width="3" height="3" /><rect x="87" y="18.5" width="9" height="2" />
      <rect x="82" y="23" width="3" height="3" /><rect x="87" y="23.5" width="9" height="2" />
    </g> },
    frente: <rect x="22" y="30" width="76" height="11" fill={BOCA} />,
  },
  diretor: {
    selo: { simbolo: <polygon points="86.5,11 91.5,11 90.5,15 93.0,26 89.0,28 85.0,26 87.5,15" fill={TINTA} /> },
    frente: <>
      <rect x="36" y="51" width="22" height="22" fill="none" stroke={OLHO} strokeWidth="2.5" />
      <rect x="62" y="51" width="22" height="22" fill="none" stroke={OLHO} strokeWidth="2.5" />
      <rect x="58" y="60" width="4" height="2.5" fill={OLHO} />
    </>,
  },
  sdr: {
    atras: <>
      <path d="M18 70 V58 a42 42 0 0 1 84 0 V70" fill="none" stroke={CORPO} strokeWidth="5" />
      <rect x="13" y="58" width="10" height="18" fill={CORPO} />
      <rect x="97" y="58" width="10" height="18" fill={CORPO} />
    </>,
    frente: <>
      <path d="M22 76 q2 14 16 18" fill="none" stroke={CORPO} strokeWidth="3" />
      <rect x="34" y="90" width="7" height="7" fill={BOCA} />
    </>,
  },
  cred: {
    selo: { simbolo: <>
      <rect x="81.5" y="14" width="15" height="10" {...TRACO} />
      <rect x="81.5" y="17" width="15" height="2.5" fill={TINTA} />
    </> },
  },
  score: {
    selo: { simbolo: <>
      <polyline points="81,25 86,20 90,22 96,14" {...TRACO} />
      <polyline points="92,14 96,14 96,18" {...TRACO} />
    </> },
  },
  pilot: {
    selo: { simbolo: <polygon points="81,20.0 97,14.0 92,26.0 89,21.0" fill={TINTA} /> },
    chapeu: <g className="tailor-mv__chapeu">
      <rect x="26" y="20" width="50" height="12" fill={CORPO} />
      <rect x="18" y="30" width="66" height="4" fill={CORPO} />
      <rect x="46" y="22" width="7" height="7" fill={BOCA} />
    </g>,
  },
  flow: {
    selo: { simbolo: <polyline points="81,23 86,23 86,15 92,15 92,23 97,23" {...TRACO} /> },
  },
  bi: {
    selo: {
      simbolo: <g fill={TINTA}>
        <rect x="82.5" y="21" width="3.5" height="5" /><rect x="87.5" y="17" width="3.5" height="9" /><rect x="92.5" y="12" width="3.5" height="14" />
      </g>,
      vira: <g fill={VERDE}>
        <rect x="77" y="21" width="6" height="10" /><rect x="86" y="15" width="6" height="16" /><rect x="95" y="7" width="6" height="24" />
      </g>,
    },
    atras: <>
      <rect x="54" y="100" width="12" height="10" fill={CORPO} />
      <rect x="40" y="110" width="40" height="5" fill={CORPO} />
    </>,
  },
  rh: {
    selo: {
      simbolo: <path d="M89.0 25.0 L82.5 18.5 a3.7 3.7 0 0 1 6.5 -4.2 a3.7 3.7 0 0 1 6.5 4.2 Z" fill={TINTA} />,
      vira: <path d="M89 30 L78.5 19 A5.8 5.8 0 0 1 89 12 A5.8 5.8 0 0 1 99.5 19 Z" fill={VERDE} />,
    },
  },
  cs: {
    selo: { simbolo: <>
      <rect x="81.5" y="12.5" width="15" height="10" {...TRACO} />
      <polygon points="84,22.5 84,26.5 88,22.5" fill={TINTA} />
    </> },
  },
  vigia: {
    selo: { simbolo: <polygon points="83,12 95,12 89.0,19.0 95,26 83,26 89.0,19.0" fill={TINTA} /> },
    frente: <rect x="22" y="30" width="76" height="5" fill={BOCA} />,
  },
  agenda: {
    selo: { simbolo: <>
      <rect x="82" y="14" width="14" height="12" {...TRACO} />
      <rect x="82" y="14" width="14" height="3.5" fill={TINTA} />
      <rect x="85" y="11.5" width="2" height="4" fill={TINTA} />
      <rect x="91" y="11.5" width="2" height="4" fill={TINTA} />
    </> },
  },
} satisfies Record<string, Agente>;

export type ChaveDoAgenteVetor = keyof typeof AGENTES;

/** Olhos e boca de um olhar: os dois mexem juntos. */
type Olhar = { olhos: React.ReactNode; boca: React.ReactNode; tonto?: boolean };

/** `fixa`: pupila de olho semicerrado não segue o cursor (sairia do branco). */
const pupila = (cx: number, cy: number, r = 4, fixa = false) => (
  <circle className={fixa ? 'tailor-mv__pupila tailor-mv__pupila--fixa' : 'tailor-mv__pupila'} cx={cx} cy={cy} r={r} fill={CORPO} />
);
const aberto = (cx: number, cy = 62) => <><circle cx={cx} cy="62" r="9" fill={OLHO} />{pupila(cx, cy)}</>;
const arco = (x: number) => <path d={`M${x} 65 q8 -13 16 0`} fill="none" stroke={OLHO} strokeWidth="4" />;
const curva = (d: string, largura = 3.5) => <path d={d} fill="none" stroke={BOCA} strokeWidth={largura} strokeLinecap="round" />;
const meio = (d: string, cx: number, cy: number, r = 3.6) => <><path d={d} fill={OLHO} />{pupila(cx, cy, r, true)}</>;

const BOCA_NEUTRA = curva('M52 88 q8 4 16 0');
const SORRISO = curva('M50 85 q10 11 20 0');

const EXPRESSOES = {
  neutro: { olhos: <>{aberto(47)}{aberto(73)}</>, boca: BOCA_NEUTRA },
  feliz: { olhos: <>{arco(39)}{arco(65)}</>, boca: SORRISO },
  piscando: { olhos: <>{aberto(47)}{arco(65)}</>, boca: SORRISO },
  surpreso: {
    olhos: <>
      <circle cx="47" cy="62" r="11" fill={OLHO} />{pupila(47, 62, 3)}
      <circle cx="73" cy="62" r="11" fill={OLHO} />{pupila(73, 62, 3)}
    </>,
    boca: <ellipse cx="60" cy="90" rx="4.5" ry="5.5" fill="none" stroke={BOCA} strokeWidth="3" />,
  },
  bravo: {
    olhos: <>
      {meio('M38.4 59.5 L55.6 64.5 A9 9 0 1 1 38.4 59.5 Z', 47, 65.5)}
      {meio('M64.4 64.5 L81.6 59.5 A9 9 0 1 1 64.4 64.5 Z', 73, 65.5)}
    </>,
    boca: curva('M51 92 q9 -6 18 0'),
  },
  triste: {
    olhos: <>
      {meio('M38.4 64.5 L55.6 59.5 A9 9 0 1 1 38.4 64.5 Z', 47, 65.5)}
      {meio('M64.4 59.5 L81.6 64.5 A9 9 0 1 1 64.4 59.5 Z', 73, 65.5)}
    </>,
    boca: curva('M51 94 q9 -11 18 0'),
  },
  desconfiado: {
    olhos: <>{meio('M38 62 A9 9 0 0 0 56 62 Z', 50, 65)}{meio('M64 62 A9 9 0 0 0 82 62 Z', 76, 65)}</>,
    boca: curva('M51 90 c5 0 10 -5 18 -4'),
  },
  sonolento: {
    olhos: <>{meio('M38 64 A9 9 0 0 0 56 64 Z', 47, 67, 3)}{meio('M64 64 A9 9 0 0 0 82 64 Z', 73, 67, 3)}</>,
    boca: <path d="M56 88 q4 -4 8 0 q0 7 -4 7 q-4 0 -4 -7 Z" fill={BOCA} />,
  },
  tonto: {
    tonto: true,
    olhos: <g fill="none" stroke={OLHO} strokeWidth="2.5">
      <circle cx="47" cy="62" r="8" /><circle cx="47" cy="62" r="3.5" />
      <circle cx="73" cy="62" r="8" /><circle cx="73" cy="62" r="3.5" />
    </g>,
    boca: curva('M50 88 q2.5 -4 5 0 t5 0 t5 0 t5 0', 3),
  },
} satisfies Record<string, Olhar>;

export type ExpressaoDoMascote = keyof typeof EXPRESSOES;

/** Feito e Subiu de nível: olhos felizes e boca aberta. */
const RISO: Olhar = { olhos: EXPRESSOES.feliz.olhos, boca: <path d="M49 84 q11 3 22 0 q0 13 -11 13 q-11 0 -11 -13 Z" fill={BOCA} /> };

/** O olhar padrão de cada estado; `expressao` troca. */
const OLHAR_DO_ESTADO: Record<EstadoDoMascote, Olhar> = {
  parado: EXPRESSOES.neutro,
  cumprimentando: EXPRESSOES.piscando,
  falando: EXPRESSOES.neutro,
  analisando: EXPRESSOES.desconfiado,
  // esperando você: pupilas para cima, de olho no número
  esperando: { olhos: <>{aberto(47, 59)}{aberto(73, 59)}</>, boca: BOCA_NEUTRA },
  feito: RISO,
  subiu: RISO,
  erro: EXPRESSOES.triste,
  atencao: EXPRESSOES.surpreso,
  desligado: {
    olhos: <g fill="none" stroke={OLHO} strokeWidth="3"><path d="M39 62 q8 6 16 0" /><path d="M65 62 q8 6 16 0" /></g>,
    boca: curva('M54 89 q6 2.5 12 0'),
  },
};

/** Estado com símbolo próprio vence o do agente e o do tema. Analisando, esperando e desligado são casos à parte. */
const SELO_DO_ESTADO: Partial<Record<EstadoDoMascote, Selo>> = {
  cumprimentando: { simbolo: texto('oi', 12) },
  feito: { simbolo: <polyline points="83,19.0 87.5,23.5 95,15.0" {...TRACO} /> },
  subiu: { simbolo: <polyline points="83,22.0 89.0,15.0 95,22.0" {...TRACO} /> },
  erro: { cor: 'var(--tailor-red-700)', rapido: true, simbolo: texto('?', 17, BRANCO) },
  atencao: { cor: 'var(--tailor-red-700)', rapido: true, simbolo: texto('!', 17, BRANCO) },
};

type Acessorio = { atras?: React.ReactNode; frente?: React.ReactNode };

/** Acessório de tema no rosto. O que fica atrás do rosto é separado do que fica na frente. */
const ACESSORIOS = {
  gorro: { frente: <>
    <polygon points="24,33 72,33 56,2" fill={VERMELHO} />
    <rect x="22" y="28" width="56" height="9" fill={BRANCO} stroke={TINTA} strokeWidth="1" />
    <rect x="51" y="-4" width="11" height="11" fill={BRANCO} stroke={TINTA} strokeWidth="1" />
  </> },
  orelhas: { atras: <>
    <rect x="30" y="-4" width="14" height="38" fill={CORPO} />
    <rect x="60" y="-4" width="14" height="38" fill={CORPO} />
    <rect x="34" y="2" width="6" height="26" fill={VERDE} />
    <rect x="64" y="2" width="6" height="26" fill={VERDE} />
  </> },
  festa: { frente: <>
    <polygon points="34,32 62,32 48,2" fill={VERDE} />
    <polygon points="38,24 58,24 55,17 41,17" fill={CORPO} />
    <rect x="44" y="-4" width="8" height="8" fill={CORPO} />
  </> },
  bruxa: { frente: <>
    <polygon points="30,30 70,30 54,-4" fill={CORPO} />
    <rect x="14" y="28" width="62" height="5" fill={CORPO} />
    <rect x="32" y="22" width="36" height="5" fill={VERDE} />
  </> },
  faixa: { frente: <>
    <rect x="22" y="30" width="76" height="7" fill={VERDE} />
    <rect x="22" y="37" width="76" height="4" fill={AMARELO} />
  </> },
  capacete: {
    atras: <>
      <rect x="14" y="22" width="92" height="88" fill={AZUL} opacity=".08" />
      <rect x="14" y="22" width="92" height="88" fill="none" stroke={CINZA} strokeWidth="3" />
    </>,
    frente: <>
      <rect x="2" y="30" width="5" height="5" fill={VERDE} />
      <rect x="110" y="64" width="5" height="5" fill={VERDE} />
      <rect x="0" y="92" width="4" height="4" fill={AZUL} />
      <rect x="112" y="100" width="4" height="4" fill={BRANCO} />
    </>,
  },
  coroa: { frente: <>
    <polygon points="26,32 26,14 38,23 50,8 62,23 74,14 74,32" fill={VERDE} />
    <rect x="47" y="16" width="6" height="6" fill={CORPO} />
  </> },
} satisfies Record<string, Acessorio>;

export type AcessorioDoMascote = keyof typeof ACESSORIOS;

/** Objeto do tema: vai DENTRO do quadrado, que pode trocar de cor. */
const OBJETOS = {
  presente: { simbolo: <>
    <rect x="82" y="17" width="14" height="10" fill={TINTA} />
    <rect x="81" y="14" width="16" height="4" fill={TINTA} />
    <rect x="88.0" y="14" width="2" height="13" fill={VERDE} />
  </> },
  ovo: { simbolo: <>
    <ellipse cx="89.0" cy="20.0" rx="6" ry="8" fill={TINTA} />
    <polyline points="83.0,20.0 86.0,17.0 89.0,20.0 92.0,17.0 95.0,20.0" fill="none" stroke={VERDE} strokeWidth="1.6" />
  </> },
  bolo: { simbolo: <>
    <rect x="82" y="19" width="14" height="8" fill={TINTA} />
    <rect x="88.0" y="13" width="2" height="6" fill={TINTA} />
    <rect x="87.5" y="10" width="3" height="3" fill={LARANJA} />
  </> },
  abobora: { cor: LARANJA, simbolo: <>
    <polygon points="83,16 87,16 85,19" fill={TINTA} />
    <polygon points="91,16 95,16 93,19" fill={TINTA} />
    <polyline points="83,22 86,25 89.0,22 92,25 95,22" fill="none" stroke={TINTA} strokeWidth="2" />
  </> },
  bola: { simbolo: <>
    <circle cx="89.0" cy="19.0" r="7.5" fill={BRANCO} stroke={TINTA} strokeWidth="2" />
    <polygon points="89.0,15.5 92.3,18.0 91.0,22.0 87.0,22.0 85.7,18.0" fill={TINTA} />
  </> },
  estrela: { simbolo: <polygon points="89.0,11 91.4,17.5 97,18.0 92.6,22.0 94.0,27 89.0,24.5 84.0,27 85.4,22.0 81,18.0 86.6,17.5" fill={TINTA} /> },
  medalha: { simbolo: <>
    <polygon points="84,10 88,10 89.0,16 90,10 94,10 91.0,18 87.0,18" fill={TINTA} />
    <circle cx="89.0" cy="22" r="5" fill={TINTA} />
    <circle cx="89.0" cy="22" r="2" fill={AMARELO} />
  </> },
  // fora dos temas: o "lead quente" da proposta, para usar com `estado="falando"`
  chama: { cor: LARANJA, simbolo: <g className="tailor-mv__chama">
    <path d="M89.0 10 C92.0 15 97.0 18 96.0 23 C95.0 27 91.0 28 89.0 28 C87.0 28 83.0 27 82.0 23 C81.0 18 86.0 15 89.0 10 Z" fill="var(--tailor-red-700)" />
    <path transform="translate(0 2.5)" d="M89.0 14.05 C90.65 16.8 93.4 18.45 92.85 21.2 C92.3 23.4 90.1 23.95 89.0 23.95 C87.9 23.95 85.7 23.4 85.15 21.2 C84.6 18.45 87.35 16.8 89.0 14.05 Z" fill={AMARELO} />
  </g> },
} satisfies Record<string, Selo>;

export type ObjetoDoMascote = keyof typeof OBJETOS;

/** Tema = acessório + objeto num nome só. */
const TEMAS = {
  natal: ['gorro', 'presente'],
  pascoa: ['orelhas', 'ovo'],
  aniversario: ['festa', 'bolo'],
  halloween: ['bruxa', 'abobora'],
  copa: ['faixa', 'bola'],
  galaxia: ['capacete', 'estrela'],
  premiacao: ['coroa', 'medalha'],
} satisfies Record<string, [AcessorioDoMascote, ObjetoDoMascote]>;

export type TemaDoMascote = keyof typeof TEMAS;

export type MascoteVetorProps = {
  agente: ChaveDoAgenteVetor;
  estado: EstadoDoMascote;
  /** Em `esperando`, o número aparece dentro do quadrado. */
  selo?: number;
  expressao?: ExpressaoDoMascote;
  tema?: TemaDoMascote;
  acessorio?: AcessorioDoMascote;
  objeto?: ObjetoDoMascote;
  fala?: string;
  /** Abaixo de 48px o balão some (no dock, por exemplo); a fala segue no rótulo acessível. */
  tamanho: number;
};

// O olhar segue o cursor. Um ouvinte só para todos os mascotes da tela, um quadro de animação por
// movimento, e só variáveis CSS (sem re-render).
const olhando = new Set<SVGSVGElement>();
let quadroDoOlhar = 0;
const seguir = (e: PointerEvent) => {
  cancelAnimationFrame(quadroDoOlhar);
  quadroDoOlhar = requestAnimationFrame(() => {
    for (const svg of olhando) {
      const r = svg.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * 0.45);
      const d = Math.hypot(dx, dy) || 1, k = (Math.min(1, d / 300) * 4) / d;
      svg.style.setProperty('--tailor-mv-x', `${dx * k}px`);
      svg.style.setProperty('--tailor-mv-y', `${dy * k}px`);
    }
  });
};

/** O quadrado é desenhado em 24 e ampliado a partir do canto: 30 no desenho de 120, sempre no mesmo lugar. */
const NO_LUGAR = 'translate(77 7) scale(1.25) translate(-77 -7)';
const QUADRADINHOS = [[77, 7], [90, 7], [90, 20], [77, 20]];
const ZS = [[77, 7, 24, 15], [98, -8, 15, 10], [111, -19, 9, 6]];
const CONFETE: [number, number, string][] = [[6, 22, VERDE], [110, 46, AZUL], [2, 64, CINZA], [12, 104, VERDE], [106, 100, CINZA], [60, 4, VERDE], [36, 10, CINZA]];

/** Só o desenho; rótulo acessível e texto do estado ficam no `AgenteMascote`. */
export function MascoteVetor({ agente, estado, selo = 0, expressao, tema, acessorio, objeto, fala, tamanho }: MascoteVetorProps) {
  const a: Agente = AGENTES[agente];
  const olhar: Olhar = expressao ? EXPRESSOES[expressao] : OLHAR_DO_ESTADO[estado];
  const chaveDoAcessorio = acessorio ?? (tema && TEMAS[tema][0]);
  const aces: Acessorio | undefined = chaveDoAcessorio && ACESSORIOS[chaveDoAcessorio];
  const chaveDoObjeto = objeto ?? (tema && TEMAS[tema][1]);
  const obj: Selo | undefined = chaveDoObjeto && OBJETOS[chaveDoObjeto];
  const desligado = estado === 'desligado';
  const contagem = estado === 'esperando' && selo > 0 ? (selo > 99 ? '99+' : String(selo)) : '';
  // estado com símbolo próprio vence; depois o objeto do tema, depois o símbolo do agente; sem nada, liso
  const item: Selo | undefined = contagem ? { simbolo: texto(contagem, [15, 15, 12, 9][contagem.length]) } : SELO_DO_ESTADO[estado] ?? obj ?? a.selo;
  // Atrasos por agente, para a equipe não piscar em coro. Derivados da chave: iguais no servidor e no navegador.
  const n = [...agente].reduce((s, c) => s + c.charCodeAt(0), 0);
  const noCorpo = { animationDelay: `${(n % 30) / 10}s` };
  const noRosto = { animationDelay: `${((n * 7) % 40) / 10}s` };
  const noSelo = { animationDelay: `${((n * 3) % 20) / 10}s` };
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const svg = ref.current;
    if (!svg || prefersReducedMotion()) return;
    if (!olhando.size) addEventListener('pointermove', seguir);
    olhando.add(svg);
    return () => {
      olhando.delete(svg);
      if (!olhando.size) { removeEventListener('pointermove', seguir); cancelAnimationFrame(quadroDoOlhar); }
    };
  }, []);

  return (
    <>
      {fala && tamanho >= 48 && !desligado && <span className="tailor-mv__balao" aria-hidden="true">{fala}</span>}
      <svg ref={ref} viewBox="0 0 120 120" width={tamanho} height={tamanho} className="block overflow-visible" aria-hidden="true">
        {estado === 'subiu' && (
          <g className="tailor-mv__confete">
            {CONFETE.map(([x, y, cor], i) => <rect key={i} x={x} y={y} width="6" height="6" fill={cor} />)}
          </g>
        )}
        <g transform={estado === 'subiu' ? 'translate(0 -6)' : undefined}>
          <g className="tailor-mv__corpo"
            style={desligado ? { ...noCorpo, ['--tailor-mv-corpo' as string]: CINZA, ['--tailor-mv-olho' as string]: '#E6E6E6', ['--tailor-mv-boca' as string]: CINZA_ESCURO } : noCorpo}>
            {a.atras}
            {aces?.atras}
            <rect className="tailor-mv__rosto" x="22" y="30" width="76" height="72" fill={CORPO} />
            {a.frente}
            {!aces && a.chapeu}
            <g className={olhar.tonto ? 'tailor-mv__olhos-tontos' : 'tailor-mv__olhos'} style={noRosto}>{olhar.olhos}</g>
            {estado === 'falando'
              ? <path className="tailor-mv__boca-fala" d="M52 85 q8 -3 16 0 q0 10 -8 10 q-8 0 -8 -10 Z" fill={BOCA} />
              : <g className="tailor-mv__boca" style={noRosto}>{olhar.boca}</g>}
            {aces?.frente}
            <g className="tailor-mv__quadrado" transform={NO_LUGAR}>
              {desligado ? ZS.map(([x, y, lado, letra], i) => (
                <g key={i} className="tailor-mv__zz" style={{ animationDelay: `${i * 0.5}s` }}>
                  <rect x={x} y={y} width={lado} height={lado} fill={CINZA_ESCURO} />
                  <text x={x + lado / 2} y={y + lado / 2 + letra * 0.36} textAnchor="middle" fontSize={letra} fill="#D9D9D9" className="tailor-mv__texto">z</text>
                </g>
              )) : estado === 'analisando' ? QUADRADINHOS.map(([x, y], i) => (
                <rect key={i} className="tailor-mv__pensa" x={x} y={y} width="11" height="11" fill={VERDE} style={{ animationDelay: `${i * 0.25}s` }} />
              )) : !item ? (
                <rect className="tailor-mv__respira" x="77" y="7" width="24" height="24" fill={VERDE} style={noSelo} />
              ) : item.vira ? <>
                <g className="tailor-mv__vira-q" style={noSelo}><rect x="77" y="7" width="24" height="24" fill={VERDE} />{item.simbolo}</g>
                <g className="tailor-mv__vira-s" style={noSelo}>{item.vira}</g>
              </> : <>
                <rect className={item.rapido ? 'tailor-mv__forma tailor-mv__rapido' : 'tailor-mv__forma'} x="77" y="7" width="24" height="24" fill={item.cor ?? VERDE} style={noSelo} />
                <g className={item.rapido ? 'tailor-mv__simbolo tailor-mv__rapido' : 'tailor-mv__simbolo'} style={noSelo}>{item.simbolo}</g>
              </>}
            </g>
          </g>
        </g>
      </svg>
    </>
  );
}
