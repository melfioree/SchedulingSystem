import {
  cpfValido,
  diaUtil,
  prazoDoPedido,
  pedidoExpirou,
  sobrepoe,
  duracaoValida,
  lerMotivo,
  MOTIVO_MAX,
} from './regras';

describe('cpfValido', () => {
  test('aceita um CPF válido, com ou sem pontuação', () => {
    expect(cpfValido('52998224725')).toBe(true);
    expect(cpfValido('529.982.247-25')).toBe(true);
  });

  test('recusa dígito verificador errado, tamanho errado e dígitos repetidos', () => {
    expect(cpfValido('52998224726')).toBe(false);
    expect(cpfValido('1234')).toBe(false);
    expect(cpfValido('11111111111')).toBe(false);
  });
});

describe('diaUtil', () => {
  test('segunda a sexta são dias úteis', () => {
    expect(diaUtil(new Date(2026, 11, 1))).toBe(true);
    expect(diaUtil(new Date(2026, 11, 4))).toBe(true);
  });

  test('sábado e domingo não são dias úteis', () => {
    expect(diaUtil(new Date(2026, 11, 5))).toBe(false);
    expect(diaUtil(new Date(2026, 11, 6))).toBe(false);
  });
});

describe('prazoDoPedido', () => {
  test('o prazo é de 2 dias úteis, mantendo o horário', () => {
    const prazo = prazoDoPedido(new Date(2026, 11, 1, 10, 30));
    expect(prazo).toEqual(new Date(2026, 11, 3, 10, 30));
  });

  test('pula o fim de semana', () => {
    const prazo = prazoDoPedido(new Date(2026, 11, 4, 10, 30));
    expect(prazo).toEqual(new Date(2026, 11, 8, 10, 30));
  });
});

describe('pedidoExpirou', () => {
  const criado = new Date(2026, 11, 1, 10, 0);

  test('não expirou antes do prazo', () => {
    expect(pedidoExpirou(criado, new Date(2026, 11, 3, 9, 59))).toBe(false);
  });

  test('expirou no prazo ou depois dele', () => {
    expect(pedidoExpirou(criado, new Date(2026, 11, 3, 10, 0))).toBe(true);
    expect(pedidoExpirou(criado, new Date(2026, 11, 4, 8, 0))).toBe(true);
  });
});

describe('sobrepoe', () => {
  const h = (hora: number) => new Date(2026, 11, 1, hora);

  test('horários que se cruzam entram em conflito', () => {
    expect(sobrepoe(h(9), h(11), h(10), h(12))).toBe(true);
  });

  test('uma reunião que começa quando a outra termina não conflita', () => {
    expect(sobrepoe(h(9), h(10), h(10), h(11))).toBe(false);
  });
});

describe('duracaoValida', () => {
  test('aceita 30, 60, 90 e 120 minutos', () => {
    [30, 60, 90, 120].forEach((minutos) => expect(duracaoValida(minutos)).toBe(true));
  });

  test('recusa outros valores', () => {
    expect(duracaoValida(45)).toBe(false);
    expect(duracaoValida(180)).toBe(false);
  });
});

describe('lerMotivo', () => {
  test('devolve null quando está vazio', () => {
    expect(lerMotivo('   ')).toBeNull();
    expect(lerMotivo(undefined)).toBeNull();
  });

  test('tira espaços e corta no limite de caracteres', () => {
    expect(lerMotivo('  tenho outro compromisso  ')).toBe('tenho outro compromisso');
    expect(lerMotivo('a'.repeat(MOTIVO_MAX + 50))).toHaveLength(MOTIVO_MAX);
  });
});
