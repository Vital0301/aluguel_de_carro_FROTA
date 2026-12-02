import { SetMetadata } from '@nestjs/common';
import { PapelCodigo } from './papeis.js';

export const CHAVE_PUBLICO = 'rota_publica';
export const CHAVE_PAPEIS = 'papeis_permitidos';

// Marca a rota como acessível sem login.
export const Publico = () => SetMetadata(CHAVE_PUBLICO, true);

// Restringe a rota aos papéis informados. Chamadas de serviço (X-Service-Token) não passam aqui.
export const Papeis = (...papeis: PapelCodigo[]) =>
  SetMetadata(CHAVE_PAPEIS, papeis);
