/* 은행 공지·규정: 실제 백엔드 호출 */
import { api } from '../client';
import type { BankNotices, BankRoleName } from '../types';
import type { NoticeListDto } from './dto';
import { date, id, now } from './util';

const KINDS = ['공지', '규정', '점검', '안내'] as const;
const ROLES: BankRoleName[] = ['심사', '여신', '운영'];

/** 공지 목록 — GET /api/v1/employees/notices (역할 구분 없이 전체 공지를 줍니다) */
export async function getBankNotices(_role: BankRoleName): Promise<BankNotices> {
  void _role;
  const dto = await api<NoticeListDto>('GET', '/employees/notices');
  return {
    asOf: now(),
    notices: dto.notices.map((n) => {
      const audience = (n.audience ?? []).filter((a): a is BankRoleName =>
        (ROLES as string[]).includes(a),
      );
      return {
        id: id(n.noticeId),
        kind: (KINDS as readonly string[]).includes(n.kind)
          ? (n.kind as (typeof KINDS)[number])
          : '공지',
        title: n.title,
        audience: audience.length ? audience : ROLES,
        postedAt: date(n.postedAt),
        author: n.author ?? '',
        body: n.body ?? [],
      };
    }),
    rules: dto.rules ?? [],
  };
}
