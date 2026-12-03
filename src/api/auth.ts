import { USE_MOCK } from './client';
import * as real from './real/auth';
import type { BankLoginResponse, BankNetworkStatus, LoginResponse } from './types';
import * as mock from '../mocks/db';
import { mockLoginBank } from '../mocks/bank';

/** 기업 로그인 */
export function loginCorp(loginId: string, password: string): Promise<LoginResponse> {
  if (USE_MOCK) return mock.mockLoginCorp(loginId, password);
  return real.loginCorp(loginId, password);
}

/** 은행 로그인 전 접속 망 확인 */
export function checkBankNetwork(): Promise<BankNetworkStatus> {
  if (USE_MOCK) return mock.mockBankNetwork();
  return real.checkBankNetwork();
}

/** 은행 직원 로그인 */
export function loginBank(employeeNo: string, password: string): Promise<BankLoginResponse> {
  if (USE_MOCK) return mockLoginBank(employeeNo, password);
  return real.loginBank(employeeNo, password);
}

/** 로그아웃 */
export function logout(): Promise<void> {
  if (USE_MOCK) return Promise.resolve();
  return real.logout();
}
