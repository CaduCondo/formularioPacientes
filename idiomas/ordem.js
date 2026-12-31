// A ordem das traduções em cada linha das tabelas desta pasta. O português é a chave.
export const ORDEM = ['en', 'es', 'fr', 'it', 'zh'];
// Em francês, ? ! : ; e as aspas levam um espaço que não quebra a linha.
const pontuar = (texto, id) => (id === 'fr' ? texto.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0') : texto);
/** Tabela { português: [en, es, fr, it, zh] } vira { português: tradução } de um idioma. */
export const textosDe = (tabela, id) => Object.fromEntries(Object.entries(tabela).map(([pt, linha]) => [pt, pontuar(linha[ORDEM.indexOf(id)], id)]));
