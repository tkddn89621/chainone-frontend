/* 은행 여신 화면: 실제 백엔드 호출 */
import { api, ApiError, qs } from '../client';
import type {
  AlertActionType,
  AlertDetail,
  LoanDashboard,
  LoanDetail,
  LoanList,
  LoanRow,
  LoanViewReason,
  RiskAlert,
  RiskAlerts,
  RiskEvent,
  RiskEvents,
  RiskEventType,
  RiskSignal,
  RiskSignalKind,
} from '../types';
import type {
  CompanyEventDto,
  EmployeeAlertDto,
  LoanDetailDto,
  LoanSummaryDto,
  PaymentDelayDto,
  SummaryDto,
} from './dto';
import { fetchChains, toBankSummary } from './bank';
import {
  accountText,
  alertStage,
  date,
  dateTime,
  gradeLabel,
  id,
  loanStatus,
  now,
  num,
  optDate,
  orderStatus,
  STAGE_SCORES,
} from './util';

const enc = encodeURIComponent;

/** 경보 신호 가중치. 설정값 API가 없어 화면 기본값을 씁니다 (백엔드 이벤트 가중치 30과 같은 값) */
const WEIGHTS = { payDelay: 25, repayDelay: 25, orderDrop: 10, deliveryDelay: 10, event: 30 };

const toLoanRow = (l: LoanSummaryDto): LoanRow => ({
  id: id(l.loanId),
  companyName: l.companyName,
  orderId: l.orderNumber ?? id(l.orderId),
  orderItem: l.itemName,
  counterpartyName: l.buyerCompanyName,
  amount: num(l.loanAmount),
  status: loanStatus(l.status),
  // 확인 항목(flag)은 백엔드에 아직 없습니다
  flagCount: 0,
  appliedAt: date(l.createdAt),
  executedAt: optDate(l.loanExecutionDate),
  dueDate: optDate(l.loanExpirationDate),
});

const fetchLoans = () => api<LoanSummaryDto[]>('GET', '/employees/loans');
const fetchAlerts = () => api<EmployeeAlertDto[]>('GET', '/employees/alerts');

/** 생산자금 대출 목록 — GET /api/v1/employees/loans + 대금 지급 지연 GET /api/v1/employees/orders/payments */
export async function getLoans(): Promise<LoanList> {
  const [loans, delays] = await Promise.all([
    fetchLoans(),
    api<PaymentDelayDto[]>('GET', '/employees/orders/payments').catch((e) => {
      if (e instanceof ApiError && e.status !== 401) return [] as PaymentDelayDto[];
      throw e;
    }),
  ]);
  const rows = loans.map(toLoanRow);
  return {
    asOf: now(),
    pending: rows.filter((r) => r.status === 'PENDING' || r.status === 'HOLD'),
    loans: rows.filter((r) => r.status !== 'PENDING' && r.status !== 'HOLD'),
    paymentDelays: delays.map((d) => ({
      orderId: d.orderNumber ?? id(d.orderId),
      item: d.itemName,
      from: d.buyerCompanyName,
      to: d.supplierCompanyName,
      amount: num(d.paymentAmount),
      payDueDate: date(d.expectedPaymentDate),
    })),
  };
}

const toLoanDetail = (l: LoanDetailDto): LoanDetail => {
  const orderAmount = num(l.order?.orderAmount);
  const amount = num(l.loanAmount);
  return {
    id: id(l.loanId),
    companyName: l.companyName,
    orderId: l.order?.orderNumber ?? id(l.order?.orderId),
    orderItem: l.order?.itemName ?? '',
    counterpartyName: '',
    amount,
    status: loanStatus(l.status),
    flagCount: 0,
    appliedAt: date(l.createdAt),
    executedAt: optDate(l.loanExecutionDate),
    dueDate: optDate(l.loanExpirationDate),
    orderAmount,
    ratio: orderAmount > 0 ? Math.round((amount / orderAmount) * 100) : 0,
    orderStatus: orderStatus(l.order?.orderStatus),
    chainPath: [],
    limit: { amount: num(l.creditLimit?.approvedAmount), used: num(l.creditLimit?.usedAmount) },
    grade: gradeLabel(l.gradeStatus),
    alertStage: '정상',
    account: accountText(l.account),
    flags: [],
    holdReason: l.status === 'HOLD' ? (l.reviewReason ?? undefined) : undefined,
    decidedBy: l.employeeName ?? undefined,
    decidedAt: optDate(l.loanExecutionDate),
  };
};

/** 대출 상세 — GET /api/v1/employees/loans/{id}?reason= (조회 기록이 남습니다) */
export async function getLoanDetail(loanId: string, reason: LoanViewReason): Promise<LoanDetail> {
  const [dto, alerts] = await Promise.all([
    api<LoanDetailDto>('GET', `/employees/loans/${enc(loanId)}${qs({ reason })}`),
    fetchAlerts().catch(() => [] as EmployeeAlertDto[]),
  ]);
  const detail = toLoanDetail(dto);
  const alert = alerts.find((a) => a.companyName === dto.companyName);
  return { ...detail, alertStage: alert ? alertStage(alert.stage) : '정상' };
}

/** 확인 항목 체크 — 백엔드에 아직 없습니다. 상세만 다시 불러옵니다 */
export function checkLoanFlag(loanId: string, _flagId: string): Promise<LoanDetail> {
  void _flagId;
  return getLoanDetail(loanId, '승인 심사');
}

/** 대출 승인·실행 — POST /api/v1/employees/loans/{id}/approve */
export async function approveLoan(loanId: string): Promise<LoanDetail> {
  await api('POST', `/employees/loans/${enc(loanId)}/approve`);
  return getLoanDetail(loanId, '승인 심사');
}

/** 대출 보류 — POST /api/v1/employees/loans/{id}/hold { reason } */
export async function holdLoan(loanId: string, reason: string): Promise<LoanDetail> {
  await api('POST', `/employees/loans/${enc(loanId)}/hold`, { reason });
  return getLoanDetail(loanId, '승인 심사');
}

/** 경보 근거 문장으로 신호 종류를 가늠합니다 (백엔드는 근거를 글자로만 줍니다) */
const signalKind = (text: string): RiskSignalKind =>
  text.startsWith('이벤트')
    ? 'event'
    : /상환/.test(text)
      ? 'repayDelay'
      : /지급|입금|대금/.test(text)
        ? 'payDelay'
        : /납품|납기/.test(text)
          ? 'deliveryDelay'
          : /발주|수주/.test(text)
            ? 'orderDrop'
            : 'event';

const SIGNAL_LABEL: Record<RiskSignalKind, string> = {
  payDelay: '대금 지급 지연',
  repayDelay: '상환 지연',
  orderDrop: '수주 감소',
  deliveryDelay: '납품 지연',
  event: '이벤트 신호',
};

const ACTION_TYPES: AlertActionType[] = ['관찰 강화', '거래처 통지', '담당자 면담', '조치 완료'];

const toRiskAlert = (a: EmployeeAlertDto): RiskAlert => {
  const signals: RiskSignal[] = (a.reasons ?? []).map((text) => {
    const kind = signalKind(text);
    return { kind, label: SIGNAL_LABEL[kind], detail: text, points: 0 };
  });
  const immediate = (a.reasons ?? []).find((text) => /부도|회생|휴업|폐업/.test(text));
  return {
    id: id(a.alertId),
    companyName: a.companyName,
    tier: '',
    industry: a.industry ?? '',
    signals,
    score: num(a.totalScore),
    stage: alertStage(a.stage),
    immediate,
    actions: (a.actions ?? [])
      .filter((x) => (ACTION_TYPES as string[]).includes(x.actionType))
      .map((x) => ({
        type: x.actionType as AlertActionType,
        by: x.employeeName ?? '',
        at: dateTime(x.createdAt),
      })),
    // 위험 전파(거래 상대별 영향)는 백엔드에 아직 없습니다
    propagation: [],
  };
};

/** 경보 목록 — GET /api/v1/employees/alerts */
export async function getRiskAlerts(): Promise<RiskAlerts> {
  const alerts = (await fetchAlerts()).map(toRiskAlert);
  return {
    asOf: now(),
    stats: {
      alertCompanies: alerts.length,
      cautionOrAbove: alerts.filter((a) => a.score >= STAGE_SCORES.caution).length,
      newSignalsThisWeek: 0,
      actionsDone: alerts.filter((a) => a.actions.some((x) => x.type === '조치 완료')).length,
    },
    stages: STAGE_SCORES,
    weights: WEIGHTS,
    alerts,
  };
}

/** 경보 상세 — GET /api/v1/employees/alerts/{id} */
export async function getAlertDetail(
  alertId: string,
  _reason: LoanViewReason,
): Promise<AlertDetail> {
  void _reason;
  const dto = await api<EmployeeAlertDto>('GET', `/employees/alerts/${enc(alertId)}`);
  return { ...toRiskAlert(dto), stages: STAGE_SCORES };
}

/** 경보 조치 기록 — POST /api/v1/employees/alerts/{id}/actions { actionType } */
export async function addAlertAction(alertId: string, type: AlertActionType): Promise<AlertDetail> {
  await api('POST', `/employees/alerts/${enc(alertId)}/actions`, { actionType: type });
  return getAlertDetail(alertId, '사후관리');
}

/** 이벤트 종류: 화면 글자 ↔ 백엔드 코드 */
const EVENT_CODE: Record<RiskEventType, string> = {
  체납: 'TAX_ARREARS',
  '신용등급 하락': 'CREDIT_RATING_DOWNGRADED',
  부도: 'DISHONORED',
  '회생 신청': 'REHABILITATION',
  '휴·폐업': 'CLOSED',
};
const EVENT_LABEL: Record<string, RiskEventType> = {
  TAX_ARREARS: '체납',
  CREDIT_RATING_DOWNGRADED: '신용등급 하락',
  DISHONORED: '부도',
  REHABILITATION: '회생 신청',
  CLOSED: '휴·폐업',
  SUSPENDED: '휴·폐업',
};

const toRiskEvent = (e: CompanyEventDto): RiskEvent => ({
  id: id(e.companyEventId),
  companyName: e.companyName,
  type: EVENT_LABEL[e.eventType] ?? '신용등급 하락',
  detail: e.detail ?? undefined,
  occurredAt: date(e.occurredOn),
  registeredBy: e.employeeName ?? '',
  cancelled: e.cancelled,
});

/** 체인에 나오는 기업의 이름 → ID. 이벤트 등록 화면의 기업 선택에 씁니다 */
async function companyDirectory(): Promise<Map<string, number>> {
  const chains = await fetchChains().catch(() => []);
  const map = new Map<string, number>();
  chains.forEach((c) => c.nodes.forEach((n) => map.set(n.companyName, n.companyId)));
  return map;
}

/** 이벤트 신호 목록 — GET /api/v1/employees/company-events */
export async function getRiskEvents(): Promise<RiskEvents> {
  const [events, directory] = await Promise.all([
    api<CompanyEventDto[]>('GET', '/employees/company-events'),
    companyDirectory(),
  ]);
  const names = new Set<string>([...directory.keys(), ...events.map((e) => e.companyName)]);
  return { asOf: now(), companies: [...names].sort(), events: events.map(toRiskEvent) };
}

/** 이벤트 신호 등록 — POST /api/v1/employees/company-events */
export async function registerEvent(body: {
  companyName: string;
  type: RiskEventType;
  occurredAt: string;
  detail?: string;
}): Promise<RiskEvents> {
  const [events, directory] = await Promise.all([
    api<CompanyEventDto[]>(
      'GET',
      `/employees/company-events${qs({ companyName: body.companyName })}`,
    ),
    companyDirectory(),
  ]);
  const companyId =
    directory.get(body.companyName) ??
    events.find((e) => e.companyName === body.companyName)?.companyId;
  if (!companyId)
    throw new ApiError(
      '기업을 찾을 수 없습니다. 기업 이름을 확인해 주세요.',
      404,
      'COMPANY_NOT_FOUND',
    );
  await api('POST', '/employees/company-events', {
    companyId,
    eventType: EVENT_CODE[body.type],
    occurredOn: body.occurredAt.slice(0, 10),
    detail: body.detail ?? null,
  });
  return getRiskEvents();
}

/** 이벤트 신호 취소 — POST /api/v1/employees/company-events/{id}/cancel */
export async function cancelEvent(eventId: string): Promise<RiskEvents> {
  await api('POST', `/employees/company-events/${enc(eventId)}/cancel`);
  return getRiskEvents();
}

/** 여신 대시보드 — 업무 현황 + 승인 대기 대출 + 경보를 모아서 만듭니다 */
export async function getLoanDashboard(): Promise<LoanDashboard> {
  const [summary, loans, alerts] = await Promise.all([
    api<SummaryDto>('GET', '/employees/summary'),
    fetchLoans(),
    fetchAlerts().catch(() => [] as EmployeeAlertDto[]),
  ]);
  return {
    ...toBankSummary(summary),
    asOf: now(),
    pendingLoans: loans.map(toLoanRow).filter((r) => r.status === 'PENDING' || r.status === 'HOLD'),
    alerts: alerts.map(toRiskAlert),
  };
}
