import { USE_MOCK } from './client';
import * as real from './real/corp';
import type {
  AlertsOverview,
  CompanyPublicDetail,
  CompanyPublicInfo,
  CorpHome,
  Counterparty,
  CreateOrderRequest,
  FundOverview,
  MyInfo,
  OrderAction,
  OrderDetail,
  OrderDirection,
  OrderSummary,
} from './types';
import * as mock from '../mocks/db';

/** 기업 홈 */
export function getHome(): Promise<CorpHome> {
  if (USE_MOCK) return mock.mockHome();
  return real.getHome();
}

/** 발주 목록 */
export function getOrders(direction?: OrderDirection): Promise<OrderSummary[]> {
  if (USE_MOCK) return mock.mockOrders(direction);
  return real.getOrders(direction);
}

/** 발주 상세 */
export function getOrder(id: string): Promise<OrderDetail> {
  if (USE_MOCK) return mock.mockOrder(id);
  return real.getOrder(id);
}

/** 발주 진행 처리 */
export function orderAction(id: string, action: OrderAction): Promise<OrderDetail> {
  if (USE_MOCK) return mock.mockOrderAction(id, action);
  return real.orderAction(id, action);
}

/**
 * 납품 등록
 * 남은 수량 안에서 나눠 등록할 수 있고, 남은 수량을 다 채우면 납품 등록(DELIVERED) 단계로 넘어갑니다.
 */
export function deliverOrder(id: string, quantity: number): Promise<OrderDetail> {
  if (USE_MOCK) return mock.mockDeliverOrder(id, quantity);
  return real.deliverOrder(id, quantity);
}

/** 발주 등록 */
export function createOrder(body: CreateOrderRequest): Promise<OrderDetail> {
  if (USE_MOCK) return mock.mockCreateOrder(body);
  return real.createOrder(body);
}

/** 발주를 낼 수 있는 기업 목록 */
export function getCounterparties(): Promise<Counterparty[]> {
  if (USE_MOCK) return mock.mockCounterparties();
  return real.getCounterparties();
}

/** 생산자금 현황 */
export function getFund(): Promise<FundOverview> {
  if (USE_MOCK) return mock.mockFund();
  return real.getFund();
}

/** 한도 신청 (거래 상대별) */
export function applyLimit(counterpartyId: string): Promise<FundOverview> {
  // 목업에는 한도 신청 처리가 없어 현황만 다시 돌려줍니다
  if (USE_MOCK) return mock.mockFund();
  return real.applyLimit(counterpartyId);
}

/** 생산자금 신청 */
export function requestLoan(orderId: string, amount: number): Promise<OrderDetail> {
  if (USE_MOCK) return mock.mockRequestLoan(orderId, amount);
  return real.requestLoan(orderId, amount);
}

/** 생산자금 추가 실행 */
export function increaseLoan(loanId: string, amount: number): Promise<OrderDetail> {
  if (USE_MOCK) return mock.mockIncreaseLoan(loanId, amount);
  return real.increaseLoan(loanId, amount);
}

/** 거래처 경보 */
export function getAlerts(): Promise<AlertsOverview> {
  if (USE_MOCK) return mock.mockAlerts();
  return real.getAlerts();
}

/** 내 정보 */
export function getMyInfo(): Promise<MyInfo> {
  if (USE_MOCK) return mock.mockMyInfo();
  return real.getMyInfo();
}

/** 선택 동의 변경 */
export function updateConsent(key: string, agreed: boolean): Promise<MyInfo> {
  if (USE_MOCK) return mock.mockUpdateConsent(key, agreed);
  return real.updateConsent(key, agreed);
}

/** 기업 검색 (공개 정보) */
export function searchCompanies(query: string): Promise<CompanyPublicInfo[]> {
  if (USE_MOCK) return mock.mockSearchCompanies(query);
  return real.searchCompanies(query);
}

/** 기업 공개 정보 상세 */
export function getCompanyDetail(id: string): Promise<CompanyPublicDetail> {
  if (USE_MOCK) return mock.mockCompanyDetail(id);
  return real.getCompanyDetail(id);
}
