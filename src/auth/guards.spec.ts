import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it } from 'vitest';
import { AutenticacaoGuard, PapeisGuard } from './guards.js';
import { CHAVE_PAPEIS, CHAVE_PUBLICO } from './decoradores.js';
import { PAPEL } from './papeis.js';

const SEGREDO = 'segredo-de-teste';
const SERVICE_TOKEN = 'token-de-servico-teste';

function contexto(
  headers: Record<string, string>,
  metadados: Record<string, unknown> = {},
) {
  const requisicao: Record<string, unknown> = { headers };
  const reflector = new Reflector();
  // Handler e classe são criados uma vez, para o Reflector ler os mesmos metadados.
  function handler() {}
  class Classe {}
  for (const [chave, valor] of Object.entries(metadados)) {
    Reflect.defineMetadata(chave, valor, handler);
  }
  const ctx = {
    switchToHttp: () => ({ getRequest: () => requisicao }),
    getHandler: () => handler,
    getClass: () => Classe,
  } as unknown as ExecutionContext;
  return { ctx, requisicao, reflector };
}

function montarAutenticacao(reflector: Reflector) {
  const jwt = new JwtService({ secret: SEGREDO });
  const config = new ConfigService({ SERVICE_TOKEN });
  return { guard: new AutenticacaoGuard(reflector, jwt, config), jwt };
}

describe('AutenticacaoGuard', () => {
  it('libera rotas públicas sem token', async () => {
    const { ctx, reflector } = contexto({}, { [CHAVE_PUBLICO]: true });
    const { guard } = montarAutenticacao(reflector);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
  });

  it('recusa rota protegida sem token', async () => {
    const { ctx, reflector } = contexto({});
    const { guard } = montarAutenticacao(reflector);
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('aceita JWT válido e grava o usuário na requisição', async () => {
    const { ctx, requisicao, reflector } = contexto({});
    const { guard, jwt } = montarAutenticacao(reflector);
    const token = await jwt.signAsync({ sub: '7', papel: PAPEL.CLIENTE });
    (requisicao.headers as Record<string, string>).authorization = `Bearer ${token}`;

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(requisicao.usuario).toMatchObject({ sub: '7', papel: PAPEL.CLIENTE });
  });

  it('recusa JWT com assinatura inválida', async () => {
    const { ctx, reflector } = contexto({ authorization: 'Bearer token.falso.aqui' });
    const { guard } = montarAutenticacao(reflector);
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('aceita X-Service-Token e marca a chamada como de serviço', async () => {
    const { ctx, requisicao, reflector } = contexto({ 'x-service-token': SERVICE_TOKEN });
    const { guard } = montarAutenticacao(reflector);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(requisicao.servico).toBe(true);
  });
});

describe('PapeisGuard', () => {
  it('libera quando o papel está na lista', () => {
    const reflector = new Reflector();
    const { ctx, requisicao } = contexto({}, { [CHAVE_PAPEIS]: [PAPEL.ADMIN, PAPEL.FUNCIONARIO] });
    requisicao.usuario = { sub: '1', papel: PAPEL.FUNCIONARIO };
    expect(new PapeisGuard(reflector).canActivate(ctx)).toBe(true);
  });

  it('nega cliente em rota de funcionário', () => {
    const reflector = new Reflector();
    const { ctx, requisicao } = contexto({}, { [CHAVE_PAPEIS]: [PAPEL.ADMIN, PAPEL.FUNCIONARIO] });
    requisicao.usuario = { sub: '3', papel: PAPEL.CLIENTE };
    expect(() => new PapeisGuard(reflector).canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('nega chamada de serviço em rota com papel exigido', () => {
    const reflector = new Reflector();
    const { ctx, requisicao } = contexto({}, { [CHAVE_PAPEIS]: [PAPEL.ADMIN] });
    requisicao.servico = true;
    expect(() => new PapeisGuard(reflector).canActivate(ctx)).toThrow(ForbiddenException);
  });

  it('deixa passar rota sem papel exigido', () => {
    const reflector = new Reflector();
    const { ctx } = contexto({});
    expect(new PapeisGuard(reflector).canActivate(ctx)).toBe(true);
  });
});
