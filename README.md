🇧🇷 Português · 🇺🇸 [English summary](#english-summary)

# Portal de Agendamento — Consultoria Ambiental

Projeto da disciplina **ECOT11A – Laboratório de Engenharia de Software** (UNIFEI), sob orientação do
Prof. Edvard Martins de Oliveira. Sistema web em que clientes de uma consultoria ambiental (empresa hipotética) pedem
reuniões e os sócios aprovam, recusam, registram e acompanham os agendamentos. Aplica conceitos de
engenharia de software, do levantamento de requisitos aos testes automatizados.

![Portal de Agendamento](docs/demonstracao.png)

## Estrutura

```
SchedulingSystem/
├── app/
│   ├── src/
│   │   ├── controllers/     # recebem as requisições
│   │   ├── middlewares/     # autenticação (auth.ts)
│   │   ├── models/          # regras (regras.ts), serviços e testes
│   │   ├── types/           # tipos da sessão
│   │   ├── db.ts            # conexão com o banco
│   │   ├── email.ts         # envio de e-mail
│   │   ├── mensagens.ts     # textos do sistema
│   │   └── server.ts        # rotas
│   ├── views/               # telas EJS
│   ├── public/              # CSS e imagens
│   ├── prisma/              # schema e migrations
│   ├── docker-compose.yaml  # banco PostgreSQL
│   └── .env.example         # modelo das variáveis
├── docs/
│   ├── documento-de-software.pdf   # requisitos, diagramas, testes
│   └── demonstracao.png            # imagem do sistema
└── README.md
```

## O sistema

Dois perfis de acesso, cada um com o seu fluxo:

| Perfil | O que faz |
|---|---|
| Cliente | Cadastro e login, pedido de reunião (online ou presencial), acompanhamento e cancelamento |
| Sócio | Confirma ou recusa pedidos escolhendo a duração, registra reuniões e vê o contato do cliente |

O cadastro de sócio é feito em uma página separada e só é possível com um código de convite.

**Regras automáticas:** reuniões em dias úteis das 8h às 18h, sem conflito de horário. Pedidos pendentes expiram em 2 dias úteis, e a expiração é gravada no banco. O sino de notificações avisa sobre prazos e lembretes, e o e-mail pelo Gmail é opcional. Se o e-mail falhar, o agendamento continua normalmente.

## Arquitetura e conceitos de engenharia de software

Aplicação monolítica em camadas (MVC com camada de serviços), em um único servidor Node.js:

```mermaid
%%{init: {"themeVariables": {"fontSize": "12px"}, "flowchart": {"nodeSpacing": 25, "rankSpacing": 40}}}%%
flowchart LR
    U["Cliente ou Sócio<br/>(navegador)"]
    subgraph SRV["Aplicação web: Node.js, Express e TypeScript"]
        CT["<b>Controle</b><br/>server.ts: rotas<br/>middlewares: login e perfil<br/>controllers"]
        MD["<b>Modelo</b><br/>serviços: agendamento, reunião e notificação<br/>regras.ts: regras puras, testadas com Jest<br/>email.ts"]
        AP["<b>Apresentação</b><br/>views: EJS e Bootstrap"]
    end
    DB[("PostgreSQL<br/>acessado com Prisma")]
    GM["Gmail"]
    U -->|"requisição HTTP"| CT
    CT --> MD
    CT --> AP
    U <-->|"página"| AP
    MD -->|"grava e consulta"| DB
    MD -.->|"envio opcional"| GM
```

**Decisões de projeto**
- **Regras isoladas:** CPF, dia útil, prazo, conflito de horário e duração ficam em funções puras (`regras.ts`), sem banco, o que permite testá-las com Jest.
- **E-mail desacoplado:** é enviado depois de gravar a notificação. Se o Gmail falhar, o agendamento continua e a falha é registrada.
- **Acesso por perfil:** os middlewares bloqueiam telas de sócio para clientes antes de chegar aos controllers.
- **Expiração sem processo em segundo plano:** os pedidos vencidos são atualizados quando um usuário abre uma tela.

**Outras práticas aplicadas**
- **Requisitos e modelagem:** requisitos funcionais e não funcionais, casos de uso e diagramas UML, no [documento de software](docs/documento-de-software.pdf) (a arquitetura está detalhada na seção 7).
- **Planejamento:** sprints e quadro Kanban.
- **Testes automatizados:** 14 testes com Jest sobre as regras de negócio.
- **Banco versionado:** migrations do Prisma, e o PostgreSQL sobe com Docker Compose.
- **Segurança básica:** senhas com hash, sessão e código de convite para sócios, com limite de tentativas.
- **Controle de versão:** commits no padrão Conventional Commits.

## Como executar

Requisitos: Node.js 24, Docker (aberto) e npm.

```bash
git clone https://github.com/melfioree/SchedulingSystem.git
cd SchedulingSystem/app
npm ci
cp .env.example .env
```

1. Edite o `.env`. Troque todos os valores `senhaForte` (cada variável com um valor diferente; o `DATABASE_URL` deve usar a mesma senha do `POSTGRES_PASSWORD`). `CODIGO_CONVITE_SOCIO` é o código que permite cadastrar sócios.
2. Suba o banco, crie as tabelas e inicie:
```bash
docker compose up -d
npx prisma migrate dev
npm run dev
```
3. Abra `http://localhost:3000`. Cadastre um cliente em `/cadastro` e um sócio em `/cadastro-socio`, usando o código de convite. O banco começa vazio.

No Prompt de Comando do Windows, troque `cp` por `copy`.

**E-mail (opcional):** sem configuração, o sistema funciona só com o sino. Para ativar, use uma conta Gmail com verificação em duas etapas, gere uma senha de app em `myaccount.google.com/apppasswords` e preencha `GMAIL_USER` e `GMAIL_APP_PASSWORD` no `.env`. Para testar com uma conta só, cadastre usuários como `seunome+cliente@gmail.com`.

**Testes:** `npm test`.

## Limitações

Expiração e avisos são verificados quando alguém abre uma tela, sem tarefa agendada. O e-mail usa o Gmail, com limite diário de envio. Não há versão para celular nem deploy. A evolução prevista está no documento (seção 11).

## Créditos

Disciplina ECOT11A — Laboratório de Engenharia de Software, UNIFEI (2026.2), ministrada pelo Prof. Edvard Martins de Oliveira. <br>
Código sob licença MIT.

## Autora

Mel Cabral Fiore Brito ([@melfioree](https://github.com/melfioree)) — Engenharia de Computação, UNIFEI

---

## English summary

Developed for the Software Engineering Lab course (ECOT11A, UNIFEI), taught by Prof. Edvard Martins de Oliveira, this web portal lets clients of an environmental consulting company request meetings, which partners approve, decline, register, and track. It applies software engineering practices from requirements to automated tests.

Two roles (client and partner), no overlapping bookings, working days 8 am–6 pm, and pending requests that expire after 2 business days. In-app notifications and optional Gmail e-mail never block a booking. Layered architecture (controllers, models, views), Prisma migrations with PostgreSQL on Docker, and 14 Jest tests on the business rules. The full documentation is in `docs/`.
