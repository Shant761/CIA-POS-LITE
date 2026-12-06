import { Capacitor, registerPlugin } from '@capacitor/core';

export type HdmOperator = { id: number; name: string; deps: number[] };
export type HdmDepartment = { id: number; name: string; type: number };

export interface CiaHdmPlugin {
  getLocalIpAddress(): Promise<{ ip: string }>;
  configure(options: { host: string; port: number; hdmPassword: string }): Promise<{ ok: boolean }>;
  testConnection(): Promise<{ ok: boolean; host: string; port: number; connectMs: number; transport: 'TCP' }>;
  getOperatorsAndDepartments(): Promise<{ list?: { c?: HdmOperator[]; d?: HdmDepartment[] } }>;
  login(options: { cashier: number; pin: string }): Promise<{ key: string }>;
  logout(): Promise<Record<string, unknown>>;
  issueReceipt(options: { receipt: Record<string, unknown> }): Promise<Record<string, unknown>>;
  getReceiptInfo(options: { receiptSequence: number }): Promise<Record<string, unknown>>;
  printLastReceiptCopy(): Promise<Record<string, unknown>>;
  getRefundableReceipt(options: { receiptId: string; crn: string }): Promise<Record<string, unknown>>;
  issueRefund(options: { refund: Record<string, unknown> }): Promise<Record<string, unknown>>;
  getDeviceDateTime(): Promise<{ dt?: string }>;
  getPaymentSystems(): Promise<{ PaymentSystems?: Array<{ code: number; name: string }> }>;
  validateEmark(options: { code: string }): Promise<Record<string, unknown>>;
}

const NativeCiaHdm = registerPlugin<CiaHdmPlugin>('CiaHdm');

export const ciaHdm = {
  isNative: () => Capacitor.isNativePlatform(),
  getLocalIpAddress: NativeCiaHdm.getLocalIpAddress,
  configure: NativeCiaHdm.configure,
  testConnection: NativeCiaHdm.testConnection,
  getOperatorsAndDepartments: NativeCiaHdm.getOperatorsAndDepartments,
  login: NativeCiaHdm.login,
  logout: NativeCiaHdm.logout,
  issueReceipt: NativeCiaHdm.issueReceipt,
  getReceiptInfo: NativeCiaHdm.getReceiptInfo,
  printLastReceiptCopy: NativeCiaHdm.printLastReceiptCopy,
  getRefundableReceipt: NativeCiaHdm.getRefundableReceipt,
  issueRefund: NativeCiaHdm.issueRefund,
  getDeviceDateTime: NativeCiaHdm.getDeviceDateTime,
  getPaymentSystems: NativeCiaHdm.getPaymentSystems,
  validateEmark: NativeCiaHdm.validateEmark,
};
