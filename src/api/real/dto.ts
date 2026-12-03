/* 백엔드(Spring) 응답·요청 모양. 백엔드 DTO(record)와 이름을 맞춥니다. 화면용 타입은 ../types.ts */

export type GradeStatus = 'STABLE' | 'WATCH' | 'EXCLUDED';
export type LimitApplicationStatus =
  | 'SUBMITTED'
  | 'REVIEWING'
  | 'PENDING_GUARANTEE'
  | 'BANK_REJECTED'
  | 'GUARANTEE_REJECTED'
  | 'APPROVED';
export type BackendLoanStatus = 'REQUESTED' | 'HOLD' | 'EXECUTED' | 'OVERDUE' | 'REPAID';
export type EmployeeRole = 'ADMIN' | 'REVIEWER' | 'LOAN';
export type ReviewResult = 'PASS' | 'EXCLUDE';

export interface LoginDto {
  accessToken: string;
  accountType?: 'COMPANY' | 'EMPLOYEE';
  accountId?: number;
  loginId?: string;
  name?: string;
  role?: 'COMPANY' | EmployeeRole;
}
export interface BankNetworkDto {
  allowed: boolean;
  networkName: string;
  ip: string;
}
export interface TermDto {
  id: number;
  type: string;
  title: string;
  version: string;
  url: string | null;
  required: boolean;
}
export interface IndustryDto {
  code: string;
  label: string;
}
export interface CompanySignupDto {
  companyId: number;
  loginId: string;
  companyName: string;
  businessNumber: string;
  appliedAt: string;
  status: 'PENDING';
}

// ---------- 기업 ----------
export interface OrderSummaryDto {
  id: number;
  orderNumber: string;
  item: string;
  direction: 'received' | 'sent';
  counterpartyName: string;
  amount: number;
  dueDate: string;
  status: string;
  todo: string | null;
}
export interface OrderDetailDto extends OrderSummaryDto {
  senderName: string;
  receiverName: string;
  quantity: number;
  place: string | null;
  payDueDate: string | null;
  deliveryDate: string | null;
  deliveredAt: string | null;
  receivedAt: string | null;
  paidAt: string | null;
  completedAt: string | null;
  history: { date: string; action: string; actor: string }[];
}
export interface CounterpartyDto {
  companyId: number;
  companyName: string;
  businessNo: string;
}
export interface PublicCompanyDto {
  companyId: number;
  companyName: string;
  ceoName: string | null;
  industry: string | null;
  businessNo: string;
  establishedOn: string | null;
  address: string | null;
  phone: string | null;
  companyUrl: string | null;
  stockCode: string | null;
}
/** 상세는 공개 정보 항목이 같은 단계에 풀려서 옵니다 (백엔드 @JsonUnwrapped) */
export interface PublicCompanyDetailDto extends PublicCompanyDto {
  myOrders: { received: number; sent: number };
}
export interface CompanyLimitDto {
  buyerCompanyId: number;
  buyerCompanyName: string;
  limitApplicationId: number | null;
  status: string | null;
  createdAt: string | null;
  approvedAmount: number | null;
  usedAmount: number | null;
  endDate: string | null;
}
export interface CompanyGradeDto {
  gradeId: number;
  gradeStatus: GradeStatus;
  defaultProbability: number;
  score: number | null;
  calculatedAt: string;
  triggerType: string;
  reasons: { text: string; kind: string }[];
}
export interface CompanyLoanDto {
  loanId: number;
  orderId: number;
  orderNumber: string;
  itemName: string;
  loanAmount: number;
  status: BackendLoanStatus;
  createdAt: string;
  loanExecutionDate: string | null;
  loanExpirationDate: string | null;
  repaidAt: string | null;
  reviewReason?: string | null;
}
export interface CompanyAlertItemDto {
  alertId: number;
  companyName: string;
  stage: string;
  reasons: string[];
  impact: string;
  endAt: string | null;
}
export interface CompanyAlertsDto {
  current: CompanyAlertItemDto[];
  resolved: CompanyAlertItemDto[];
}
export interface CompanyProfileDto {
  companyId: number;
  loginId: string;
  companyName: string;
  businessNo: string;
  ceoName: string | null;
  industry: string | null;
  postalCode: string | null;
  address: string | null;
  addressDetail: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  createdAt: string | null;
  terms: {
    termId: number;
    termType: string;
    termTitle: string;
    required: boolean;
    agreed: boolean;
    agreedAt: string | null;
  }[];
  accounts: { accountId: number; bankCode: string; accountCode: string }[];
}

// ---------- 은행 · 심사 ----------
export interface ReviewDashboardDto {
  asOf: string;
  statusCounts: {
    total: number;
    submitted: number;
    reviewing: number;
    pendingGuarantee: number;
    approved: number;
    rejected: number;
  };
  workQueueCounts: {
    pendingLoanApprovals: number;
    pendingCompanySignups: number;
    activeRiskCompanies: number;
    processedToday: number;
  };
  pendingApplications: {
    applicationId: number;
    applicationNumber: string;
    companyId: number;
    companyName: string;
    buyerCompanyName: string;
    appliedAt: string;
    gradeStatus: GradeStatus | null;
    status: LimitApplicationStatus;
  }[];
  riskCompanies: {
    companyId: number;
    companyName: string;
    score: number | null;
    gradeStatus: GradeStatus | null;
    reasons: string | null;
  }[];
  capacity: {
    currency: string;
    guaranteeSupplyTotal: number | null;
    approvedLimitTotal: number | null;
    usedLimitTotal: number | null;
    outstandingLoanPrincipal: number | null;
    remainingGuaranteeSupply: number | null;
  };
  recentActions: {
    logId: number;
    occurredAt: string;
    actionType: string;
    targetId: number | null;
    reason: string | null;
  }[];
}
export interface ReviewApplicationSummaryDto {
  limitApplicationId: number;
  supplierCompanyName: string;
  buyerCompanyName: string;
  createdAt: string;
  defaultProbability: number | null;
  gradeStatus: GradeStatus | null;
  status: LimitApplicationStatus;
  approvedAmount: number | null;
  endDate: string | null;
  excludeReason: string | null;
}
export interface ReviewApplicationPageDto {
  content: ReviewApplicationSummaryDto[];
  totalElements: number;
  page: number;
  size: number;
  totalPages: number;
}
export interface OrderInfoDto {
  orderId: number;
  orderNumber: string;
  itemName: string;
  orderAmount: number;
  deliveryDueDate: string | null;
  quantity: number | null;
  deliveryLocation: string | null;
  orderStatus: string;
}
export interface ReviewApplicationDetailDto {
  limitApplicationId: number;
  supplierCompanyName: string;
  buyerCompanyName: string;
  createdAt: string;
  status: LimitApplicationStatus;
  account: { bankCode: string; accountCode: string } | null;
  consentCount: number;
  consentAgreedAt: string | null;
  checks: { label: string; ok: boolean | null; source: string | null }[];
  grade: {
    defaultProbability: number | null;
    gradeStatus: GradeStatus | null;
    explanation: string | null;
    factors: { type: string; message: string }[];
    stableBelow: number;
    excludeFrom: number;
  } | null;
  order: OrderInfoDto | null;
  chainTier: string | null;
  chainPath: string[] | null;
  systemResult: ReviewResult | null;
  reviewResult: ReviewResult | null;
  decision: { reason: string | null; employeeId: number | null; decidedAt: string | null } | null;
}
export interface CreditInfoDto {
  creditInfoId: number;
  companyId: number;
  companyName: string;
  gradeStatus: GradeStatus | null;
  defaultProbability: number | null;
  businessYears: number | null;
  revenue: number | null;
  debtRatio: number | null;
  hasDelinquency: boolean;
  hasTaxArrears: boolean;
  hasBankruptcy: boolean;
}
export interface CreditInfoLogDto {
  logId: number;
  createdAt: string;
  companyId: number;
  companyName: string;
  employeeName: string | null;
  content: string;
  reason: string | null;
}
export interface OrderChainDto {
  rootOrderId: number;
  rootCompanyName: string;
  orderTotal: number;
  loanBalance: number;
  nodes: { companyId: number; companyName: string; tier: string; alertStage: string | null }[];
  orders: {
    orderId: number;
    orderNumber: string;
    buyerCompanyName: string;
    supplierCompanyName: string;
    orderAmount: number;
    orderStatus: string;
    loan: { loanId: number; loanAmount: number; status: BackendLoanStatus } | null;
  }[];
}

// ---------- 은행 · 공통 ----------
export interface SummaryDto {
  asOf: string;
  counts: {
    signupPending: number;
    reviewPending: number;
    loanPending: number;
    alertCompanies: number;
  };
  product: {
    guaranteeTotal: number | null;
    approvedLimitSum: number | null;
    loanBalanceSum: number | null;
    remainingGuarantee: number | null;
  };
}
export interface EmployeeLogDto {
  logId: number;
  createdAt: string;
  employeeName: string | null;
  employeeRole: EmployeeRole | null;
  actionType: string;
  outcome: string;
  content: string;
  target: string | null;
  reason: string | null;
}
/** 내 처리·조회 기록(GET /employees/me/logs)은 항목이 적습니다 */
export interface MyLogDto {
  logId: number;
  createdAt: string;
  actionType: string;
  content: string;
}
export interface EmployeeMessageDto {
  messageId: string;
  createdAt: string;
  tag: string;
  urgent: boolean;
  title: string;
  detail: string;
  to: string;
  readOnOpen: boolean;
}
export interface NoticeListDto {
  notices: {
    noticeId: number;
    kind: string;
    title: string;
    audience: string[];
    postedAt: string;
    author: string | null;
    body: string[];
  }[];
  rules: { no: number; title: string; body: string[] }[];
}

// ---------- 은행 · 여신 ----------
export interface LoanSummaryDto {
  loanId: number;
  companyName: string;
  orderId: number;
  orderNumber: string;
  itemName: string;
  buyerCompanyName: string;
  loanAmount: number;
  status: BackendLoanStatus;
  createdAt: string;
  loanExecutionDate: string | null;
  loanExpirationDate: string | null;
}
export interface LoanDetailDto {
  loanId: number;
  companyName: string;
  createdAt: string;
  loanAmount: number;
  status: BackendLoanStatus;
  reviewStatus: string | null;
  reviewReason: string | null;
  loanInterestRate: number | null;
  loanExecutionDate: string | null;
  loanExpirationDate: string | null;
  employeeName: string | null;
  account: { bankCode: string; accountCode: string } | null;
  order: OrderInfoDto | null;
  creditLimit: { creditLimitId: number; approvedAmount: number; usedAmount: number } | null;
  gradeStatus: GradeStatus | null;
}
export interface PaymentDelayDto {
  orderPaymentId: number | null;
  orderId: number;
  orderNumber: string;
  itemName: string;
  buyerCompanyId: number;
  buyerCompanyName: string;
  supplierCompanyId: number;
  supplierCompanyName: string;
  paymentAmount: number;
  expectedPaymentDate: string | null;
  delayDays: number | null;
  receiptStatus: string | null;
}
export interface EmployeeAlertDto {
  alertId: number;
  companyId: number;
  companyName: string;
  industry: string | null;
  totalScore: number | null;
  stage: string;
  reasons: string[];
  createdAt: string | null;
  endAt: string | null;
  actions: { actionType: string; employeeName: string | null; createdAt: string }[];
}
export interface CompanyEventDto {
  companyEventId: number;
  companyId: number;
  companyName: string;
  eventType: string;
  detail: string | null;
  occurredOn: string;
  employeeName: string | null;
  createdAt: string;
  cancelled: boolean;
}

// ---------- 은행 · 운영 ----------
export interface SignupSummaryDto {
  companyId: number;
  companyName: string;
  loginId: string;
  businessNo: string;
  ceoName: string | null;
  industry: string | null;
  createdAt: string;
  optionalConsents: { financialInfo: boolean | null; creditInfo: boolean | null } | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  decidedAt: string | null;
  decidedBy: string | null;
  rejectReason: string | null;
}
export interface SignupDetailDto {
  companyId: number;
  createdAt: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  companyName: string;
  businessNo: string;
  ceoName: string | null;
  industry: string | null;
  postalCode: string | null;
  address: string | null;
  addressDetail: string | null;
  contactName: string | null;
  contactDepartmentPosition: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  loginId: string;
  terms:
    | { termId: number; termTitle: string; required: boolean | null; agreed: boolean | null }[]
    | null;
  notifications: {
    orderProgress: { email: boolean | null; sms: boolean | null } | null;
    riskAlert: { email: boolean | null; sms: boolean | null } | null;
  } | null;
  checks: { label: string; result: string; ok: boolean | null }[] | null;
}
