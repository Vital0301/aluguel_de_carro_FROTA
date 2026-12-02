import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { CadastrarUsuarioDto } from './dto/cadastrar-usuario.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { PAPEL, PapelCodigo } from './papeis.js';

@Injectable()
export class AuthService implements OnModuleInit {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    await this.garantirAdminPadrao();
  }

  // Cria o admin inicial a partir de ADMIN_EMAIL e ADMIN_SENHA. Não grava senha no código.
  async garantirAdminPadrao() {
    const email = this.config.get<string>('ADMIN_EMAIL')?.trim().toLowerCase();
    const senha = this.config.get<string>('ADMIN_SENHA');

    if (!email || !senha) {
      this.logger.warn(
        'ADMIN_EMAIL ou ADMIN_SENHA não definidos: admin padrão não foi criado.',
      );
      return;
    }

    const existente = await this.prisma.usuario.findUnique({
      where: { usuario_email: email },
    });
    if (existente) return;

    await this.prisma.usuario.create({
      data: {
        usuario_nome: 'Administrador',
        usuario_email: email,
        usuario_senha: await bcrypt.hash(senha, 10),
        usuario_papel: PAPEL.ADMIN,
      },
    });
    this.logger.log('Admin padrão criado.');
  }

  // Cadastro público: sempre cria cliente.
  cadastrarCliente(dados: CadastrarUsuarioDto) {
    return this.criar(dados, PAPEL.CLIENTE);
  }

  // Usado pelo admin: cria funcionário.
  cadastrarFuncionario(dados: CadastrarUsuarioDto) {
    return this.criar(dados, PAPEL.FUNCIONARIO);
  }

  async login(dados: LoginDto) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { usuario_email: dados.email.trim().toLowerCase() },
    });

    const senhaCorreta =
      usuario?.usuario_ativo === true &&
      (await bcrypt.compare(dados.senha, usuario.usuario_senha));

    if (!usuario || !senhaCorreta) {
      throw new UnauthorizedException('E-mail ou senha inválidos.');
    }

    const access_token = await this.jwt.signAsync({
      sub: usuario.usuario_id.toString(),
      papel: usuario.usuario_papel as PapelCodigo,
    });

    return { access_token, usuario: this.publico(usuario) };
  }

  async buscarPorId(id: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { usuario_id: BigInt(id) },
    });
    if (!usuario || !usuario.usuario_ativo) {
      throw new NotFoundException('Usuário não encontrado.');
    }
    return this.publico(usuario);
  }

  private async criar(dados: CadastrarUsuarioDto, papel: PapelCodigo) {
    try {
      const usuario = await this.prisma.usuario.create({
        data: {
          usuario_nome: dados.nome.trim(),
          usuario_email: dados.email.trim().toLowerCase(),
          usuario_senha: await bcrypt.hash(dados.senha, 10),
          usuario_papel: papel,
        },
      });
      return this.publico(usuario);
    } catch (erro) {
      if (
        erro instanceof Prisma.PrismaClientKnownRequestError &&
        erro.code === 'P2002'
      ) {
        throw new ConflictException('E-mail já cadastrado.');
      }
      throw erro;
    }
  }

  // Remove a senha e converte o ID para texto.
  private publico(usuario: {
    usuario_id: bigint;
    usuario_nome: string;
    usuario_email: string;
    usuario_papel: number;
    usuario_ativo: boolean;
    usuario_criado: Date;
    usuario_atualizado: Date;
  }) {
    return {
      usuario_id: usuario.usuario_id.toString(),
      usuario_nome: usuario.usuario_nome,
      usuario_email: usuario.usuario_email,
      usuario_papel: usuario.usuario_papel,
      usuario_ativo: usuario.usuario_ativo,
      usuario_criado: usuario.usuario_criado,
      usuario_atualizado: usuario.usuario_atualizado,
    };
  }
}
