import { USE_MOCK } from './client';
import * as real from './real/ops';
import type {
  AuditLogs,
  AuditQuery,
  OpsDashboard,
  SignupApprovals,
  SignupDetail,
  SignupViewReason,
} from './types';
import * as mock from '../mocks/ops';

/** 운영 대시보드 */
export function getOpsDashboard(): Promise<OpsDashboard> {
  if (USE_MOCK) return mock.mockOpsDashboard();
  return real.getOpsDashboard();
}

/** 기업 가입 신청 목록 */
export function getSignupApprovals(): Promise<SignupApprovals> {
  if (USE_MOCK) return mock.mockSignupApprovals();
  return real.getSignupApprovals();
}

/** 가입 승인 */
export function approveSignup(id: string): Promise<SignupApprovals> {
  if (USE_MOCK) return mock.mockApproveSignup(id);
  return real.approveSignup(id);
}

/** 가입 반려 */
export function rejectSignup(id: string, reason: string): Promise<SignupApprovals> {
  if (USE_MOCK) return mock.mockRejectSignup(id, reason);
  return real.rejectSignup(id, reason);
}

/** 처리·조회 기록 */
export function getAuditLogs(q: AuditQuery): Promise<AuditLogs> {
  if (USE_MOCK) return mock.mockAuditLogs(q);
  return real.getAuditLogs(q);
}

/** 가입 신청 상세 */
export function getSignupDetail(id: string, reason: SignupViewReason): Promise<SignupDetail> {
  if (USE_MOCK) return mock.mockSignupDetail(id, reason);
  return real.getSignupDetail(id, reason);
}
