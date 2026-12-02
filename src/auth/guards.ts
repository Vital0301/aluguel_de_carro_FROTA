import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { CHAVE_PAPEIS, CHAVE_PUBLICO } from './decoradores.js';
import { PapelCodigo, PayloadToken } from './papeis.js';

export type RequisicaoAutenticada = Request & {
  usuario?: PayloadToken;
  servico?: boolean;
};

// Exige JWT válido ou o header X-Service-Token, a menos que a rota seja pública.
@Injectable()
export class AutenticacaoGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const publico = this.reflector.getAllAndOverride<boolean>(CHAVE_PUBLICO, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (publico) return true;

    const requisicao = context.switchToHttp().getRequest<RequisicaoAutenticada>();

    const tokenServico = requisicao.headers['x-service-token'];
    const esperado = this.config.get<string>('SERVICE_TOKEN');
    if (esperado && tokenServico === esperado) {
      requisicao.servico = true;
      return true;
    }

    const [tipo, token] = requisicao.headers.authorization?.split(' ') ?? [];
    if (tipo !== 'Bearer' || !token) {
      throw new UnauthorizedException('Login necessário.');
    }

    try {
      requisicao.usuario = await this.jwt.verifyAsync<PayloadToken>(token);
    } catch {
      throw new UnauthorizedException('Sessão inválida ou expirada.');
    }
    return true;
  }
}

// Confere o papel do usuário nas rotas que declaram @Papeis.
@Injectable()
export class PapeisGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const permitidos = this.reflector.getAllAndOverride<PapelCodigo[]>(
      CHAVE_PAPEIS,
      [context.getHandler(), context.getClass()],
    );
    if (!permitidos?.length) return true;

    const requisicao = context.switchToHttp().getRequest<RequisicaoAutenticada>();
    const papel = requisicao.usuario?.papel;
    if (!papel || !permitidos.includes(papel)) {
      throw new ForbiddenException('Acesso negado para este usuário.');
    }
    return true;
  }
}
