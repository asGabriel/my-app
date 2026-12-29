import { makeApi, Zodios, type ZodiosOptions } from "@zodios/core";
import { z } from "zod";

const GoogleLoginRequest = z.object({ idToken: z.string() }).passthrough();
const Role = z.enum(["admin", "member"]);
const UserResponse = z
  .object({
    id: z.string().uuid(),
    email: z.string().email(),
    name: z.string(),
    avatarUrl: z.string().nullish(),
    tenantId: z.string().uuid(),
    role: Role,
    lastLoginAt: z.string().datetime({ offset: true }),
  })
  .passthrough();
const AuthResponse = z
  .object({ token: z.string(), user: UserResponse })
  .passthrough();
const DebtCategory = z.enum([
  "UNKNOWN",
  "HOME",
  "TRANSPORT",
  "HEALTH",
  "FOOD",
  "LIFESTYLE",
  "EDUCATION",
  "GOALS",
  "SUBSCRIPTIONS",
  "OBLIGATIONS",
  "PURCHASES",
]);
const ExpenseType = z.enum(["FIXED", "VARIABLE"]);
const CreateDebtRequest = z
  .object({
    category: DebtCategory.optional(),
    expenseType: ExpenseType.optional(),
    listId: z.string().uuid().optional(),
    description: z.string(),
    dueDate: z.string(),
    totalAmount: z.string(),
    paidAmount: z.string().optional(),
    installmentCount: z.number().int().optional(),
  })
  .passthrough();
const DebtStatus = z.enum(["OPEN", "SETTLED"]);
const Debt = z
  .object({
    id: z.string().uuid(),
    clientId: z.string().uuid(),
    category: DebtCategory,
    expenseType: ExpenseType,
    listId: z.string().uuid().nullish(),
    identification: z.string(),
    description: z.string(),
    totalAmount: z.string(),
    paidAmount: z.string(),
    remainingAmount: z.string(),
    dueDate: z.string().nullish(),
    status: DebtStatus,
    installmentCount: z.number().int().nullish(),
    parentId: z.string().uuid().nullish(),
    installmentNumber: z.number().int().nullish(),
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const DebtFilters = z
  .object({
    ids: z.array(z.string().uuid()),
    statuses: z.array(DebtStatus),
    startDate: z.string(),
    endDate: z.string(),
    categoryNames: z.array(DebtCategory),
    listId: z.string().uuid(),
    parentId: z.string().uuid(),
    includeChildren: z.boolean(),
  })
  .partial()
  .passthrough();
const UpdateDebtRequest = z
  .object({
    category: DebtCategory,
    expenseType: ExpenseType,
    listId: z.string().uuid().nullable(),
    description: z.string(),
    dueDate: z.string(),
    totalAmount: z.string(),
  })
  .partial()
  .passthrough();
const DebtList = z
  .object({
    id: z.string().uuid(),
    clientId: z.string().uuid(),
    name: z.string(),
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const CreateDebtListRequest = z.object({ name: z.string() }).passthrough();
const CreatePaymentRequest = z
  .object({
    debtId: z.string().uuid(),
    amount: z.string().optional(),
    paymentDate: z.string().optional(),
  })
  .passthrough();
const Payment = z
  .object({
    id: z.string().uuid(),
    clientId: z.string().uuid(),
    debtId: z.string().uuid(),
    amount: z.string(),
    paymentDate: z.string(),
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const PaymentFilters = z
  .object({
    debtIds: z.array(z.string().uuid()),
    startDate: z.string(),
    endDate: z.string(),
  })
  .partial()
  .passthrough();
const IncomeCategory = z.enum([
  "UNKNOWN",
  "SALARY",
  "FREELANCE",
  "INVESTMENT",
  "REFUND",
]);
const CreateIncomeRequest = z
  .object({
    category: IncomeCategory.optional(),
    description: z.string(),
    amount: z.string(),
    receivedDate: z.string(),
  })
  .passthrough();
const Income = z
  .object({
    id: z.string().uuid(),
    clientId: z.string().uuid(),
    category: IncomeCategory,
    description: z.string(),
    amount: z.string(),
    receivedDate: z.string(),
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const IncomeFilters = z
  .object({
    categories: z.array(IncomeCategory),
    startDate: z.string(),
    endDate: z.string(),
  })
  .partial()
  .passthrough();
const UpdateIncomeRequest = z
  .object({
    category: IncomeCategory,
    description: z.string(),
    amount: z.string(),
    receivedDate: z.string(),
  })
  .partial()
  .passthrough();
const CreateBalanceCheckRequest = z
  .object({ amount: z.string(), checkDate: z.string() })
  .passthrough();
const BalanceCheck = z
  .object({
    id: z.string().uuid(),
    clientId: z.string().uuid(),
    amount: z.string(),
    checkDate: z.string(),
    createdAt: z.string(),
  })
  .passthrough();
const BalanceCheckSnapshot = z
  .object({
    latest: BalanceCheck.nullable(),
    previous: BalanceCheck.nullable(),
  })
  .partial()
  .passthrough();
const TaskList = z
  .object({
    id: z.string().uuid(),
    clientId: z.string().uuid(),
    name: z.string(),
    isDefault: z.boolean(),
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const CreateTaskListRequest = z.object({ name: z.string() }).passthrough();
const UpdateTaskListRequest = z.object({ name: z.string() }).passthrough();
const Task = z
  .object({
    id: z.string().uuid(),
    clientId: z.string().uuid(),
    listId: z.string().uuid(),
    name: z.string(),
    note: z.string().nullish(),
    dueDate: z.string().nullish(),
    createdBy: z.string().uuid(),
    createdByName: z.string().nullish(),
    completedAt: z.string().nullish(),
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const CreateTaskRequest = z
  .object({ listId: z.string().uuid(), name: z.string() })
  .passthrough();
const UpdateTaskRequest = z
  .object({
    listId: z.string().uuid(),
    name: z.string(),
    note: z.string().nullable(),
    dueDate: z.string().nullable(),
    completed: z.boolean(),
  })
  .partial()
  .passthrough();
const Gender = z.enum(["male", "female"]);
const CreatePlayerRequest = z
  .object({ name: z.string(), gender: Gender })
  .passthrough();
const Player = z
  .object({
    id: z.string().uuid(),
    name: z.string(),
    gender: Gender,
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const UpdatePlayerRequest = z
  .object({ name: z.string().nullable(), gender: Gender })
  .partial()
  .passthrough();
const GameMode = z.enum(["male", "female", "mixed", "open"]);
const SessionSettings = z
  .object({
    playersPerTeam: z.number().int(),
    setsToWin: z.number().int(),
    pointsPerSet: z.number().int(),
  })
  .passthrough();
const CreateSessionRequest = z
  .object({
    date: z.string(),
    description: z.string().nullish(),
    availableCourts: z.number().int(),
    gameMode: GameMode,
    settings: SessionSettings.optional(),
  })
  .passthrough();
const Session = z
  .object({
    id: z.string().uuid(),
    date: z.string(),
    description: z.string().nullish(),
    settings: SessionSettings,
    availableCourts: z.number().int(),
    gameMode: GameMode,
    playerIds: z.array(z.string().uuid()),
    rosterPlayerIds: z.array(z.string().uuid()),
    createdAt: z.string(),
    updatedAt: z.string().nullish(),
  })
  .passthrough();
const UpdateSessionRequest = z
  .object({
    date: z.string().nullable(),
    description: z.string().nullable(),
    availableCourts: z.number().int().nullable(),
    gameMode: GameMode,
    settings: SessionSettings,
    rosterPlayerIds: z.array(z.string().uuid()).nullable(),
  })
  .partial()
  .passthrough();
const QueueEntry = z
  .object({
    id: z.string().uuid(),
    sessionId: z.string().uuid(),
    playerId: z.string().uuid(),
    gamesPlayed: z.number().int(),
    enqueuedAt: z.string(),
    pinned: z.boolean(),
    pinnedAt: z.string().nullable(),
  })
  .passthrough();
const CourtSuggestion = z
  .object({
    court: z.number().int(),
    holdingTeamId: z.string().uuid().nullable(),
    draftTeamIds: z.array(z.string().uuid()),
    missingChallenger: z.boolean(),
  })
  .passthrough();
const ChallengerSuggestion = z
  .object({
    playerIds: z.array(z.string().uuid()),
    repeatsPartner: z.boolean(),
  })
  .passthrough();
const SetPinRequest = z.object({ pinned: z.boolean() }).passthrough();
const CreateTeamRequest = z
  .object({
    sessionId: z.string().uuid(),
    playerIds: z.array(z.string().uuid()),
  })
  .passthrough();
const TeamStatus = z.enum(["draft", "holding", "playing", "disbanded"]);
const Team = z
  .object({
    id: z.string().uuid(),
    sessionId: z.string().uuid(),
    playerIds: z.array(z.string().uuid()),
    status: TeamStatus,
    consecutiveWins: z.number().int(),
    court: z.number().int().nullable(),
    createdAt: z.string(),
  })
  .passthrough();
const UpdateTeamRequest = z
  .object({ playerIds: z.array(z.string().uuid()) })
  .passthrough();
const CreateMatchRequest = z
  .object({
    sessionId: z.string().uuid(),
    court: z.number().int(),
    teamAId: z.string().uuid(),
    teamBId: z.string().uuid(),
  })
  .passthrough();
const Match = z
  .object({
    id: z.string().uuid(),
    sessionId: z.string().uuid(),
    court: z.number().int(),
    teamAId: z.string().uuid(),
    teamBId: z.string().uuid(),
    winnerTeamId: z.string().uuid().nullable(),
    startedAt: z.string(),
    playedAt: z.string().nullable(),
  })
  .passthrough();
const ReportMatchResultRequest = z
  .object({ winnerTeamId: z.string().uuid() })
  .passthrough();
const ReportMatchResultResponse = z
  .object({ match: Match, courts: z.array(CourtSuggestion) })
  .passthrough();

export const schemas = {
  GoogleLoginRequest,
  Role,
  UserResponse,
  AuthResponse,
  DebtCategory,
  ExpenseType,
  CreateDebtRequest,
  DebtStatus,
  Debt,
  DebtFilters,
  UpdateDebtRequest,
  DebtList,
  CreateDebtListRequest,
  CreatePaymentRequest,
  Payment,
  PaymentFilters,
  IncomeCategory,
  CreateIncomeRequest,
  Income,
  IncomeFilters,
  UpdateIncomeRequest,
  CreateBalanceCheckRequest,
  BalanceCheck,
  BalanceCheckSnapshot,
  TaskList,
  CreateTaskListRequest,
  UpdateTaskListRequest,
  Task,
  CreateTaskRequest,
  UpdateTaskRequest,
  Gender,
  CreatePlayerRequest,
  Player,
  UpdatePlayerRequest,
  GameMode,
  SessionSettings,
  CreateSessionRequest,
  Session,
  UpdateSessionRequest,
  QueueEntry,
  CourtSuggestion,
  ChallengerSuggestion,
  SetPinRequest,
  CreateTeamRequest,
  TeamStatus,
  Team,
  UpdateTeamRequest,
  CreateMatchRequest,
  Match,
  ReportMatchResultRequest,
  ReportMatchResultResponse,
};

const endpoints = makeApi([
  {
    method: "post",
    path: "/auth/google",
    alias: "loginWithGoogle",
    description: `Só e-mails presentes na allowlist (auth.allowed_users) conseguem entrar.
`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: z.object({ idToken: z.string() }).passthrough(),
      },
    ],
    response: AuthResponse,
    errors: [
      {
        status: 401,
        description: `ID token do Google inválido ou expirado`,
        schema: z.void(),
      },
      {
        status: 403,
        description: `E-mail fora da allowlist`,
        schema: z.void(),
      },
    ],
  },
  {
    method: "get",
    path: "/auth/me",
    alias: "getMe",
    requestFormat: "json",
    response: UserResponse,
    errors: [
      {
        status: 401,
        description: `Não autenticado`,
        schema: z.void(),
      },
    ],
  },
  {
    method: "post",
    path: "/finance/balance-check",
    alias: "createFinanceBalanceCheck",
    description: `Sempre insere (histórico, sem upsert). O saldo vale como fechamento do dia checkDate: pagamentos e receitas com data até checkDate já estão dentro dele. checkDate é obrigatório e vai na data local do cliente.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateBalanceCheckRequest,
      },
    ],
    response: BalanceCheck,
  },
  {
    method: "delete",
    path: "/finance/balance-check/:balanceCheckId",
    alias: "deleteFinanceBalanceCheck",
    description: `Soft delete; o anterior volta a ser a base.`,
    requestFormat: "json",
    parameters: [
      {
        name: "balanceCheckId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.void(),
  },
  {
    method: "get",
    path: "/finance/balance-check/latest",
    alias: "latestFinanceBalanceChecks",
    description: `Considera só saldos ativos com checkDate &gt;&#x3D; startDate (o front manda o dia 1 do mês, já que o saldo zera todo mês). Ordem: checkDate, depois createdAt, mais recente primeiro.`,
    requestFormat: "json",
    parameters: [
      {
        name: "startDate",
        type: "Query",
        schema: z.string(),
      },
    ],
    response: BalanceCheckSnapshot,
  },
  {
    method: "post",
    path: "/finance/debt",
    alias: "createFinanceDebt",
    description: `Com installmentCount (&gt;&#x3D; 1) cria uma dívida-pai e as N parcelas mensais a partir de dueDate; o total é dividido entre elas e não aceita paidAmount. Sem installmentCount cria uma dívida comum, e paidAmount &gt; 0 registra um pagamento inicial. O backend responde 400 para totalAmount &lt;&#x3D; 0 ou com mais de 2 casas decimais.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateDebtRequest,
      },
    ],
    response: Debt,
  },
  {
    method: "patch",
    path: "/finance/debt/:debtId",
    alias: "updateFinanceDebt",
    description: `Parcelas (filhas) não são editáveis — o backend responde 400. Editar description, category, expenseType ou listId de uma dívida-pai propaga para todas as parcelas; dueDate numa dívida-pai responde 400.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: UpdateDebtRequest,
      },
      {
        name: "debtId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Debt,
  },
  {
    method: "delete",
    path: "/finance/debt/:debtId",
    alias: "deleteFinanceDebt",
    description: `Soft delete. Numa dívida-pai a exclusão vale para o parcelamento inteiro: as parcelas e os pagamentos delas saem junto, na mesma transação.`,
    requestFormat: "json",
    parameters: [
      {
        name: "debtId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.void(),
  },
  {
    method: "post",
    path: "/finance/debt/list",
    alias: "listFinanceDebts",
    description: `Por padrão devolve só as dívidas de nível-topo (pais de parcelamento inclusos, sem as parcelas). Use parentId para listar as parcelas de uma dívida, ou includeChildren para uma lista plana com tudo.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: DebtFilters,
      },
    ],
    response: z.array(Debt),
  },
  {
    method: "post",
    path: "/finance/income",
    alias: "createFinanceIncome",
    description: `Receita é dinheiro que já entrou: não existe receita prevista/pendente. O mês em que conta vem de receivedDate. O backend responde 400 para amount &lt;&#x3D; 0 ou com mais de 2 casas decimais.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateIncomeRequest,
      },
    ],
    response: Income,
  },
  {
    method: "patch",
    path: "/finance/income/:incomeId",
    alias: "updateFinanceIncome",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: UpdateIncomeRequest,
      },
      {
        name: "incomeId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Income,
  },
  {
    method: "delete",
    path: "/finance/income/:incomeId",
    alias: "deleteFinanceIncome",
    description: `Soft delete.`,
    requestFormat: "json",
    parameters: [
      {
        name: "incomeId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.void(),
  },
  {
    method: "post",
    path: "/finance/income/list",
    alias: "listFinanceIncomes",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: IncomeFilters,
      },
    ],
    response: z.array(Income),
  },
  {
    method: "get",
    path: "/finance/list",
    alias: "listFinanceLists",
    description: `Uma lista é só um agrupador: cada dívida aponta para no máximo uma via listId. Ordenadas por data de criação.`,
    requestFormat: "json",
    response: z.array(DebtList),
  },
  {
    method: "post",
    path: "/finance/list",
    alias: "createFinanceList",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: z.object({ name: z.string() }).passthrough(),
      },
    ],
    response: DebtList,
  },
  {
    method: "post",
    path: "/finance/payment",
    alias: "createFinancePayment",
    description: `Aceita pagamento parcial. O backend responde 400 para valor &lt;&#x3D; 0, com mais de 2 casas decimais ou acima do que falta, para dívida já quitada e para a dívida-pai de um parcelamento (paga-se cada parcela). Pagar uma parcela também atualiza o saldo do pai.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreatePaymentRequest,
      },
    ],
    response: Payment,
  },
  {
    method: "delete",
    path: "/finance/payment/:paymentId",
    alias: "refundFinancePayment",
    description: `Soft delete do pagamento; o valor volta a ficar em aberto na dívida (e no pai, se for parcela).`,
    requestFormat: "json",
    parameters: [
      {
        name: "paymentId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.void(),
  },
  {
    method: "post",
    path: "/finance/payment/list",
    alias: "listFinancePayments",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: PaymentFilters,
      },
    ],
    response: z.array(Payment),
  },
  {
    method: "post",
    path: "/matchmaking/matches/",
    alias: "createMatch",
    description: `Só serve para ocupar uma quadra pela primeira vez; partidas seguintes naquela quadra são criadas automaticamente ao reportar o resultado da anterior (ver &#x60;reportMatchResult&#x60;).`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateMatchRequest,
      },
    ],
    response: Match,
  },
  {
    method: "post",
    path: "/matchmaking/matches/:matchId/result",
    alias: "reportMatchResult",
    description: `Encerra a partida com o vencedor informado e aplica ao modelo de fila: o perdedor volta pra fila (games +1), o vencedor segura a quadra até o limite de vitórias seguidas, e cada quadra ociosa recebe um Draft desafiante sugerido da fila. NÃO inicia a próxima partida — a resposta traz as sugestões pro operador confirmar via createMatch.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: z.object({ winnerTeamId: z.string().uuid() }).passthrough(),
      },
      {
        name: "matchId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: ReportMatchResultResponse,
  },
  {
    method: "get",
    path: "/matchmaking/matches/:sessionId",
    alias: "listMatches",
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.array(Match),
  },
  {
    method: "post",
    path: "/matchmaking/players/",
    alias: "createPlayer",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreatePlayerRequest,
      },
    ],
    response: Player,
  },
  {
    method: "get",
    path: "/matchmaking/players/",
    alias: "listPlayers",
    requestFormat: "json",
    response: z.array(Player),
  },
  {
    method: "patch",
    path: "/matchmaking/players/:playerId",
    alias: "updatePlayer",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: UpdatePlayerRequest,
      },
      {
        name: "playerId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Player,
  },
  {
    method: "post",
    path: "/matchmaking/sessions/",
    alias: "createSession",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateSessionRequest,
      },
    ],
    response: Session,
  },
  {
    method: "get",
    path: "/matchmaking/sessions/",
    alias: "listSessions",
    requestFormat: "json",
    response: z.array(Session),
  },
  {
    method: "get",
    path: "/matchmaking/sessions/:sessionId",
    alias: "getSession",
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Session,
  },
  {
    method: "patch",
    path: "/matchmaking/sessions/:sessionId",
    alias: "updateSession",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: UpdateSessionRequest,
      },
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Session,
  },
  {
    method: "post",
    path: "/matchmaking/sessions/:sessionId/check-in/:playerId",
    alias: "checkInPlayer",
    description: `Adiciona o jogador à lista de presentes (playerIds) e à fila de espera da sessão, tornando-o elegível para os sorteios de quadra. O jogador precisa estar no roster da sessão (rosterPlayerIds) — responde 409 se não estiver. Idempotente. Responde 404 se a sessão ou o jogador não existir.`,
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
      {
        name: "playerId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Session,
  },
  {
    method: "delete",
    path: "/matchmaking/sessions/:sessionId/check-in/:playerId",
    alias: "checkOutPlayer",
    description: `Remove o jogador da lista de presentes (playerIds) e da fila de espera da sessão. O jogador continua no roster. Idempotente. Responde 404 se a sessão ou o jogador não existir.`,
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
      {
        name: "playerId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Session,
  },
  {
    method: "get",
    path: "/matchmaking/sessions/:sessionId/queue",
    alias: "getSessionQueue",
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.array(QueueEntry),
  },
  {
    method: "patch",
    path: "/matchmaking/sessions/:sessionId/queue/:playerId",
    alias: "setQueuePin",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: z.object({ pinned: z.boolean() }).passthrough(),
      },
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
      {
        name: "playerId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: QueueEntry,
  },
  {
    method: "post",
    path: "/matchmaking/sessions/:sessionId/queue/fill",
    alias: "fillIdleCourts",
    description: `Roda a mesma varredura de &quot;preencher quadras ociosas&quot; do reportar resultado, mas sob demanda — pra quando as quadras estão ociosas com missingChallenger e não há partida em andamento pra disparar isso (ex.: jogadores chegaram atrasados e foram confirmados agora).`,
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.array(CourtSuggestion),
  },
  {
    method: "get",
    path: "/matchmaking/sessions/:sessionId/queue/next",
    alias: "getNextChallengers",
    description: `Só leitura — não grava nada. Roda o mesmo sorteio do preenchimento de quadras (next_challenger, com as regras de gênero do GameMode e de evitar parceiro repetido) até 2 vezes, cada um sobre o que o anterior deixou na fila. É a fonte da prévia &quot;próximos a entrar&quot;.`,
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.array(ChallengerSuggestion),
  },
  {
    method: "post",
    path: "/matchmaking/teams/",
    alias: "createTeam",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateTeamRequest,
      },
    ],
    response: Team,
  },
  {
    method: "get",
    path: "/matchmaking/teams/:sessionId",
    alias: "listTeams",
    requestFormat: "json",
    parameters: [
      {
        name: "sessionId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.array(Team),
  },
  {
    method: "delete",
    path: "/matchmaking/teams/:teamId",
    alias: "discardDraft",
    description: `Só se aplica a um time com status Draft. Os jogadores voltam pra fila da sessão.`,
    requestFormat: "json",
    parameters: [
      {
        name: "teamId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.void(),
  },
  {
    method: "patch",
    path: "/matchmaking/teams/:teamId/players",
    alias: "updateTeam",
    description: `Só pode ser aplicado a um time Draft. Quem entra no roster sai da fila da sessão (ou, se estiver em outro Draft, esse Draft é desfeito); quem sai do roster volta pra fila.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: UpdateTeamRequest,
      },
      {
        name: "teamId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Team,
  },
  {
    method: "get",
    path: "/tasks/list",
    alias: "listTaskLists",
    description: `A lista padrão vem primeiro (e é criada no primeiro acesso); as demais, por data de criação.`,
    requestFormat: "json",
    response: z.array(TaskList),
  },
  {
    method: "post",
    path: "/tasks/list",
    alias: "createTaskList",
    description: `Nome repetido (sem diferenciar maiúsculas) responde 409.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: z.object({ name: z.string() }).passthrough(),
      },
    ],
    response: TaskList,
  },
  {
    method: "patch",
    path: "/tasks/list/:listId",
    alias: "updateTaskList",
    description: `A lista padrão responde 400; nome repetido, 409.`,
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: z.object({ name: z.string() }).passthrough(),
      },
      {
        name: "listId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: TaskList,
  },
  {
    method: "delete",
    path: "/tasks/list/:listId",
    alias: "deleteTaskList",
    description: `As tarefas dela, pendentes e concluídas, vão para a lista padrão. A própria lista padrão responde 400.`,
    requestFormat: "json",
    parameters: [
      {
        name: "listId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.void(),
  },
  {
    method: "get",
    path: "/tasks/task",
    alias: "listTasks",
    requestFormat: "json",
    response: z.array(Task),
  },
  {
    method: "post",
    path: "/tasks/task",
    alias: "createTask",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: CreateTaskRequest,
      },
    ],
    response: Task,
  },
  {
    method: "patch",
    path: "/tasks/task/:taskId",
    alias: "updateTask",
    requestFormat: "json",
    parameters: [
      {
        name: "body",
        type: "Body",
        schema: UpdateTaskRequest,
      },
      {
        name: "taskId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: Task,
  },
  {
    method: "delete",
    path: "/tasks/task/:taskId",
    alias: "deleteTask",
    requestFormat: "json",
    parameters: [
      {
        name: "taskId",
        type: "Path",
        schema: z.string().uuid(),
      },
    ],
    response: z.void(),
  },
]);

export const api = new Zodios(endpoints);

export function createApiClient(baseUrl: string, options?: ZodiosOptions) {
  return new Zodios(baseUrl, endpoints, options);
}
