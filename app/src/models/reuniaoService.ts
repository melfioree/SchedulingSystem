import { prisma } from '../db';
import type { Perfil } from '../generated/prisma/enums';
import {
  somarMinutos,
  pedidoExpirou,
  prazoDoPedido,
  duracaoValida,
  fimDoExpediente,
  AVISO_SOCIO_HORAS,
  AVISO_CLIENTE_HORAS,
  LEMBRETE_HORAS,
  TELEFONE_EMPRESA,
  formatarTelefone,
} from './regras';
import { ocupacoesDoDia, travarSocio, temConflito } from './agendamentoService';
import { notificar, quando } from './notificacaoService';

type Usuario = { id: number; perfil: Perfil };

function doUsuario(usuario: Usuario) {
  return usuario.perfil === 'SOCIO' ? { socioId: usuario.id } : { clienteId: usuario.id };
}

function contatoDe(cliente: { email: string; telefone: string | null }): string {
  return [cliente.email, formatarTelefone(cliente.telefone)].filter(Boolean).join(' · ');
}

function paraRemarcar(): string {
  return ` Para remarcar, faça um novo pedido em Pedir reunião ou fale com a empresa pelo telefone ${TELEFONE_EMPRESA}.`;
}

function comMotivo(motivo: string | null): string {
  return motivo ? ' Motivo: ' + motivo : '';
}

const HORA_EM_MS = 60 * 60 * 1000;

export async function verificarPedidos() {
  const agora = new Date();
  const pendentes = await prisma.agendamento.findMany({
    where: { status: 'PENDENTE' },
    include: { cliente: { select: { nome: true, email: true, telefone: true } }, socio: { select: { nome: true } } },
  });

  for (const pedido of pendentes) {
    const prazo = prazoDoPedido(pedido.criadoEm);
    const falta = prazo.getTime() - agora.getTime();

    if (pedido.inicio <= agora || falta <= 0) {
      const resultado = await prisma.agendamento.updateMany({
        where: { id: pedido.id, status: 'PENDENTE' },
        data: { status: 'EXPIRADO' },
      });
      if (resultado.count === 1) {
        await notificar(
          pedido.clienteId,
          `Seu pedido com ${pedido.socio.nome} para ${quando(pedido.inicio)} expirou sem resposta. Você pode escolher outro horário.`,
        );
        const contato = contatoDe(pedido.cliente);
        await notificar(
          pedido.socioId,
          `O pedido de ${pedido.cliente.nome} para ${quando(pedido.inicio)} expirou sem resposta. Contato: ${contato}.`,
        );
      }
      continue;
    }

    if (!pedido.avisoSocio && falta <= AVISO_SOCIO_HORAS * HORA_EM_MS) {
      const marcado = await prisma.agendamento.updateMany({
        where: { id: pedido.id, status: 'PENDENTE', avisoSocio: false },
        data: { avisoSocio: true },
      });
      if (marcado.count === 1) {
        await notificar(
          pedido.socioId,
          `O pedido de ${pedido.cliente.nome} para ${quando(pedido.inicio)} expira em ${quando(prazo)}. Responda em Pedidos pendentes.`,
        );
      }
    }

    if (!pedido.avisoCliente && falta <= AVISO_CLIENTE_HORAS * HORA_EM_MS) {
      const marcado = await prisma.agendamento.updateMany({
        where: { id: pedido.id, status: 'PENDENTE', avisoCliente: false },
        data: { avisoCliente: true },
      });
      if (marcado.count === 1) {
        await notificar(
          pedido.clienteId,
          `Seu pedido com ${pedido.socio.nome} para ${quando(pedido.inicio)} ainda aguarda resposta e expira em ${quando(prazo)}. Se for urgente, ligue para ${TELEFONE_EMPRESA}.`,
        );
      }
    }
  }
}

export async function enviarLembretes() {
  const agora = new Date();
  const limite = new Date(agora.getTime() + LEMBRETE_HORAS * HORA_EM_MS);
  const reunioes = await prisma.agendamento.findMany({
    where: { status: 'CONFIRMADO', lembrete: false, inicio: { gt: agora, lte: limite } },
    include: { cliente: { select: { nome: true } }, socio: { select: { nome: true } } },
  });

  for (const reuniao of reunioes) {
    const marcado = await prisma.agendamento.updateMany({
      where: { id: reuniao.id, status: 'CONFIRMADO', lembrete: false },
      data: { lembrete: true },
    });
    if (marcado.count !== 1) continue;

    const modalidade = reuniao.tipo === 'PRESENCIAL' ? 'presencial' : 'online';
    const quandoTexto = quando(reuniao.inicio);
    await notificar(reuniao.clienteId, `Lembrete: reunião ${modalidade} com ${reuniao.socio.nome} em ${quandoTexto}.`);
    await notificar(reuniao.socioId, `Lembrete: reunião ${modalidade} com ${reuniao.cliente.nome} em ${quandoTexto}.`);
  }
}

export async function listarReunioes(usuario: Usuario) {
  return prisma.agendamento.findMany({
    where: doUsuario(usuario),
    orderBy: { inicio: 'desc' },
    include: {
      cliente: { select: { nome: true, email: true, telefone: true } },
      socio: { select: { nome: true } },
    },
  });
}

export async function cancelarReuniao(id: number, usuario: Usuario, motivo: string | null = null): Promise<boolean> {
  const reuniao = await prisma.agendamento.findFirst({
    where: { id, ...doUsuario(usuario) },
    include: { cliente: { select: { nome: true, email: true, telefone: true } }, socio: { select: { nome: true } } },
  });
  if (!reuniao) return false;

  const resultado = await prisma.agendamento.updateMany({
    where: { id, status: { in: ['PENDENTE', 'CONFIRMADO'] }, inicio: { gt: new Date() } },
    data: { status: 'CANCELADO', motivo },
  });
  if (resultado.count !== 1) return false;

  if (usuario.perfil === 'SOCIO') {
    await notificar(reuniao.clienteId, `${reuniao.socio.nome} cancelou a reunião de ${quando(reuniao.inicio)}.${comMotivo(motivo)}${paraRemarcar()}`);
  } else {
    await notificar(
      reuniao.socioId,
      `${reuniao.cliente.nome} cancelou a reunião de ${quando(reuniao.inicio)}.${comMotivo(motivo)} Contato: ${contatoDe(reuniao.cliente)}.`,
    );
  }
  return true;
}

type RespostaPedido = 'ok' | 'indisponivel' | 'duracao' | 'conflito';

export async function confirmarPedido(socioId: number, id: number, duracao: number): Promise<RespostaPedido> {
  if (!duracaoValida(duracao)) return 'duracao';

  const resultado = await prisma.$transaction(async (tx): Promise<RespostaPedido> => {
    await travarSocio(tx, socioId);

    const pedido = await tx.agendamento.findFirst({
      where: { id, socioId, status: 'PENDENTE', inicio: { gt: new Date() } },
    });
    if (!pedido || pedidoExpirou(pedido.criadoEm)) return 'indisponivel';

    const fim = somarMinutos(pedido.inicio, duracao);
    if (fim > fimDoExpediente(pedido.inicio)) return 'duracao';

    const ocupacoes = await ocupacoesDoDia(socioId, pedido.inicio, tx, id);
    if (temConflito(ocupacoes, pedido.inicio, fim)) return 'conflito';

    await tx.agendamento.update({
      where: { id },
      data: { status: 'CONFIRMADO', duracaoMinutos: duracao },
    });
    return 'ok';
  });

  if (resultado === 'ok') {
    const pedido = await prisma.agendamento.findUnique({ where: { id }, include: { socio: { select: { nome: true } } } });
    if (pedido) {
      await notificar(pedido.clienteId, `${pedido.socio.nome} confirmou sua reunião de ${quando(pedido.inicio)}.`);
    }
  }
  return resultado;
}

export async function recusarPedido(socioId: number, id: number, motivo: string | null = null): Promise<boolean> {
  const resultado = await prisma.agendamento.updateMany({
    where: { id, socioId, status: 'PENDENTE' },
    data: { status: 'RECUSADO', motivo },
  });
  if (resultado.count !== 1) return false;

  const pedido = await prisma.agendamento.findUnique({ where: { id }, include: { socio: { select: { nome: true } } } });
  if (pedido) {
    await notificar(pedido.clienteId, `${pedido.socio.nome} recusou seu pedido para ${quando(pedido.inicio)}.${comMotivo(motivo)}${paraRemarcar()}`);
  }
  return true;
}

export async function listarClientes() {
  return prisma.usuario.findMany({
    where: { perfil: 'CLIENTE' },
    select: { id: true, nome: true, email: true },
    orderBy: { nome: 'asc' },
  });
}
