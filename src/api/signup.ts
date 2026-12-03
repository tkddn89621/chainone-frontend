import { USE_MOCK } from './client';
import * as real from './real/signup';
import type { SignupRequest, SignupResponse } from './types';
import * as mock from '../mocks/db';

/** 아이디 중복 확인 */
export function checkLoginId(loginId: string): Promise<{ available: boolean }> {
  if (USE_MOCK) return mock.mockCheckLoginId(loginId);
  return real.checkLoginId(loginId);
}

/** 기업 회원가입 신청 */
export function signupCorp(body: SignupRequest): Promise<SignupResponse> {
  if (USE_MOCK) return mock.mockSignup(body);
  return real.signupCorp(body);
}
