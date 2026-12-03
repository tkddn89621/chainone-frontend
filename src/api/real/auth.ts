/* 인증: 실제 백엔드 호출 */
import { api } from '../client';
import type { BankLoginResponse, BankNetworkStatus, BankRole, LoginResponse } from '../types';
import type { BankNetworkDto, LoginDto } from './dto';
import { id } from './util';

const BANK_ROLE: Record<string, { role: BankRole; label: string }> = {
  REVIEWER: { role: 'review', label: '심사 담당' },
  LOAN: { role: 'loan', label: '여신 담당' },
  ADMIN: { role: 'ops', label: '운영 담당' },
};

/** 기업 로그인 — POST /api/v1/auth/companies/login */
export async function loginCorp(loginId: string, password: string): Promise<LoginResponse> {
  const dto = await api<LoginDto>('POST', '/auth/companies/login', { loginId, password });
  const name = dto.name ?? loginId;
  return {
    accessToken: dto.accessToken,
    user: {
      type: 'corp',
      loginId: dto.loginId ?? loginId,
      companyId: id(dto.accountId),
      companyName: name,
      companyRole: '기업회원',
      userName: name,
    },
  };
}

/** 은행 접속 망 확인 — GET /api/v1/auth/employees/network */
export function checkBankNetwork(): Promise<BankNetworkStatus> {
  return api<BankNetworkDto>('GET', '/auth/employees/network');
}

/** 행원 로그인 — POST /api/v1/auth/employees/login (loginId 자리에 사원번호) */
export async function loginBank(employeeNo: string, password: string): Promise<BankLoginResponse> {
  const dto = await api<LoginDto>('POST', '/auth/employees/login', {
    loginId: employeeNo,
    password,
  });
  const role = BANK_ROLE[dto.role ?? ''] ?? BANK_ROLE.REVIEWER;
  return {
    accessToken: dto.accessToken,
    user: {
      type: 'bank',
      employeeNo: dto.loginId ?? employeeNo,
      name: dto.name ?? employeeNo,
      role: role.role,
      roleLabel: role.label,
    },
  };
}

/** 로그아웃 — POST /api/v1/auth/logout */
export async function logout(): Promise<void> {
  await api<void>('POST', '/auth/logout');
}
