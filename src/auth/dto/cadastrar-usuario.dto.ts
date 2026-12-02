import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CadastrarUsuarioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(155)
  nome!: string;

  @IsEmail()
  @MaxLength(150)
  email!: string;

  // bcrypt aceita no máximo 72 bytes.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  senha!: string;
}
