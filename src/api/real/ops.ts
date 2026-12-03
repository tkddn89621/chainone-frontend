/* 은행 운영 화면: 실제 백엔드 호출 */
import { api, qs } from '../client';
import type {
  AuditLogs,
  AuditQuery,
  OpsDashboard,
  SignupApplication,
  SignupApprovals,
  SignupDetail,
  SignupViewReason,
} from '../types';
import type { EmployeeLogDto, SignupDetailDto, SignupSummaryDto, SummaryDto } from './dto';
import { toAuditLog, toBankSummary } from './bank';
import { consentKey, date, dateTime, id, now, optDate } from './util';

const enc = encodeURIComponent;

const toSignup = (s: SignupSummaryDto): SignupApplication => ({
  id: id(s.companyId),
  loginId: s.loginId,
  companyName: s.companyName,
  bizNo: s.businessNo,
  ceoName: s.ceoName ?? '',
  industry: s.industry ?? '',
  // 목록 응답에는 담당자 이메일이 없습니다 (상세에서 확인)
  email: '',
  appliedAt: date(s.createdAt),
  consents: {
    financialInfo: Boolean(s.optionalConsents?.financialInfo),
    creditInfo: Boolean(s.optionalConsents?.creditInfo),
  },
  status: s.status,
  decidedAt: optDate(s.decidedAt),
  decidedBy: s.decidedBy ?? undefined,
  rejectReason: s.rejectReason ?? undefined,
});

const fetchSignups = () => api<SignupSummaryDto[]>('GET', '/employees/companies/signups');
const fetchLogs = (q: AuditQuery = {}, size = 100) =>
  api<EmployeeLogDto[]>(
    'GET',
    `/employees/logs${qs({ from: q.from, to: q.to, employeeName: q.actor, size })}`,
  );

/** 기업 가입 신청 목록 — GET /api/v1/employees/companies/signups */
export async function getSignupApprovals(): Promise<SignupApprovals> {
  const list = (await fetchSignups()).map(toSignup);
  return {
    asOf: now(),
    pending: list.filter((s) => s.status === 'PENDING'),
    rejected: list.filter((s) => s.status === 'REJECTED'),
    approved: list.filter((s) => s.status === 'APPROVED'),
  };
}

/** 가입 승인 — POST /api/v1/employees/companies/{id}/approve */
export async function approveSignup(companyId: string): Promise<SignupApprovals> {
  await api('POST', `/employees/companies/${enc(companyId)}/approve`);
  return getSignupApprovals();
}

/** 가입 반려 — POST /api/v1/employees/companies/{id}/reject { reason } */
export async function rejectSignup(companyId: string, reason: string): Promise<SignupApprovals> {
  await api('POST', `/employees/companies/${enc(companyId)}/reject`, { reason });
  return getSignupApprovals();
}

/** 처리·조회 기록 — GET /api/v1/employees/logs?from=&to=&employeeName= (종류는 받은 뒤 화면에서 거릅니다) */
export async function getAuditLogs(q: AuditQuery): Promise<AuditLogs> {
  const all = (await fetchLogs(q, 200)).map(toAuditLog);
  const logs = q.kind ? all.filter((l) => l.kind === q.kind) : all;
  return { asOf: now(), actors: [...new Set(all.map((l) => l.actor).filter(Boolean))], logs };
}

/** 가입 신청 상세 — GET /api/v1/employees/companies/{id}/signup?reason= */
export async function getSignupDetail(
  companyId: string,
  reason: SignupViewReason,
): Promise<SignupDetail> {
  const d = await api<SignupDetailDto>(
    'GET',
    `/employees/companies/${enc(companyId)}/signup${qs({ reason })}`,
  );
  const [department = '', ...rest] = (d.contactDepartmentPosition ?? '').split(' ');
  const terms = d.terms ?? [];
  const agreed = (key: 'financialInfo' | 'creditInfo') =>
    terms.some((t) => consentKey('', t.termTitle) === key && t.agreed === true);
  return {
    id: id(d.companyId),
    loginId: d.loginId,
    companyName: d.companyName,
    bizNo: d.businessNo,
    ceoName: d.ceoName ?? '',
    industry: d.industry ?? '',
    email: d.contactEmail ?? '',
    appliedAt: date(d.createdAt),
    consents: { financialInfo: agreed('financialInfo'), creditInfo: agreed('creditInfo') },
    status: d.status,
    appliedTime: dateTime(d.createdAt),
    zipCode: d.postalCode ?? '',
    address: d.address ?? '',
    addressDetail: d.addressDetail ?? '',
    manager: {
      name: d.contactName ?? '',
      department,
      position: rest.join(' '),
      phone: d.contactPhone ?? '',
      email: d.contactEmail ?? '',
    },
    notifications: {
      orderProgress: {
        email: Boolean(d.notifications?.orderProgress?.email),
        sms: Boolean(d.notifications?.orderProgress?.sms),
      },
      riskAlert: {
        email: Boolean(d.notifications?.riskAlert?.email),
        sms: Boolean(d.notifications?.riskAlert?.sms),
      },
    },
    consentList: terms.flatMap((t) => {
      const key = consentKey('', t.termTitle);
      return key
        ? [{ key, label: t.termTitle, required: t.required === true, agreed: t.agreed === true }]
        : [];
    }),
    checks: (d.checks ?? []).map((c) => ({ label: c.label, result: c.result, ok: c.ok !== false })),
  };
}

/** 운영 대시보드 — 업무 현황 + 가입 대기 + 최근 기록을 모아서 만듭니다 */
export async function getOpsDashboard(): Promise<OpsDashboard> {
  const [summary, signups, logs] = await Promise.all([
    api<SummaryDto>('GET', '/employees/summary'),
    fetchSignups(),
    fetchLogs({}, 10),
  ]);
  return {
    ...toBankSummary(summary),
    asOf: now(),
    pendingSignups: signups.map(toSignup).filter((s) => s.status === 'PENDING'),
    recentLogs: logs.map(toAuditLog),
  };
}
