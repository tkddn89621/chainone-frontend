/* 은행 심사·공통 화면: 실제 백엔드 호출 */
import { api, qs } from '../client';
import type {
  AuditLog,
  BankMessages,
  BankRole,
  BankSummary,
  Chain,
  ChainQuery,
  ChainTier,
  ChainView,
  CompanyReviewLogQuery,
  CompanyReviewLogView,
  CompanyReviewOverview,
  CompanyReviewPatch,
  KoditResultRequest,
  MyActivity,
  ReviewApplication,
  ReviewApplications,
  ReviewDashboard,
  ReviewDecisionRequest,
  ReviewDetail,
  ViewReason,
} from '../types';
import type {
  CreditInfoDto,
  CreditInfoLogDto,
  EmployeeLogDto,
  EmployeeMessageDto,
  MyLogDto,
  OrderChainDto,
  ReviewApplicationDetailDto,
  ReviewApplicationPageDto,
  ReviewApplicationSummaryDto,
  ReviewDashboardDto,
  SummaryDto,
} from './dto';
import {
  accountText,
  alertStage,
  date,
  dateTime,
  gradeLabel,
  id,
  loanStatus,
  logKind,
  now,
  num,
  optDate,
  orderStatus,
  percent,
  reviewStatus,
  stageOfScore,
} from './util';

/** 조회 사유(화면 글자) → 백엔드 코드 */
const VIEW_REASON_CODE: Record<ViewReason, string> = {
  '한도 심사': 'LIMIT_REVIEW',
  '신보 승인 결과 입력': 'GUARANTEE_RESULT',
  '사후 점검': 'FOLLOW_UP',
  '고객 문의 대응': 'CUSTOMER_INQUIRY',
};

const ACTION_LABEL: Record<string, string> = {
  VIEW_EVALUATION: '심사 상세 조회',
  APPROVE: '승인',
  REJECT: '반려',
  UPDATE_CREDIT_INFO: '심사 정보 수정',
  NOTICE: '공지 등록',
  READ_MESSAGE: '알림 확인',
  REGISTER_EVENT: '이벤트 신호 등록',
  ALERT_ACTION: '경보 조치',
};

const LOAN_STATUS_LABEL: Record<string, string> = {
  PENDING: '승인 대기',
  HOLD: '보류',
  EXECUTED: '실행',
  OVERDUE: '연체',
  REPAID: '상환 완료',
};

export const toAuditLog = (l: EmployeeLogDto): AuditLog => ({
  id: id(l.logId),
  at: dateTime(l.createdAt),
  actor: l.employeeName ?? '',
  kind: logKind(l.actionType),
  content: l.reason ? `${l.content} (사유: ${l.reason})` : l.content,
  target: l.target ?? '',
});

export const toBankSummary = (s: SummaryDto): BankSummary => ({
  counts: {
    reviewPending: num(s.counts.reviewPending),
    loanPending: num(s.counts.loanPending),
    alertCompanies: num(s.counts.alertCompanies),
    signupPending: num(s.counts.signupPending),
  },
  product: {
    guaranteeTotal: num(s.product.guaranteeTotal),
    approvedLimitSum: num(s.product.approvedLimitSum),
    loanBalanceSum: num(s.product.loanBalanceSum),
  },
});

const toApplication = (a: ReviewApplicationSummaryDto): ReviewApplication => ({
  id: id(a.limitApplicationId),
  companyId: '',
  companyName: a.supplierCompanyName,
  counterpartyName: a.buyerCompanyName,
  appliedAt: date(a.createdAt),
  pd: percent(a.defaultProbability),
  status: reviewStatus(a.status),
  amount: a.approvedAmount === null ? undefined : num(a.approvedAmount),
  expireAt: optDate(a.endDate),
  excludeReason: a.excludeReason ?? undefined,
});

/** 심사 대시보드 — GET /api/v1/employees/review/dashboard */
export async function getReviewDashboard(): Promise<ReviewDashboard> {
  const d = await api<ReviewDashboardDto>('GET', '/employees/review/dashboard');
  return {
    asOf: dateTime(d.asOf),
    counts: {
      reviewPending: num(d.statusCounts.submitted) + num(d.statusCounts.reviewing),
      loanPending: num(d.workQueueCounts.pendingLoanApprovals),
      alertCompanies: num(d.workQueueCounts.activeRiskCompanies),
      signupPending: num(d.workQueueCounts.pendingCompanySignups),
    },
    product: {
      guaranteeTotal: num(d.capacity.guaranteeSupplyTotal),
      approvedLimitSum: num(d.capacity.approvedLimitTotal),
      loanBalanceSum: num(d.capacity.outstandingLoanPrincipal),
    },
    today: d.pendingApplications.map((a) => ({
      id: id(a.applicationId),
      companyId: id(a.companyId),
      companyName: a.companyName,
      counterpartyName: a.buyerCompanyName,
      appliedAt: date(a.appliedAt),
      // 대시보드 응답에는 부실확률이 없습니다 (목록·상세에서 확인)
      pd: 0,
      status: reviewStatus(a.status),
    })),
    koditPending: num(d.statusCounts.pendingGuarantee),
    todayDone: num(d.workQueueCounts.processedToday),
    alerts: d.riskCompanies.map((r) => ({
      id: id(r.companyId),
      companyName: r.companyName,
      stage: stageOfScore(num(r.score)),
      score: num(r.score),
      signals: (r.reasons ?? '')
        .split(/\r?\n/)
        .map((text) => text.trim())
        .filter(Boolean)
        .map((label) => ({ label, points: 0 })),
    })),
    recentLogs: d.recentActions.map((a) => ({
      id: id(a.logId),
      at: dateTime(a.occurredAt),
      actor: '',
      kind: logKind(a.actionType),
      content: `${ACTION_LABEL[a.actionType] ?? a.actionType}${a.reason ? ` (사유: ${a.reason})` : ''}`,
      target: id(a.targetId),
    })),
  };
}

/** 한도 신청 목록 — GET /api/v1/employees/review/applications */
export async function getReviewApplications(): Promise<ReviewApplications> {
  const page = await api<ReviewApplicationPageDto>(
    'GET',
    `/employees/review/applications${qs({ page: 0, size: 100 })}`,
  );
  const applications = page.content.map(toApplication);
  return {
    asOf: now(),
    pending: applications.filter((a) => a.status === 'REVIEW' || a.status === 'KODIT_REVIEW'),
    done: applications.filter((a) => a.status === 'APPROVED' || a.status === 'EXCLUDED'),
  };
}

const toReviewDetail = (d: ReviewApplicationDetailDto): ReviewDetail => ({
  id: id(d.limitApplicationId),
  companyId: '',
  companyName: d.supplierCompanyName,
  counterpartyName: d.buyerCompanyName,
  appliedAt: date(d.createdAt),
  pd: percent(d.grade?.defaultProbability),
  status: reviewStatus(d.status),
  account: accountText(d.account),
  consentCount: num(d.consentCount),
  consentAt: dateTime(d.consentAgreedAt),
  checks: (d.checks ?? []).map((c) => ({ label: c.label, ok: c.ok !== false })),
  grade: {
    label: gradeLabel(d.grade?.gradeStatus),
    factors: (d.grade?.factors ?? []).map((f) => ({
      text: f.message,
      delta: /good|positive|low|decrease/i.test(f.type) ? -1 : 1,
    })),
    stableBelow: num(d.grade?.stableBelow ?? 4),
    excludeFrom: num(d.grade?.excludeFrom ?? 8),
  },
  order: {
    id: d.order?.orderNumber ?? id(d.order?.orderId),
    item: d.order?.itemName ?? '',
    amount: num(d.order?.orderAmount),
    dueDate: date(d.order?.deliveryDueDate),
    quantity: num(d.order?.quantity),
    unit: '',
    place: d.order?.deliveryLocation ?? '',
    status: orderStatus(d.order?.orderStatus),
  },
  chainPath: d.chainPath ?? [],
  systemDecision: d.systemResult ?? 'PASS',
  decision: d.reviewResult
    ? {
        result: d.reviewResult,
        reason: d.decision?.reason ?? undefined,
        by: d.decision?.employeeId ? `행원 ${d.decision.employeeId}` : '',
        at: dateTime(d.decision?.decidedAt),
      }
    : undefined,
});

/** 한도 신청 상세 — POST /api/v1/employees/review/applications/{id}/view (조회 기록이 남습니다) */
export async function getReviewDetail(
  applicationId: string,
  reason: ViewReason,
): Promise<ReviewDetail> {
  const dto = await api<ReviewApplicationDetailDto>(
    'POST',
    `/employees/review/applications/${encodeURIComponent(applicationId)}/view`,
    { reasonCode: VIEW_REASON_CODE[reason] ?? 'LIMIT_REVIEW', detailReason: null },
  );
  return toReviewDetail(dto);
}

/** 심사 확정 — POST /api/v1/employees/limit-applications/{id}/decision. 처리 뒤 상세를 다시 불러옵니다 */
export async function decideReview(
  applicationId: string,
  body: ReviewDecisionRequest,
): Promise<ReviewDetail> {
  await api('POST', `/employees/limit-applications/${encodeURIComponent(applicationId)}/decision`, {
    reviewResult: body.result,
    reason: body.reason ?? null,
  });
  return getReviewDetail(applicationId, '한도 심사');
}

/** 신보 승인 결과 입력 — POST /api/v1/employees/limit-applications/{id}/guarantee */
export async function submitKoditResult(
  applicationId: string,
  body: KoditResultRequest,
): Promise<ReviewDetail> {
  await api(
    'POST',
    `/employees/limit-applications/${encodeURIComponent(applicationId)}/guarantee`,
    {
      approved: body.approved,
      approvedAmount: body.amount ?? null,
      startDate: null,
      endDate: body.expireAt ?? null,
      reason: body.reason ?? null,
    },
  );
  return getReviewDetail(applicationId, '신보 승인 결과 입력');
}

/** 기업 심사 정보 — GET /api/v1/employees/credit-infos */
export async function getCompanyReviews(): Promise<CompanyReviewOverview> {
  const list = await api<CreditInfoDto[]>('GET', '/employees/credit-infos');
  return {
    asOf: now(),
    companies: list.map((c) => ({
      id: id(c.companyId),
      name: c.companyName,
      grade: gradeLabel(c.gradeStatus),
      years: num(c.businessYears),
      revenue: num(c.revenue),
      // 목록 응답에는 부채총계·자본총계가 없고 부채비율만 옵니다
      totalDebt: 0,
      totalEquity: 0,
      debtRatio: num(c.debtRatio),
      pd: percent(c.defaultProbability),
      overdue: c.hasDelinquency,
      taxArrears: c.hasTaxArrears,
      closed: false,
      bankruptcy: c.hasBankruptcy,
    })),
  };
}

/** 기업 심사 정보 수정 이력 — GET /api/v1/employees/credit-infos/logs */
export async function getCompanyReviewLogs(
  q: CompanyReviewLogQuery = {},
): Promise<CompanyReviewLogView> {
  const list = await api<CreditInfoLogDto[]>(
    'GET',
    `/employees/credit-infos/logs${qs({ companyName: q.company, employeeName: q.actor, from: q.from, to: q.to })}`,
  );
  const logs = list.map((l) => ({
    date: dateTime(l.createdAt),
    actor: l.employeeName ?? '',
    companyId: id(l.companyId),
    companyName: l.companyName,
    text: l.content,
    reason: l.reason ?? undefined,
  }));
  return { asOf: now(), logs, actors: [...new Set(logs.map((l) => l.actor).filter(Boolean))] };
}

/** 기업 심사 정보 수정 — POST /api/v1/employees/companies/{id}/credit-infos (새 줄로 쌓입니다) */
export async function updateCompanyReview(
  companyId: string,
  patch: CompanyReviewPatch,
  reason?: string,
): Promise<CompanyReviewOverview> {
  await api('POST', `/employees/companies/${encodeURIComponent(companyId)}/credit-infos`, {
    businessYears: patch.years,
    revenue: patch.revenue,
    totalLiabilities: patch.totalDebt,
    totalEquity: patch.totalEquity,
    hasDelinquency: patch.overdue,
    hasTaxArrears: patch.taxArrears,
    hasBankruptcy: patch.bankruptcy,
    reason: reason ?? null,
  });
  return getCompanyReviews();
}

const TIERS: ChainTier[] = ['시작 기업', '1차', '2차', '3차'];
const chainTier = (tier: string): ChainTier =>
  (TIERS as string[]).includes(tier)
    ? (tier as ChainTier)
    : tier === '0차' || /root|start/i.test(tier)
      ? '시작 기업'
      : '3차';

const toChain = (c: OrderChainDto): Chain => ({
  id: id(c.rootOrderId),
  rootName: c.rootCompanyName,
  orderTotal: num(c.orderTotal),
  loanBalance: num(c.loanBalance),
  nodes: c.nodes.map((n) => ({
    name: n.companyName,
    tier: chainTier(n.tier),
    stage: alertStage(n.alertStage),
  })),
  links: c.orders.map((o) => ({ orderId: o.orderNumber ?? id(o.orderId) })),
  rows: c.orders.map((o) => ({
    orderId: o.orderNumber ?? id(o.orderId),
    from: o.buyerCompanyName,
    to: o.supplierCompanyName,
    amount: num(o.orderAmount),
    status: orderStatus(o.orderStatus),
    loan: o.loan
      ? {
          id: id(o.loan.loanId),
          amount: num(o.loan.loanAmount),
          statusLabel: LOAN_STATUS_LABEL[loanStatus(o.loan.status)] ?? o.loan.status,
        }
      : undefined,
  })),
});

/** 발주 체인 원본 조회 — 여신 화면에서 기업 이름·ID를 찾을 때도 씁니다 */
export function fetchChains(q: ChainQuery = {}): Promise<OrderChainDto[]> {
  return api<OrderChainDto[]>(
    'GET',
    `/employees/orders/chains${qs({ companyName: q.companies, tier: q.tier })}`,
  );
}

/** 발주 체인 조회 — GET /api/v1/employees/orders/chains?companyName=&tier= */
export async function getChains(q: ChainQuery = {}): Promise<ChainView> {
  const [filtered, all] = await Promise.all([
    fetchChains(q),
    q.companies?.length || q.tier ? fetchChains() : Promise.resolve(null),
  ]);
  const source = all ?? filtered;
  return {
    asOf: now(),
    companies: [...new Set(source.flatMap((c) => c.nodes.map((n) => n.companyName)))],
    chains: filtered.map(toChain),
  };
}

/** 업무 현황 요약 — GET /api/v1/employees/summary (로그인한 역할에 맞는 값) */
export async function getBankSummary(): Promise<BankSummary> {
  return toBankSummary(await api<SummaryDto>('GET', '/employees/summary'));
}

/** 알림 목록 — GET /api/v1/employees/messages */
export async function getBankMessages(_role: BankRole): Promise<BankMessages> {
  void _role;
  const list = await api<EmployeeMessageDto[]>('GET', '/employees/messages');
  return {
    messages: list.map((m) => ({
      id: m.messageId,
      at: dateTime(m.createdAt),
      tag: m.tag,
      urgent: m.urgent,
      title: m.title,
      detail: m.detail,
      to: m.to,
      readOnOpen: m.readOnOpen,
    })),
  };
}

/** 알림 읽음 처리 — POST /api/v1/employees/messages/{id}/read */
export async function readBankMessage(_role: BankRole, messageId: string): Promise<void> {
  void _role;
  await api('POST', `/employees/messages/${encodeURIComponent(messageId)}/read`);
}

/** 내 처리·조회 기록 — GET /api/v1/employees/me/logs?since= */
export async function getMyActivity(_employeeNo: string, since: string): Promise<MyActivity> {
  void _employeeNo;
  // 화면은 'YYYY-MM-DD HH:mm'으로 들고 있고 백엔드는 ISO 형식(YYYY-MM-DDTHH:mm:ss)을 받습니다
  const iso = since.includes('T') ? since : since.replace(' ', 'T');
  const sinceParam = iso.length === 16 ? `${iso}:00` : iso.length === 10 ? `${iso}T00:00:00` : iso;
  const list = await api<MyLogDto[]>(
    'GET',
    `/employees/me/logs${qs({ since: sinceParam, size: 50 })}`,
  );
  return {
    since,
    items: list.map((l) => ({
      id: id(l.logId),
      at: dateTime(l.createdAt),
      actor: '',
      kind: logKind(l.actionType),
      content: l.content,
      target: '',
    })),
  };
}
