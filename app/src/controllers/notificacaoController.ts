import { Request, Response, NextFunction } from 'express';
import { listarNotificacoes, marcarLidas } from '../models/notificacaoService';
import { verificarPedidos, enviarLembretes } from '../models/reuniaoService';

export async function carregarNotificacoes(req: Request, res: Response, next: NextFunction) {
  res.locals.notificacoes = [];
  res.locals.naoLidas = 0;
  const usuario = req.session.usuario;
  if (usuario && req.method === 'GET') {
    try {
      await verificarPedidos();
      await enviarLembretes();
      const { itens, naoLidas } = await listarNotificacoes(usuario.id);
      res.locals.notificacoes = itens;
      res.locals.naoLidas = naoLidas;
    } catch (erro) {
      console.error(erro);
    }
  }
  next();
}

export async function lerNotificacoes(req: Request, res: Response) {
  try {
    await marcarLidas(req.session.usuario!.id);
    res.sendStatus(204);
  } catch (erro) {
    console.error(erro);
    res.sendStatus(500);
  }
}
