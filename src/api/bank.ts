import { USE_MOCK } from './client';
import * as real from './real/bank';
import type {
  BankMessages,
  BankRole,
  BankSummary,
  MyActivity,
  ChainQuery,
  ChainView,
  CompanyReviewLogQuery,
  CompanyReviewLogView,
  CompanyReviewOverview,
  CompanyReviewPatch,
  KoditResultRequest,
  ReviewApplications,
  ReviewDashboard,
  ReviewDecisionRequest,
  ReviewDetail,
  ViewReason,
} from './types';
import * as mock from '../mocks/bank';

/** 심사 대시보드 */
export function getReviewDashboard(): Promise<ReviewDashboard> {
  if (USE_MOCK) return mock.mockReviewDashboard();
  return real.getReviewDashboard();
}

/** 한도 신청 목록 */
export function getReviewApplications(): Promise<ReviewApplications> {
  if (USE_MOCK) return mock.mockReviewApplications();
  return real.getReviewApplications();
}

/** 한도 신청 상세 */
export function getReviewDetail(id: string, reason: ViewReason): Promise<ReviewDetail> {
  if (USE_MOCK) return mock.mockReviewDetail(id, reason);
  return real.getReviewDetail(id, reason);
}

/** 판정 확정 */
export function decideReview(id: string, body: ReviewDecisionRequest): Promise<ReviewDetail> {
  if (USE_MOCK) return mock.mockReviewDecision(id, body);
  return real.decideReview(id, body);
}

/** 신보 승인 결과 입력 */
export function submitKoditResult(id: string, body: KoditResultRequest): Promise<ReviewDetail> {
  if (USE_MOCK) return mock.mockKoditResult(id, body);
  return real.submitKoditResult(id, body);
}

/** 기업 심사 정보 */
export function getCompanyReviews(): Promise<CompanyReviewOverview> {
  if (USE_MOCK) return mock.mockCompanyReviews();
  return real.getCompanyReviews();
}

/** 기업 심사 정보 수정 이력 */
export function getCompanyReviewLogs(q: CompanyReviewLogQuery = {}): Promise<CompanyReviewLogView> {
  if (USE_MOCK) return mock.mockCompanyReviewLogs(q);
  return real.getCompanyReviewLogs(q);
}

/** 기업 심사 정보 수정 */
export function updateCompanyReview(
  id: string,
  patch: CompanyReviewPatch,
  reason?: string,
): Promise<CompanyReviewOverview> {
  if (USE_MOCK) return mock.mockUpdateCompanyReview(id, patch, reason);
  return real.updateCompanyReview(id, patch, reason);
}

/** 발주 체인 조회 */
export function getChains(q: ChainQuery = {}): Promise<ChainView> {
  if (USE_MOCK) return mock.mockChains(q);
  return real.getChains(q);
}

/** 은행 공통 집계 (심사·승인·가입 대기 건수) */
export function getBankSummary(): Promise<BankSummary> {
  if (USE_MOCK) return mock.mockBankSummary();
  return real.getBankSummary();
}

/** 단말 알림메시지 (로그인한 담당자 역할의 알림만) */
export function getBankMessages(role: BankRole): Promise<BankMessages> {
  if (USE_MOCK) return mock.mockBankMessages(role);
  return real.getBankMessages(role);
}

/** 확인용 알림을 열어 봄 (다음부터 빠짐) */
export function readBankMessage(role: BankRole, id: string): Promise<void> {
  if (USE_MOCK) return mock.mockReadBankMessage(role, id);
  return real.readBankMessage(role, id);
}

/** 로그인한 뒤 내 처리·조회 기록 */
export function getMyActivity(employeeNo: string, since: string): Promise<MyActivity> {
  if (USE_MOCK) return mock.mockMyActivity(employeeNo, since);
  return real.getMyActivity(employeeNo, since);
}
