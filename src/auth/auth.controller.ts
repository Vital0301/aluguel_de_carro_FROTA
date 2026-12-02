import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { Papeis, Publico } from './decoradores.js';
import { CadastrarUsuarioDto } from './dto/cadastrar-usuario.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { PAPEL } from './papeis.js';
import type { RequisicaoAutenticada } from './guards.js';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Publico()
  @Post('auth/cadastro')
  cadastro(@Body() dados: CadastrarUsuarioDto) {
    return this.auth.cadastrarCliente(dados);
  }

  @Publico()
  @Post('auth/login')
  login(@Body() dados: LoginDto) {
    return this.auth.login(dados);
  }

  @Get('auth/me')
  me(@Req() requisicao: RequisicaoAutenticada) {
    if (!requisicao.usuario) {
      throw new UnauthorizedException('Login necessário.');
    }
    return this.auth.buscarPorId(requisicao.usuario.sub);
  }

  @Papeis(PAPEL.ADMIN)
  @Post('usuarios')
  cadastrarFuncionario(@Body() dados: CadastrarUsuarioDto) {
    return this.auth.cadastrarFuncionario(dados);
  }
}
