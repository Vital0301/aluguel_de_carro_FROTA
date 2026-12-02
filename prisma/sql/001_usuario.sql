-- Tabela de usuários do serviço de Frota (admin, funcionário e cliente).
-- Execute uma vez no banco DB_FROTA. O projeto não tem histórico de migrations.
CREATE TABLE IF NOT EXISTS usuario (
  usuario_id         BIGINT       NOT NULL AUTO_INCREMENT,
  usuario_nome       VARCHAR(155) NOT NULL,
  usuario_email      VARCHAR(150) NOT NULL,
  usuario_senha      VARCHAR(255) NOT NULL,
  usuario_papel      TINYINT      NOT NULL, -- 1 admin, 2 funcionário, 3 cliente
  usuario_ativo      BOOLEAN      NOT NULL DEFAULT TRUE,
  usuario_criado     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  usuario_atualizado DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (usuario_id),
  UNIQUE KEY usuario_email_UNIQUE (usuario_email)
);
