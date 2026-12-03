/* 기업 화면: 실제 백엔드 호출. 화면 하나가 여러 API 값을 쓰면 여기서 모아 줍니다. */
import { api, ApiError, qs } from '../client';
import type {
  AlertsOverview,
  CompanyPublicDetail,
  CompanyPublicInfo,
  CorpHome,
  Counterparty,
  CounterpartyLimit,
  CreateOrderRequest,
  FundOverview,
  LimitStatus,
  MyInfo,
  OrderAction,
  OrderDetail,
  OrderDirection,
  OrderLoan,
  OrderSummary,
  PartnerAlert,
} from '../types';
import type {
  CompanyAlertItemDto,
  CompanyAlertsDto,
  CompanyGradeDto,
  CompanyLimitDto,
  CompanyLoanDto,
  CompanyProfileDto,
  CounterpartyDto,
  OrderDetailDto,
  OrderSummaryDto,
  PublicCompanyDetailDto,
  PublicCompanyDto,
} from './dto';
import {
  alertStage,
  consentKey,
  date,
  dateTime,
  gradeLabel,
  id,
  now,
  num,
  optDate,
  orderStatus,
  percent,
} from './util';

/** 건별 대출 비율: 발주금액의 80% (백엔드 기준과 같은 값) */
const LOAN_RATIO = 0.8;

const toOrderSummary = (o: OrderSummaryDto): OrderSummary => ({
  id: id(o.id),
  item: o.item,
  direction: o.direction,
  counterpartyName: o.counterpartyName,
  amount: num(o.amount),
  dueDate: date(o.dueDate),
  status: orderStatus(o.status),
  todo: o.todo ?? undefined,
});

const toOrderLoan = (l: CompanyLoanDto): OrderLoan => ({
  id: id(l.loanId),
  amount: num(l.loanAmount),
  status: l.status === 'REQUESTED' ? 'PENDING' : l.status === 'OVERDUE' ? 'EXECUTED' : l.status,
  executedAt: optDate(l.loanExecutionDate),
  dueDate: optDate(l.loanExpirationDate),
  repaidAt: optDate(l.repaidAt),
  holdReason: l.status === 'HOLD' ? (l.reviewReason ?? undefined) : undefined,
  maxAmount: num(l.loanAmount),
  canIncrease: false,
});

const limitStatus = (status: string | null): LimitStatus => {
  switch (status) {
    case 'APPROVED':
      return 'APPROVED';
    case 'PENDING_GUARANTEE':
      return 'KODIT_REVIEW';
    case 'SUBMITTED':
    case 'REVIEWING':
      return 'REVIEW';
    case 'BANK_REJECTED':
    case 'GUARANTEE_REJECTED':
      return 'EXCLUDED';
    default:
      return 'NONE';
  }
};

const toLimit = (l: CompanyLimitDto): CounterpartyLimit => ({
  counterpartyId: id(l.buyerCompanyId),
  counterpartyName: l.buyerCompanyName,
  status: limitStatus(l.status),
  amount: l.approvedAmount === null ? undefined : num(l.approvedAmount),
  approvedRate: l.approvedAmount === null ? undefined : LOAN_RATIO * 100,
  used: l.usedAmount === null ? undefined : num(l.usedAmount),
  expireAt: optDate(l.endDate),
  appliedAt: optDate(l.createdAt),
});

const fetchOrders = (direction?: OrderDirection) =>
  api<OrderSummaryDto[]>('GET', `/companies/orders${qs({ direction, size: 100 })}`);
const fetchLoans = () => api<CompanyLoanDto[]>('GET', '/companies/loans');
const fetchLimits = () => api<CompanyLimitDto[]>('GET', '/companies/limit-applications');

/** 값이 아직 없을 때(404) 기본값으로 넘어가도 되는 조회에 씁니다 */
async function orDefault<T>(promise: Promise<T>, fallback: T): Promise<T> {
  try {
    return await promise;
  } catch (e) {
    if (e instanceof ApiError && (e.status === 404 || e.status === 403)) return fallback;
    throw e;
  }
}

/** 이 발주로 지금 신청할 수 있는 생산자금 */
function availableFor(
  order: { direction: OrderDirection; status: string; counterpartyName: string; amount: number },
  limits: CompanyLimitDto[],
): { amount: number; reason: string } | null {
  if (order.direction !== 'received') return null;
  if (order.status !== 'ACCEPTED' && order.status !== 'DELIVERED') return null;
  const limit = limits.find(
    (l) => l.buyerCompanyName === order.counterpartyName && l.status === 'APPROVED',
  );
  if (!limit) return null;
  const remaining = num(limit.approvedAmount) - num(limit.usedAmount);
  const amount = Math.max(0, Math.min(Math.floor(order.amount * LOAN_RATIO), remaining));
  return amount > 0
    ? { amount, reason: '발주금액의 80%와 거래 상대별 한도 잔액 중 작은 금액' }
    : null;
}

/** 기업 홈 — 내 정보 + 발주 목록 + 한도 + 경보를 모아서 만듭니다 */
export async function getHome(): Promise<CorpHome> {
  const [me, orders, limits, alerts] = await Promise.all([
    api<CompanyProfileDto>('GET', '/companies/me'),
    fetchOrders(),
    orDefault(fetchLimits(), []),
    orDefault(api<CompanyAlertsDto>('GET', '/companies/alerts'), { current: [], resolved: [] }),
  ]);
  const all = orders.map(toOrderSummary);
  const received = all.filter((o) => o.direction === 'received');
  const sent = all.filter((o) => o.direction === 'sent');
  const sentTodo = sent.filter((o) => o.todo);
  const approved = limits.filter((l) => l.status === 'APPROVED');
  const limitApproved = approved.reduce((sum, l) => sum + num(l.approvedAmount), 0);
  const limitUsed = approved.reduce((sum, l) => sum + num(l.usedAmount), 0);
  const todoKinds = [...new Set(sentTodo.map((o) => o.todo))].join(' · ');
  return {
    company: {
      name: me.companyName,
      industry: me.industry ?? '',
      ceoName: me.ceoName ?? '',
      bizNo: me.businessNo,
    },
    asOf: now(),
    summary: {
      receivedPending: received.filter((o) => o.status === 'PENDING').length,
      sentTodo: sentTodo.length,
      sentTodoDetail: todoKinds,
      limitBalance: limitApproved - limitUsed,
      limitApproved,
      limitUsed,
      alertCount: alerts.current.length,
    },
    received,
    sent,
  };
}

/** 발주 목록 — GET /api/v1/companies/orders?direction= */
export async function getOrders(direction?: OrderDirection): Promise<OrderSummary[]> {
  return (await fetchOrders(direction)).map(toOrderSummary);
}

/** 발주 상세 — GET /api/v1/companies/orders/{id} (+ 받은 발주면 대출·한도도 함께 조회) */
export async function getOrder(orderId: string): Promise<OrderDetail> {
  const o = await api<OrderDetailDto>('GET', `/companies/orders/${encodeURIComponent(orderId)}`);
  const summary = toOrderSummary(o);
  const received = o.direction === 'received';
  const [loans, limits] = received
    ? await Promise.all([orDefault(fetchLoans(), []), orDefault(fetchLimits(), [])])
    : [[], []];
  const loan = loans.find((l) => id(l.orderId) === summary.id);
  const delivered = Boolean(o.deliveredAt || o.deliveryDate);
  return {
    ...summary,
    senderName: o.senderName,
    receiverName: o.receiverName,
    quantity: num(o.quantity),
    unit: '',
    place: o.place ?? '',
    payDueDate: date(o.payDueDate),
    deliveredQuantity: delivered ? num(o.quantity) : 0,
    deliveredAt: optDate(o.deliveredAt ?? o.deliveryDate),
    receivedAt: optDate(o.receivedAt),
    paidAt: optDate(o.paidAt),
    completedAt: optDate(o.completedAt),
    history: (o.history ?? []).map((h) => ({
      date: dateTime(h.date),
      action: h.action,
      actor: h.actor,
    })),
    loan: loan ? toOrderLoan(loan) : undefined,
    loanAvailable: loan ? null : availableFor({ ...summary, status: summary.status }, limits),
  };
}

const ACTION_PATH: Record<OrderAction, string> = {
  accept: 'accept',
  reject: 'reject',
  cancel: 'cancel',
  deliver: 'deliveries',
  receive: 'deliveries/confirm',
  pay: 'payments',
  confirmPayment: 'payments/confirm',
  reportUnpaid: 'payments/not-received',
};

/** 발주 진행 처리 — POST /api/v1/companies/orders/{id}/{처리}. 처리 뒤 상세를 다시 불러옵니다 */
export async function orderAction(orderId: string, action: OrderAction): Promise<OrderDetail> {
  await api('POST', `/companies/orders/${encodeURIComponent(orderId)}/${ACTION_PATH[action]}`);
  return getOrder(orderId);
}

/**
 * 납품 등록 — POST /api/v1/companies/orders/{id}/deliveries
 * 백엔드는 나눠 납품을 받지 않고 한 번에 전량 납품으로 등록합니다. quantity는 보내지 않습니다.
 */
export async function deliverOrder(orderId: string, _quantity: number): Promise<OrderDetail> {
  void _quantity;
  return orderAction(orderId, 'deliver');
}

/** 발주 등록 — POST /api/v1/companies/orders */
export async function createOrder(body: CreateOrderRequest): Promise<OrderDetail> {
  const created = await api<{ orderId: number }>('POST', '/companies/orders', {
    supplierId: Number(body.receiverId),
    itemName: body.item,
    quantity: body.quantity,
    orderAmount: body.amount,
    deliveryDueDate: body.dueDate,
    deliveryLocation: body.place,
    expectedPaymentDate: body.payDueDate,
    memo: body.memo ?? null,
  });
  return getOrder(id(created.orderId));
}

/** 발주를 낼 수 있는 기업 목록 — GET /api/v1/companies/counterparties */
export async function getCounterparties(): Promise<Counterparty[]> {
  const list = await api<CounterpartyDto[]>('GET', '/companies/counterparties');
  return list.map((c) => ({ id: id(c.companyId), name: c.companyName, bizNo: c.businessNo }));
}

/** 생산자금 현황 — 한도 + 등급 + 대출 + 받은 발주를 모아서 만듭니다 */
export async function getFund(): Promise<FundOverview> {
  const [limits, grade, loans, received] = await Promise.all([
    orDefault(fetchLimits(), []),
    orDefault(api<CompanyGradeDto | null>('GET', '/companies/grade'), null),
    orDefault(fetchLoans(), []),
    fetchOrders('received'),
  ]);
  const loanOrderIds = new Set(loans.map((l) => id(l.orderId)));
  const applicable = received
    .map(toOrderSummary)
    .filter((o) => (o.status === 'ACCEPTED' || o.status === 'DELIVERED') && !loanOrderIds.has(o.id))
    .map((o) => {
      const available = availableFor(o, limits);
      return {
        orderId: o.id,
        item: o.item,
        counterpartyName: o.counterpartyName,
        amount: o.amount,
        status: o.status,
        availableAmount: available?.amount,
        blockedReason: available ? undefined : '거래 상대 한도가 승인되지 않았거나 잔액이 없습니다',
      };
    });
  return {
    limits: limits.map(toLimit),
    grade: {
      label: gradeLabel(grade?.gradeStatus),
      pd: percent(grade?.defaultProbability),
      score: num(grade?.score),
      reasons: (grade?.reasons ?? []).map((r) => ({
        text: r.text,
        kind: /good|positive|low/i.test(r.kind) ? ('good' as const) : ('warn' as const),
      })),
    },
    applicable,
    loans: loans.map((l) => ({
      ...toOrderLoan(l),
      orderId: id(l.orderId),
      orderLabel: l.itemName,
      requestedAt: date(l.createdAt),
      maxAmount: num(l.loanAmount),
      canIncrease: false,
    })),
  };
}

/**
 * 생산자금 신청 — POST /api/v1/companies/loans { orderId, amount }
 * 화면에서 고른 금액으로 신청합니다. 최대 금액(발주금액의 80%와 한도 잔액 중 작은 금액)을 넘으면 백엔드가 거절합니다.
 */
export async function requestLoan(orderId: string, amount: number): Promise<OrderDetail> {
  await api('POST', '/companies/loans', {
    orderId: Number(orderId),
    amount: amount > 0 ? amount : null,
  });
  return getOrder(orderId);
}

/** 생산자금 추가 실행 — 백엔드에 없는 기능입니다 (명세에도 없음) */
export function increaseLoan(_loanId: string, _amount: number): Promise<OrderDetail> {
  void _loanId;
  void _amount;
  return Promise.reject(
    new ApiError('생산자금 추가 실행은 아직 지원하지 않습니다.', 501, 'NOT_SUPPORTED'),
  );
}

/**
 * 한도 신청 — POST /api/v1/companies/limit-applications { buyerCompanyId, accountId, termIds }
 * 대금 수령 계좌는 내 정보의 첫 계좌를, 약정은 한도 신청 약관(LIMIT_APPLICATION) 전체를 동의한 것으로 보냅니다.
 */
export async function applyLimit(counterpartyId: string): Promise<FundOverview> {
  const [me, terms] = await Promise.all([
    api<CompanyProfileDto>('GET', '/companies/me'),
    api<{ id: number; type: string }[]>('GET', '/terms'),
  ]);
  const account = me.accounts?.[0];
  if (!account) {
    throw new ApiError(
      '등록된 대금 수령 계좌가 없어 한도를 신청할 수 없습니다.',
      409,
      'ACCOUNT_NOT_FOUND',
    );
  }
  const termIds = terms.filter((t) => t.type === 'LIMIT_APPLICATION').map((t) => t.id);
  if (termIds.length === 0) {
    throw new ApiError('한도 신청 약관이 등록되어 있지 않습니다.', 409, 'TERM_NOT_FOUND');
  }
  await api('POST', '/companies/limit-applications', {
    buyerCompanyId: Number(counterpartyId),
    accountId: account.accountId,
    termIds,
  });
  return getFund();
}

const toPartnerAlert = (a: CompanyAlertItemDto): PartnerAlert => ({
  companyName: a.companyName,
  stage: alertStage(a.stage),
  reasons: a.reasons ?? [],
  impact: a.impact ?? '',
  resolvedAt: optDate(a.endAt),
});

/** 거래처 경보 — GET /api/v1/companies/alerts */
export async function getAlerts(): Promise<AlertsOverview> {
  const dto = await api<CompanyAlertsDto>('GET', '/companies/alerts');
  return { current: dto.current.map(toPartnerAlert), resolved: dto.resolved.map(toPartnerAlert) };
}

const toMyInfo = (me: CompanyProfileDto): MyInfo => ({
  company: {
    name: me.companyName,
    bizNo: me.businessNo,
    ceoName: me.ceoName ?? '',
    industry: me.industry ?? '',
    address: [me.address, me.addressDetail].filter(Boolean).join(' '),
    email: me.contactEmail ?? '',
  },
  consents: me.terms.flatMap((t) => {
    const key = consentKey(t.termType, t.termTitle);
    return key
      ? [
          {
            key,
            label: t.termTitle,
            required: t.required,
            agreed: t.agreed,
            agreedAt: date(t.agreedAt),
          },
        ]
      : [];
  }),
  account: { loginId: me.loginId, accountType: '기업회원', lastLogin: '', passwordChangedAt: '' },
});

/** 내 정보 — GET /api/v1/companies/me */
export async function getMyInfo(): Promise<MyInfo> {
  return toMyInfo(await api<CompanyProfileDto>('GET', '/companies/me'));
}

/** 선택 동의 변경 — PATCH /api/v1/companies/terms/{termId} { agreed } */
export async function updateConsent(key: string, agreed: boolean): Promise<MyInfo> {
  const me = await api<CompanyProfileDto>('GET', '/companies/me');
  const term = me.terms.find((t) => consentKey(t.termType, t.termTitle) === key);
  if (!term) throw new ApiError('해당 동의 항목을 찾을 수 없습니다.', 404, 'TERM_NOT_FOUND');
  await api('PATCH', `/companies/terms/${term.termId}`, { agreed });
  return getMyInfo();
}

const toPublicInfo = (c: PublicCompanyDto): CompanyPublicInfo => ({
  id: id(c.companyId),
  name: c.companyName,
  ceoName: c.ceoName ?? '',
  industry: c.industry ?? '',
  bizNo: c.businessNo,
  establishedOn: date(c.establishedOn),
  address: c.address ?? '',
  phone: c.phone ?? '',
  url: c.companyUrl ?? undefined,
  stockCode: c.stockCode ?? undefined,
});

/** 기업 검색 — GET /api/v1/companies/counterparties/search?query= */
export async function searchCompanies(query: string): Promise<CompanyPublicInfo[]> {
  const list = await api<PublicCompanyDto[]>(
    'GET',
    `/companies/counterparties/search${qs({ query })}`,
  );
  return list.map(toPublicInfo);
}

/** 기업 공개 정보 상세 — GET /api/v1/companies/counterparties/{id} */
export async function getCompanyDetail(companyId: string): Promise<CompanyPublicDetail> {
  const dto = await api<PublicCompanyDetailDto>(
    'GET',
    `/companies/counterparties/${encodeURIComponent(companyId)}`,
  );
  return { ...toPublicInfo(dto), myOrders: dto.myOrders };
}
