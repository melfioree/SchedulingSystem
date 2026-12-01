import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

let transporte: Transporter | null | undefined;

function obterTransporte() {
  if (transporte !== undefined) return transporte;

  const usuario = process.env.GMAIL_USER;
  const senha = process.env.GMAIL_APP_PASSWORD;
  if (!usuario || !senha) {
    console.warn('GMAIL_USER ou GMAIL_APP_PASSWORD ausente: o envio de e-mails está desativado.');
    transporte = null;
  } else {
    transporte = nodemailer.createTransport({ service: 'gmail', auth: { user: usuario, pass: senha } });
  }
  return transporte;
}

export async function enviarEmail(para: string, assunto: string, texto: string): Promise<boolean> {
  const envio = obterTransporte();
  if (!envio) return false;

  try {
    await envio.sendMail({
      from: `Portal de Agendamento <${process.env.GMAIL_USER}>`,
      to: para,
      subject: assunto,
      text: texto,
    });
    return true;
  } catch (erro) {
    console.error('Falha ao enviar e-mail para ' + para + ':', erro);
    return false;
  }
}
