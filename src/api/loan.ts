import { USE_MOCK } from './client';
import * as real from './real/loan';
import type {
  AlertActionType,
  AlertDetail,
  LoanDashboard,
  LoanDetail,
  LoanList,
  LoanViewReason,
  RiskAlerts,
  RiskEvents,
  RiskEventType,
} from './types';
import * as mock from '../mocks/loan';

/** 여신 대시보드 */
export function getLoanDashboard(): Promise<LoanDashboard> {
  if (USE_MOCK) return mock.mockLoanDashboard();
  return real.getLoanDashboard();
}

/** 생산자금 대출 목록 */
export function getLoans(): Promise<LoanList> {
  if (USE_MOCK) return mock.mockLoans();
  return real.getLoans();
}

/** 대출 상세 */
export function getLoanDetail(id: string, reason: LoanViewReason): Promise<LoanDetail> {
  if (USE_MOCK) return mock.mockLoanDetail(id, reason);
  return real.getLoanDetail(id, reason);
}

/** 확인 항목 확인 표시 */
export function checkLoanFlag(id: string, flagId: string): Promise<LoanDetail> {
  if (USE_MOCK) return mock.mockCheckLoanFlag(id, flagId);
  return real.checkLoanFlag(id, flagId);
}

/** 승인하고 실행 */
export function approveLoan(id: string): Promise<LoanDetail> {
  if (USE_MOCK) return mock.mockApproveLoan(id);
  return real.approveLoan(id);
}

/** 보류 */
export function holdLoan(id: string, reason: string): Promise<LoanDetail> {
  if (USE_MOCK) return mock.mockHoldLoan(id, reason);
  return real.holdLoan(id, reason);
}

/** 리스크 경보 */
export function getRiskAlerts(): Promise<RiskAlerts> {
  if (USE_MOCK) return mock.mockRiskAlerts();
  return real.getRiskAlerts();
}

/** 경보 상세 */
export function getAlertDetail(id: string, reason: LoanViewReason): Promise<AlertDetail> {
  if (USE_MOCK) return mock.mockAlertDetail(id, reason);
  return real.getAlertDetail(id, reason);
}

/** 경보 조치 기록 */
export function addAlertAction(id: string, type: AlertActionType): Promise<AlertDetail> {
  if (USE_MOCK) return mock.mockAlertAction(id, type);
  return real.addAlertAction(id, type);
}

/** 이벤트 신호 목록 */
export function getRiskEvents(): Promise<RiskEvents> {
  if (USE_MOCK) return mock.mockRiskEvents();
  return real.getRiskEvents();
}

/** 이벤트 등록 */
export function registerEvent(body: {
  companyName: string;
  type: RiskEventType;
  occurredAt: string;
  detail?: string;
}): Promise<RiskEvents> {
  if (USE_MOCK) return mock.mockRegisterEvent(body);
  return real.registerEvent(body);
}

/** 이벤트 등록 취소 */
export function cancelEvent(id: string): Promise<RiskEvents> {
  if (USE_MOCK) return mock.mockCancelEvent(id);
  return real.cancelEvent(id);
}
