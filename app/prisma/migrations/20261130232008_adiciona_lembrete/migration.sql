-- AlterTable
ALTER TABLE "Agendamento" ADD COLUMN     "avisoCliente" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "avisoSocio" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lembrete" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Notificacao" (
    "id" SERIAL NOT NULL,
    "mensagem" TEXT NOT NULL,
    "dataEnvio" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lida" BOOLEAN NOT NULL DEFAULT false,
    "usuarioId" INTEGER NOT NULL,

    CONSTRAINT "Notificacao_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Notificacao_usuarioId_dataEnvio_idx" ON "Notificacao"("usuarioId", "dataEnvio");

-- AddForeignKey
ALTER TABLE "Notificacao" ADD CONSTRAINT "Notificacao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
