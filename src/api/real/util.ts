/* 백엔드 값을 화면용 값으로 바꾸는 공통 함수 */
import type {
  AlertStage,
  ConsentKey,
  GradeLabel,
  LoanStatus,
  OrderStatus,
  ReviewStatus,
} from '../types';
import type { BackendLoanStatus, GradeStatus, LimitApplicationStatus } from './dto';

export const id = (value: number | string | null | undefined): string =>
  value === null || value === undefined ? '' : String(value);

export const num = (value: number | string | null | undefined): number => {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
};

/** 'YYYY-MM-DDTHH:mm:ss' → 'YYYY-MM-DD HH:mm' */
export const dateTime = (value: string | null | undefined): string =>
  value ? value.replace('T', ' ').slice(0, 16) : '';

/** 'YYYY-MM-DDTHH:mm:ss' → 'YYYY-MM-DD' */
export const date = (value: string | null | undefined): string => (value ? value.slice(0, 10) : '');

export const optDate = (value: string | null | undefined): string | undefined =>
  value ? value.slice(0, 10) : undefined;

export const now = (): string =>
  dateTime(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString());

/** 부실확률: 백엔드는 0~1 비율, 화면은 % */
export const percent = (probability: number | null | undefined): number =>
  Math.round(num(probability) * 1000) / 10;

export const gradeLabel = (status: GradeStatus | string | null | undefined): GradeLabel =>
  status === 'EXCLUDED' ? '제외' : status === 'WATCH' ? '관찰' : '안정';

const STAGES: AlertStage[] = ['정상', '관심', '주의', '경보'];
export const alertStage = (value: string | null | undefined): AlertStage => {
  if (value && (STAGES as string[]).includes(value)) return value as AlertStage;
  switch (value) {
    case 'WATCH':
      return '관심';
    case 'CAUTION':
      return '주의';
    case 'ALERT':
      return '경보';
    default:
      return '정상';
  }
};

/** 경보 단계 기준 점수 (백엔드 AlertStage와 같은 값) */
export const STAGE_SCORES = { watch: 40, caution: 50, alert: 60 };
export const stageOfScore = (score: number): AlertStage =>
  score >= STAGE_SCORES.alert
    ? '경보'
    : score >= STAGE_SCORES.caution
      ? '주의'
      : score >= STAGE_SCORES.watch
        ? '관심'
        : '정상';

const ORDER_STATUSES: OrderStatus[] = [
  'PENDING',
  'ACCEPTED',
  'DELIVERED',
  'RECEIVED',
  'PAID',
  'COMPLETED',
  'REJECTED',
  'CANCELED',
];
export const orderStatus = (value: string | null | undefined): OrderStatus => {
  const upper = (value ?? '').toUpperCase();
  if (upper === 'CANCELLED') return 'CANCELED';
  return (ORDER_STATUSES as string[]).includes(upper) ? (upper as OrderStatus) : 'PENDING';
};

export const reviewStatus = (
  status: LimitApplicationStatus | string | null | undefined,
): ReviewStatus => {
  switch (status) {
    case 'APPROVED':
      return 'APPROVED';
    case 'PENDING_GUARANTEE':
      return 'KODIT_REVIEW';
    case 'BANK_REJECTED':
    case 'GUARANTEE_REJECTED':
      return 'EXCLUDED';
    default:
      return 'REVIEW';
  }
};

export const loanStatus = (status: BackendLoanStatus | string | null | undefined): LoanStatus =>
  status === 'REQUESTED' || !status ? 'PENDING' : (status as LoanStatus);

/** 약관 종류(term_type) → 화면의 동의 항목 키 */
export const consentKey = (termType: string, title = ''): ConsentKey | undefined => {
  const type = termType.toUpperCase();
  if (type.includes('FINANCIAL') || title.includes('금융거래')) return 'financialInfo';
  if (type.includes('CREDIT') || title.includes('신용정보')) return 'creditInfo';
  if (type.includes('PRIVACY') || type.includes('PERSONAL') || title.includes('개인정보'))
    return 'privacy';
  if (
    type.includes('PLATFORM') ||
    type.includes('SHARE') ||
    title.includes('플랫폼') ||
    title.includes('공유')
  )
    return 'platformShare';
  if (
    type.includes('SERVICE') ||
    type.includes('TERMS') ||
    type.includes('USE') ||
    title.includes('이용약관')
  )
    return 'terms';
  return undefined;
};

/** 계좌 표시: 은행코드 + 계좌번호 */
export const accountText = (
  account: { bankCode: string; accountCode: string } | null | undefined,
): string => (account ? `${account.bankCode} ${account.accountCode}`.trim() : '');

/** 처리·조회 기록의 종류 */
export const logKind = (actionType: string): '조회' | '처리' =>
  actionType === 'VIEW_EVALUATION' || actionType === 'READ_MESSAGE' ? '조회' : '처리';
