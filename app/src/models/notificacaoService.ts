import { prisma } from '../db';
import { formatarData, formatarHora } from './regras';
import { enviarEmail } from '../email';

export function quando(data: Date): string {
  return formatarData(data) + ' às ' + formatarHora(data);
}

async function entregarPorEmail(id: number, email: string, mensagem: string) {
  const enviado = await enviarEmail(email, 'Portal de Agendamento: nova notificação', mensagem);
  if (!enviado) return;

  try {
    await prisma.notificacao.update({ where: { id }, data: { emailEnviado: true } });
  } catch (erro) {
    console.error('Falha ao registrar o envio do e-mail:', erro);
  }
}

export async function notificar(usuarioId: number, mensagem: string) {
  try {
    const notificacao = await prisma.notificacao.create({
      data: { usuarioId, mensagem },
      include: { usuario: { select: { email: true } } },
    });
    void entregarPorEmail(notificacao.id, notificacao.usuario.email, mensagem);
  } catch (erro) {
    console.error('Falha ao gravar notificação:', erro);
  }
}

export async function listarNotificacoes(usuarioId: number) {
  const [itens, naoLidas] = await Promise.all([
    prisma.notificacao.findMany({
      where: { usuarioId },
      orderBy: { dataEnvio: 'desc' },
      take: 10,
    }),
    prisma.notificacao.count({ where: { usuarioId, lida: false } }),
  ]);
  return { itens, naoLidas };
}

export async function marcarLidas(usuarioId: number) {
  await prisma.notificacao.updateMany({
    where: { usuarioId, lida: false },
    data: { lida: true },
  });
}
