// Idiomas do caminho do paciente. As telas e o servidor leem esta lista; a área do doutor fica em português.
// As traduções ficam em idiomas/ (fora de public). Para incluir um idioma, veja docs/IDIOMAS.md.
//   sigla: no seletor do celular · id: guardado no cadastro e usado no endereço (/en, /en/cadastro) · lang: atributo lang da página · painel: nome em português
//   data: ordem de dia, mês e ano · ddi: código do país que já vem no telefone (os formatos ficam em formatos.js)
export const IDIOMAS = [
  { id: 'pt', sigla: 'PT', lang: 'pt-BR', nome: 'Português', painel: 'português', prefixo: '', data: 'dma', ddi: '55' },
  { id: 'en', sigla: 'EN', lang: 'en', nome: 'English', painel: 'inglês', prefixo: '/en', data: 'mda', ddi: '1' },
  { id: 'es', sigla: 'ES', lang: 'es', nome: 'Español', painel: 'espanhol', prefixo: '/es', data: 'dma', ddi: '34' },
  { id: 'fr', sigla: 'FR', lang: 'fr', nome: 'Français', painel: 'francês', prefixo: '/fr', data: 'dma', ddi: '33' },
  { id: 'it', sigla: 'IT', lang: 'it', nome: 'Italiano', painel: 'italiano', prefixo: '/it', data: 'dma', ddi: '39' },
  { id: 'zh', sigla: '中文', lang: 'zh-Hans', nome: '中文', painel: 'chinês', prefixo: '/zh', data: 'amd', ddi: '86' },
];
/** O idioma pedido ou, se for desconhecido, português. */
export const acharIdioma = (id) => IDIOMAS.find((i) => i.id === id) || IDIOMAS[0];

/** Cria a função de tradução. A chave é o próprio texto em português; {nome} é trocado pelo valor. */
export const tradutor = (textos = {}) => (texto, valores = {}) => (Object.hasOwn(textos, texto) ? textos[texto] : texto)
  .replace(/\{(\w+)\}/g, (tudo, k) => (k in valores ? valores[k] : tudo));
export const emPortugues = tradutor();
