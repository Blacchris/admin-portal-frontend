import { api, normalizePage } from './client';
import type {
  AccountSummary,
  AuthResponse,
  CreateAdminInput,
  Page,
  RequestDetail,
  RequestSummary,
  ServiceRequestStatus,
} from './types';

export const authApi = {
  login: (email: string, password: string) =>
    api<AuthResponse>('/api/v1/auth/admin/login', { method: 'POST', body: { email, password }, auth: false }),
};

export const requestsApi = {
  /** The backend requires a status filter; there is no "all requests" endpoint. */
  async list(status: ServiceRequestStatus, page: number, size: number): Promise<Page<RequestSummary>> {
    const raw = await api<unknown>('/api/v1/service-request/customer-request', {
      query: { status, page, size, sort: 'createdAt,desc' },
    });
    return normalizePage<RequestSummary>(raw);
  },
  get: (id: number) => api<RequestDetail>(`/api/v1/service-request/customer-request/${id}`),
  updateStatus: (id: number, status: ServiceRequestStatus, rejectionReason?: string) =>
    api<RequestDetail>(`/api/v1/service-request/customer-request/${id}`, {
      method: 'PATCH',
      body: { serviceRequestStatus: status, rejectionReason },
    }),
};

export const quotationsApi = {
  /** Sending a quotation moves the request from PENDING to AWAITING_CUSTOMER_RESPONSE. */
  create: (serviceRequestId: number, amount: number, description: string) =>
    api<{ id: number }>('/api/v1/quotations', {
      method: 'POST',
      body: { serviceRequestId, amount, description: description || undefined },
    }),
  update: (id: number, amount: number, description: string) =>
    api<{ message: string }>('/api/v1/quotations', { method: 'PUT', body: { id, amount, description } }),
  /** Withdrawing sends the request back to PENDING. */
  remove: (id: number) => api<{ message: string }>(`/api/v1/quotations/${id}`, { method: 'DELETE' }),
};

export const adminsApi = {
  create: (input: CreateAdminInput) =>
    api<AccountSummary>('/api/v1/admin/administrators', { method: 'POST', body: input }),
};
