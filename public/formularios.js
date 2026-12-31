// Definição dos dois formulários. É a ÚNICA fonte das perguntas: a tela, a validação do servidor,
// o e-mail e a área do doutor leem daqui. Mudou uma pergunta, mudou em todo lugar.
// O português é também a chave da tradução (idiomas/formularios.js) e o valor gravado: o paciente lê a opção
// no idioma dele, mas o banco, o painel e o e-mail recebem sempre a opção em português.
//   Formulário 1: "Cadastro inicial" (Google Forms da Brain Leap Consulting).
//   Formulário 2: "Pré-triagem de lesão medular" (documento de apoio, Miami Project).
import { telefoneValido } from './formatos.js';
import { emPortugues } from './idiomas.js';

const SIM_NAO = ['Sim', 'Não'];
const SIM_PARCIAL_NAO = ['Sim', 'Parcialmente', 'Não', 'Não sei'];
const AJUDA_TELEFONE = 'Com país e DDD: +55 11 91234-5678. Se for de outro país, troque o +55.';
export const OUTRO = 'Outro';
export const LESAO_MEDULAR = 'Lesão medular';
export const VALOR_CONSULTORIA = 'US$ 320,00';

/** Formas de pagamento dos documentos da Brain Leap. O doutor liga e desliga cada uma no painel. */
export const FORMAS_PAGAMENTO = [
  { id: 'credito', nome: 'Cartão de crédito', cartao: true },
  { id: 'debito', nome: 'Cartão de débito', cartao: true },
  { id: 'zelle', nome: 'Zelle' },
  { id: 'transferencia', nome: 'Transferência bancária (wire transfer)' },
];
/** Lista para o meio de uma frase: "cartão de crédito, Zelle ou transferência bancária". */
export const fraseDasFormas = (ids, t = emPortugues, lang = 'pt-BR') => new Intl.ListFormat(lang, { type: 'disjunction' })
  .format(FORMAS_PAGAMENTO.filter((f) => ids.includes(f.id)).map((f) => { const nome = t(f.nome); return f.id === 'zelle' ? nome : nome[0].toLowerCase() + nome.slice(1); }));

/** Pergunta de escolha única com espaço para explicar com as próprias palavras. */
const escolha = (id, rotulo, opcoes = SIM_NAO, extra = {}) => ({ id, rotulo, tipo: 'unica', opcoes, detalhe: true, ...extra });
const escala = (id, rotulo) => ({ id, rotulo, tipo: 'escala', min: 0, max: 6, se: { campo: 'dor', em: ['Sim'] } });

export const CADASTRO = {
  id: 'cadastro',
  titulo: 'Cadastro inicial',
  secoes: [
    {
      id: 'termos',
      titulo: 'Termos do serviço',
      termos: true, // a tela mostra o texto de TERMOS antes das perguntas
      campos: [
        {
          id: 'concordancias',
          rotulo: 'Marque os itens abaixo se estiver de acordo',
          tipo: 'aceites',
          obrigatorio: true,
          opcoes: [
            'Declaro que li e concordo com os termos e condições do serviço.',
            'Estou ciente de que a contratação não garante minha participação em ensaios clínicos.',
            'Autorizo o compartilhamento das informações clínicas necessárias com as instituições de pesquisa, para fins de avaliação de elegibilidade, conforme a política de privacidade.',
            `Concordo com o valor de ${VALOR_CONSULTORIA} referente à prestação do serviço de consultoria.`,
          ],
        },
      ],
    },
    {
      id: 'dados',
      titulo: 'Dados do paciente',
      campos: [
        { id: 'nome', rotulo: 'Nome completo', tipo: 'texto', obrigatorio: true, auto: 'name', max: 120 },
        { id: 'nascimento', rotulo: 'Data de nascimento', tipo: 'data', obrigatorio: true, auto: 'bday', meia: true, ajuda: 'Dia, mês e ano: 31/12/1980' },
        { id: 'telefone', rotulo: 'WhatsApp', tipo: 'tel', obrigatorio: true, auto: 'tel', meia: true, ajuda: AJUDA_TELEFONE },
        { id: 'email', rotulo: 'E-mail', tipo: 'email', obrigatorio: true, auto: 'email', max: 160 },
        { id: 'endereco', rotulo: 'Endereço', tipo: 'texto', obrigatorio: true, auto: 'address-line1', max: 200 },
        { id: 'complemento', rotulo: 'Complemento (suíte, apto, sala)', tipo: 'texto', auto: 'address-line2', max: 100, meia: true },
        { id: 'cep', rotulo: 'CEP ou código postal', tipo: 'texto', obrigatorio: true, auto: 'postal-code', max: 20, meia: true },
        { id: 'cidade', rotulo: 'Cidade', tipo: 'texto', obrigatorio: true, auto: 'address-level2', max: 100, meia: true },
        { id: 'estado', rotulo: 'Estado', tipo: 'texto', obrigatorio: true, auto: 'address-level1', max: 60, meia: true },
      ],
    },
    {
      id: 'interesse',
      titulo: 'Pesquisa de interesse',
      campos: [
        {
          id: 'trial',
          rotulo: 'Inclusão no seguinte trial',
          tipo: 'multipla',
          obrigatorio: true,
          ajuda: 'Marque uma ou mais opções.',
          opcoes: ['Parkinson', LESAO_MEDULAR, 'Alzheimer', 'Epilepsia', 'Esclerose múltipla', 'ELA (esclerose lateral amiotrófica)', OUTRO],
        },
        { id: 'trial_outro', rotulo: 'Qual condição?', tipo: 'texto', obrigatorio: true, max: 200, se: { campo: 'trial', em: [OUTRO] } },
      ],
    },
  ],
};

export const TRIAGEM = {
  id: 'triagem',
  titulo: 'Pré-triagem de lesão medular',
  secoes: [
    {
      id: 'pessoais',
      titulo: 'Dados pessoais',
      campos: [
        { id: 'nome', rotulo: 'Nome', tipo: 'texto', obrigatorio: true, max: 80, meia: true },
        { id: 'sobrenome', rotulo: 'Sobrenome', tipo: 'texto', obrigatorio: true, max: 100, meia: true },
        { id: 'genero', rotulo: 'Gênero', tipo: 'unica', opcoes: ['Masculino', 'Feminino', OUTRO], obrigatorio: true, ajuda: 'Define as perguntas de saúde sexual.' },
        { id: 'ano_nascimento', rotulo: 'Ano de nascimento', tipo: 'ano', obrigatorio: true, meia: true },
        { id: 'telefone', rotulo: 'WhatsApp', tipo: 'tel', obrigatorio: true, meia: true, ajuda: AJUDA_TELEFONE },
        { id: 'email', rotulo: 'E-mail', tipo: 'email', obrigatorio: true, max: 160 },
        { id: 'endereco', rotulo: 'Endereço residencial', tipo: 'texto', max: 300 },
        { id: 'cidade', rotulo: 'Cidade', tipo: 'texto', obrigatorio: true, max: 100, meia: true },
        { id: 'estado', rotulo: 'Estado', tipo: 'texto', max: 60, meia: true },
        { id: 'cep', rotulo: 'CEP ou código postal', tipo: 'texto', max: 20, meia: true },
        { id: 'pais', rotulo: 'País', tipo: 'texto', obrigatorio: true, max: 60, meia: true, auto: 'country-name' },
        { id: 'altura', rotulo: 'Altura atual (cm)', tipo: 'numero', min: 40, max: 250, meia: true, ajuda: 'Exemplo: 175' },
        { id: 'peso', rotulo: 'Peso atual', tipo: 'numero', min: 2, max: 700, meia: true, unidades: ['kg', 'lb'] },
      ],
    },
    {
      id: 'lesao',
      titulo: 'Informações sobre a lesão medular',
      campos: [
        { id: 'lesao_ano', rotulo: 'Ano da lesão', tipo: 'ano', obrigatorio: true, terco: true },
        { id: 'lesao_mes', rotulo: 'Mês da lesão', tipo: 'lista', terco: true, opcoes: ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'] },
        { id: 'lesao_dia', rotulo: 'Dia da lesão', tipo: 'numero', min: 1, max: 31, inteiro: true, terco: true },
        { id: 'lesao_causa', rotulo: 'Causa da lesão medular', tipo: 'longo', obrigatorio: true },
        escolha('traumatismo', 'Você também sofreu traumatismo craniano?', ['Sim', 'Não', 'Não sei']),
        { id: 'lesao_local', rotulo: 'Qual é a localização da lesão medular?', tipo: 'texto', obrigatorio: true, max: 200, ajuda: 'O nível indicado no laudo, como T6 ou C5 a C7. Se não souber, escreva "não sei".' },
        escolha('ventilador', 'Utiliza ventilador mecânico ou marcapasso diafragmático para respirar?'),
      ],
    },
    {
      id: 'sensibilidade',
      titulo: 'Sensibilidade e função motora',
      campos: [
        escolha('toque', 'Consegue sentir o toque abaixo do nível da lesão?', SIM_PARCIAL_NAO),
        escolha('toque_anal', 'Possui sensibilidade ao toque na região anal?', SIM_PARCIAL_NAO),
        escolha('esfincter', 'Consegue contrair voluntariamente o esfíncter anal?', SIM_PARCIAL_NAO),
        escolha('pontiagudo', 'Consegue diferenciar um estímulo pontiagudo de um rombo abaixo do nível da lesão?', SIM_PARCIAL_NAO, { ajuda: 'Por exemplo, as duas extremidades de um alfinete.' }),
        escolha('braco_esquerdo', 'Consegue elevar completamente o braço esquerdo acima da cabeça?', SIM_PARCIAL_NAO),
        escolha('braco_direito', 'Consegue elevar completamente o braço direito acima da cabeça?', SIM_PARCIAL_NAO),
        escolha('ficar_em_pe', 'Consegue ficar em pé?', ['Sim', 'Com ajuda', 'Não']),
        { id: 'locomocao', rotulo: 'Qual dispositivo utiliza como principal meio de locomoção?', tipo: 'texto', max: 200, ajuda: 'Por exemplo: cadeira de rodas manual, cadeira motorizada, andador, muletas ou nenhum.' },
      ],
    },
    {
      id: 'espasticidade',
      titulo: 'Espasticidade',
      campos: [
        escolha('espasticidade', 'Apresenta espasticidade?', SIM_NAO, { ajuda: 'Aumento involuntário do tônus muscular.' }),
        { id: 'espasticidade_periodos', rotulo: 'Em quais períodos ela representa um problema?', tipo: 'multipla', opcoes: ['Manhã', 'Meio do dia', 'Noite', 'Durante o sono', 'Nunca'], exclusiva: 'Nunca', se: { campo: 'espasticidade', em: ['Sim'] } },
        { id: 'espasticidade_regioes', rotulo: 'Em quais regiões do corpo?', tipo: 'multipla', opcoes: ['Cabeça', 'Pescoço e ombros', 'Braços e mãos', 'Tórax, abdômen e genitais', 'Costas', 'Nádegas e quadris', 'Coxas', 'Pernas e pés'], se: { campo: 'espasticidade', em: ['Sim'] } },
        { id: 'espasticidade_controle', rotulo: 'Como controla a espasticidade?', tipo: 'multipla', detalhe: true, opcoes: ['Medicamentos prescritos', 'Medicamentos sem prescrição', 'Exercícios físicos', 'Vibração', 'Outros', 'Nenhum tratamento'], exclusiva: 'Nenhum tratamento', se: { campo: 'espasticidade', em: ['Sim'] } },
      ],
    },
    {
      id: 'dor',
      titulo: 'Avaliação da dor',
      campos: [
        escolha('dor', 'Você apresenta dor?'),
        escala('dor_limita', 'Quanto limita suas atividades para evitar a piora da dor?'),
        escala('dor_social', 'Quanto a dor modificou sua capacidade de participar de atividades recreativas e sociais?'),
        escala('dor_familia', 'Quanto a dor modificou sua satisfação ou prazer nas atividades familiares?'),
        escala('dor_diaria', 'Quanto a dor interferiu nas atividades diárias durante a última semana?'),
        escala('dor_humor', 'Quanto a dor interferiu no humor durante a última semana?'),
        escala('dor_sono', 'Quanto a dor interferiu na capacidade de ter uma boa noite de sono?'),
        { id: 'dor_tipos', rotulo: 'Quantos tipos diferentes de dor apresenta?', tipo: 'longo', ajuda: 'Se quiser, descreva cada uma e onde ela fica.', se: { campo: 'dor', em: ['Sim'] } },
      ],
    },
    {
      id: 'atividade',
      titulo: 'Atividade física e reabilitação',
      campos: [
        escolha('gosta_exercicio', 'Gosta de praticar exercícios físicos?'),
        escolha('programa_exercicio', 'Participa atualmente de algum programa de exercícios?'),
        { id: 'frequencia_exercicio', rotulo: 'Com que frequência pratica exercícios durante a semana?', tipo: 'texto', max: 200 },
        {
          id: 'modalidades', rotulo: 'Quais modalidades pratica?', tipo: 'multipla', detalhe: true,
          opcoes: [
            'Exercícios individuais para condicionamento físico e saúde (braços, musculação)',
            'Exercícios recreativos (tênis em cadeira de rodas, ciclismo manual, rúgbi)',
            'Esportes competitivos (corridas em cadeira de rodas, rúgbi, modalidades paralímpicas)',
            'Ciclismo com estimulação elétrica (RTI, TTA ou MotoMed)',
            'Exercícios passivos de amplitude de movimento',
            'Vibração de corpo inteiro',
            'Outros',
          ],
        },
      ],
    },
    {
      id: 'urinaria',
      titulo: 'Função urinária',
      campos: [
        escolha('bexiga_percebe', 'Consegue perceber quando precisa esvaziar a bexiga?', SIM_PARCIAL_NAO),
        { id: 'bexiga_metodo', rotulo: 'Qual é o principal método utilizado para esvaziar a bexiga?', tipo: 'texto', max: 200 },
        escolha('perda_urina', 'Apresentou perda involuntária de urina nos últimos três meses?'),
      ],
    },
    {
      id: 'intestinal',
      titulo: 'Função intestinal',
      campos: [
        escolha('intestino_percebe', 'Consegue perceber quando precisa evacuar?', SIM_PARCIAL_NAO),
        { id: 'intestino_rotina', rotulo: 'Quais procedimentos fazem parte da rotina intestinal?', tipo: 'multipla', detalhe: true, opcoes: ['Evacuação normal sem dispositivos ou substâncias auxiliares', 'Esforço abdominal', 'Estimulação digital anorretal', 'Supositórios', 'Evacuação manual', 'Minienema', 'Enema', 'Colostomia', 'Estimulação das raízes sacrais anteriores', 'Outros'] },
        { id: 'intestino_tempo', rotulo: 'Tempo médio necessário para completar a rotina intestinal', tipo: 'texto', max: 200 },
        { id: 'intestino_frequencia', rotulo: 'Frequência de evacuação', tipo: 'texto', max: 200 },
        { id: 'incontinencia_fecal', rotulo: 'Frequência de episódios de incontinência fecal', tipo: 'texto', max: 200 },
        escolha('absorvente', 'Necessita utilizar absorvente ou tampão anal?'),
        { id: 'problemas_anais', rotulo: 'Já apresentou algum dos seguintes problemas anais?', tipo: 'multipla', detalhe: true, opcoes: ['Nenhum', 'Hemorroidas', 'Feridas perianais', 'Fissuras', 'Prolapso retal', 'Outros'], exclusiva: 'Nenhum' },
      ],
    },
    {
      id: 'sexual_masculina',
      titulo: 'Função sexual masculina',
      intima: true,
      se: { campo: 'genero', em: ['Masculino', OUTRO] },
      campos: [
        escolha('erecao', 'Consegue ter uma ereção?', SIM_PARCIAL_NAO),
        escolha('erecao_recurso', 'Necessita de algum recurso para manter a ereção?'),
        escolha('ejaculacao', 'Consegue ejacular?', SIM_PARCIAL_NAO),
        escolha('ejaculacao_recurso', 'Necessita de algum recurso para ejacular (vibrador, estimulação elétrica ou outro)?'),
        escolha('orgasmo_m', 'Consegue atingir o orgasmo?', SIM_PARCIAL_NAO),
        escolha('interferencia_m', 'Problemas urinários ou intestinais interferem na atividade sexual?'),
        escolha('filho', 'Teve algum filho biológico após a lesão medular?', SIM_NAO, { detalhe: false }),
        { id: 'concepcao', rotulo: 'Qual método foi utilizado para conceber a criança?', tipo: 'texto', max: 200, se: { campo: 'filho', em: ['Sim'] } },
      ],
    },
    {
      id: 'sexual_feminina',
      titulo: 'Função sexual feminina',
      intima: true,
      se: { campo: 'genero', em: ['Feminino', OUTRO] },
      campos: [
        escolha('lubrificacao', 'Apresenta lubrificação vaginal durante a estimulação sexual?', SIM_PARCIAL_NAO),
        escolha('orgasmo_f', 'Consegue atingir o orgasmo?', SIM_PARCIAL_NAO),
        escolha('interferencia_f', 'Problemas urinários ou intestinais interferem na atividade sexual?'),
        escolha('parto', 'Deu à luz após a lesão medular?'),
        escolha('menstruacao', 'Apresenta alguma sensibilidade ou sensação durante o período menstrual?', ['Sim', 'Não', 'Não se aplica']),
      ],
    },
    {
      id: 'complementares',
      titulo: 'Informações complementares',
      campos: [
        escolha('veterano', 'É veterano das Forças Armadas?', SIM_NAO, { detalhe: false }),
        escolha('atualizacoes', 'Tem interesse em receber atualizações sobre as pesquisas do Miami Project?', SIM_NAO, { detalhe: false }),
      ],
    },
  ],
};

export const FORMULARIOS = { cadastro: CADASTRO, triagem: TRIAGEM };

// ---------- Regras ----------
const vazio = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
const aparece = (item, r) => {
  if (!item.se) return true;
  const v = r[item.se.campo];
  return Array.isArray(v) ? v.some((x) => item.se.em.includes(x)) : item.se.em.includes(v);
};
export const secoesVisiveis = (form, r) => form.secoes.filter((s) => aparece(s, r));
export const camposVisiveis = (secao, r) => secao.campos.filter((c) => aparece(c, r));

export function anoAtual() { return new Date().getFullYear(); }

/** Devolve a mensagem de erro de um campo, no idioma de `t`, ou null. */
export function erroDoCampo(c, valor, t = emPortugues) {
  if (vazio(valor)) {
    if (!c.obrigatorio) return null;
    if (c.tipo === 'aceites') return t('Para continuar, é preciso concordar com todos os itens.');
    return ['unica', 'multipla', 'lista'].includes(c.tipo) ? t('Escolha uma opção.') : t('Preencha este campo.');
  }
  const lista = ['multipla', 'aceites'].includes(c.tipo);
  if (lista !== Array.isArray(valor)) return t('Resposta inválida.');
  if (lista) {
    if (valor.length > c.opcoes.length || !valor.every((v) => c.opcoes.includes(v))) return t('Opção inválida.');
    if (c.tipo === 'aceites' && !c.opcoes.every((o) => valor.includes(o))) return t('Para continuar, é preciso concordar com todos os itens.');
    return null;
  }
  const v = String(valor);
  switch (c.tipo) {
    case 'unica': case 'lista': return c.opcoes.includes(v) ? null : t('Opção inválida.');
    case 'email': return /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(v) && v.length <= (c.max || 160) ? null : t('Confira o e-mail. Exemplo: nome@exemplo.com');
    case 'tel': return telefoneValido(v) ? null : t('Confira o número e o código do país. Exemplo: +55 11 91234-5678');
    case 'data': {
      const m = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
      const d = m && new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      const existe = d && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
      return existe && +m[1] >= 1900 && d <= new Date() ? null : t('Confira a data. Use dia, mês e ano: DD/MM/AAAA.');
    }
    case 'ano': return /^\d{4}$/.test(v) && +v >= 1900 && +v <= anoAtual() ? null : t('Informe um ano entre 1900 e {ano}.', { ano: anoAtual() });
    case 'numero': case 'escala': {
      const n = Number(v.replace(',', '.'));
      if (!Number.isFinite(n) || n < c.min || n > c.max) return t('Informe um número entre {min} e {max}.', c);
      return (c.inteiro || c.tipo === 'escala') && !Number.isInteger(n) ? t('Informe um número inteiro.') : null;
    }
    default: { const max = c.max || 2000; return v.length > max ? t('Use no máximo {max} caracteres.', { max }) : null; }
  }
}

/** Valida e limpa: só saem perguntas conhecidas e visíveis. Devolve { erros, limpas }. */
export function validar(form, respostas, secoes = null, t = emPortugues) {
  const entrada = respostas && typeof respostas === 'object' && !Array.isArray(respostas) ? respostas : {};
  const r = {};
  for (const [k, v] of Object.entries(entrada)) r[k] = typeof v === 'string' ? v.trim() : v;
  const erros = {};
  const limpas = {};
  for (const s of secoes || secoesVisiveis(form, r)) {
    for (const c of camposVisiveis(s, r)) {
      const v = r[c.id];
      const erro = erroDoCampo(c, v, t);
      if (erro) { erros[c.id] = erro; continue; }
      if (vazio(v)) continue;
      limpas[c.id] = Array.isArray(v) ? [...new Set(v)] : String(v);
      if (c.unidades) limpas[`${c.id}_unidade`] = c.unidades.includes(r[`${c.id}_unidade`]) ? r[`${c.id}_unidade`] : c.unidades[0];
      const detalhe = r[`${c.id}_detalhe`];
      if (c.detalhe && typeof detalhe === 'string' && detalhe) limpas[`${c.id}_detalhe`] = detalhe.slice(0, 1000);
    }
  }
  return { erros, limpas };
}

export function pesEPolegadas(cm, t = emPortugues) {
  const pol = Math.round(Number(String(cm).replace(',', '.')) / 2.54);
  return t('{pes} pés e {pol} pol', { pes: Math.floor(pol / 12), pol: pol % 12 });
}

/** Texto de uma resposta para leitura humana (área do doutor e e-mail). '' = não respondeu. */
export function textoDaResposta(c, r) {
  const v = r[c.id];
  if (vazio(v)) return '';
  let t = Array.isArray(v) ? v.join(c.tipo === 'aceites' ? '\n' : ', ') : String(v);
  if (c.tipo === 'data') t = t.split('-').reverse().join('/');
  if (c.tipo === 'escala') t = `${t} de ${c.max}`;
  if (c.unidades) t += ` ${r[`${c.id}_unidade`] || c.unidades[0]}`;
  if (c.id === 'altura') t = `${t} cm (${pesEPolegadas(v)})`;
  const d = r[`${c.id}_detalhe`];
  return d ? `${t}. ${d}` : t;
}

/** Formulário respondido em seções prontas para mostrar: [{ titulo, itens: [{ rotulo, texto }] }]. */
export function resumo(form, r) {
  return secoesVisiveis(form, r).map((s) => ({
    titulo: s.titulo,
    itens: camposVisiveis(s, r).map((c) => ({ rotulo: c.rotulo, texto: textoDaResposta(c, r) })),
  }));
}

/** Traz para o formulário 2 o que o paciente já respondeu no 1. */
export function aproveitarCadastro(cad) {
  const partes = String(cad.nome || '').trim().split(/\s+/);
  return {
    nome: partes[0] || '',
    sobrenome: partes.slice(1).join(' '),
    ano_nascimento: String(cad.nascimento || '').slice(0, 4),
    telefone: cad.telefone || '',
    email: cad.email || '',
    endereco: [cad.endereco, cad.complemento].filter(Boolean).join(', '),
    cidade: cad.cidade || '',
    estado: cad.estado || '',
    cep: cad.cep || '',
  };
}
