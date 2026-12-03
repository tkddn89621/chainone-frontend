import { USE_MOCK } from './client';
import * as real from './real/notices';
import type { BankNotices, BankRoleName } from './types';
import { mockBankNotices } from '../mocks/notices';

/** 공지·규정 */
export function getBankNotices(role: BankRoleName): Promise<BankNotices> {
  if (USE_MOCK) return mockBankNotices(role);
  return real.getBankNotices(role);
}
