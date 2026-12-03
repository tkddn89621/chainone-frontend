/* 회원가입: 실제 백엔드 호출 */
import { api, qs } from '../client';
import type { ConsentKey, SignupRequest, SignupResponse } from '../types';
import type { CompanySignupDto, IndustryDto, TermDto } from './dto';
import { consentKey, dateTime } from './util';

/** 아이디 중복 확인 — GET /api/v1/companies/check-id?loginId= */
export function checkLoginId(loginId: string): Promise<{ available: boolean }> {
  return api('GET', `/companies/check-id${qs({ loginId })}`);
}

/**
 * 기업 회원가입 신청 — POST /api/v1/companies/signup
 * 화면은 동의 항목을 이름(terms·privacy…)으로, 업종을 글자로 들고 있어서
 * 약관 목록(GET /terms)과 업종 목록(GET /companies/signup/industries)을 먼저 받아 ID·코드로 바꿉니다.
 */
export async function signupCorp(body: SignupRequest): Promise<SignupResponse> {
  const [terms, industries] = await Promise.all([
    api<TermDto[]>('GET', '/terms'),
    api<IndustryDto[]>('GET', '/companies/signup/industries'),
  ]);
  const consents = terms
    // 한도 신청 약정은 가입 때 받지 않습니다
    .filter((term) => term.type !== 'LIMIT_APPLICATION')
    .map((term) => {
      const key: ConsentKey | undefined = consentKey(term.type, term.title);
      // 화면에 없는 약관은 필수면 동의한 것으로, 선택이면 동의하지 않은 것으로 보냅니다
      const agreed = key ? Boolean(body.consents[key]) : term.required;
      return { termId: term.id, agreed };
    });
  const industry =
    industries.find((i) => i.code === body.company.industry || i.label === body.company.industry)
      ?.code ??
    industries.find((i) => i.code === 'OTHER_MANUFACTURING')?.code ??
    industries[0]?.code;
  const position = [body.manager.department, body.manager.position].filter(Boolean).join(' ');

  const dto = await api<CompanySignupDto>('POST', '/companies/signup', {
    businessNumber: body.company.bizNo,
    loginId: body.account.loginId,
    password: body.account.password,
    passwordConfirm: body.account.password,
    companyName: body.company.name,
    ceoName: body.company.ceoName,
    industry,
    postalCode: body.company.postalCode,
    address: body.company.address,
    addressDetail: body.company.addressDetail,
    contactName: body.manager.name,
    contactDepartmentPosition: position || null,
    contactPhone: body.manager.phone,
    contactEmail: body.manager.email,
    notificationPreferences: {
      orderProgressEmail: body.notifications.orderProgress.email,
      orderProgressSms: body.notifications.orderProgress.sms,
      supplyChainRiskEmail: body.notifications.riskAlert.email,
      supplyChainRiskSms: body.notifications.riskAlert.sms,
    },
    consents,
  });
  return {
    loginId: dto.loginId,
    companyName: dto.companyName,
    bizNo: dto.businessNumber,
    appliedAt: dateTime(dto.appliedAt),
    status: 'PENDING',
  };
}
