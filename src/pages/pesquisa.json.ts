import { documentos } from '../lib/conteudo';
export const GET = async () => Response.json(await documentos());
