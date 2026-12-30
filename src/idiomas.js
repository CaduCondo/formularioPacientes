// Traduções no servidor: erros dos campos e o nome da consultoria na página do Square.
import { TEXTOS } from '../idiomas/formularios.js';
import { IDIOMAS, acharIdioma, tradutor } from '../public/idiomas.js';
import { textosDe } from '../idiomas/ordem.js';

const tradutores = Object.fromEntries(IDIOMAS.map(({ id }) => [id, tradutor(id === 'pt' ? {} : textosDe(TEXTOS, id))]));
export const traducao = (id) => tradutores[acharIdioma(id).id];
