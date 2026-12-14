export type Role = 'CUSTOMER' | 'ADMIN';

export type ServiceRequestStatus =
  | 'PENDING'
  | 'AWAITING_CUSTOMER_RESPONSE'
  | 'REJECTED'
  | 'SCHEDULED'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export type ServiceType = 'WASTE_COLLECTION' | 'SEPTIC_COLLECTION';
export type QuotationStatus = 'AWAITING_CUSTOMER_RESPONSE' | 'ACCEPTED' | 'REJECTED';

/** Spring serialises LocalDateTime as an ISO string, or as [y, m, d, h, mi, s, nano] when timestamps are enabled. */
export type ApiDate = string | number[];

export interface AccountSummary {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
}

export interface AuthResponse {
  tokenType: string;
  accessToken: string;
  expiresIn: number;
  user: AccountSummary;
}

export interface Page<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface RequestSummary {
  id: number;
  serviceType: ServiceType;
  serviceRequestStatus: ServiceRequestStatus;
  preferredDate: ApiDate;
  customerName: string;
  createdAt: ApiDate;
}

export interface CustomerInfo {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
}

export interface AdminInfo {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
}

export interface QuotationInfo {
  id: number;
  amount: number;
  description: string | null;
  status: QuotationStatus;
}

export interface ReviewInfo {
  reviewId: number;
  rating: number;
  comment: string | null;
  createdAt: ApiDate;
  updatedAt: ApiDate | null;
}

export interface RequestDetail {
  id: number;
  customerInfo: CustomerInfo;
  serviceType: ServiceType;
  description: string | null;
  districtInfo: { id: number; name: string } | null;
  address: string;
  preferredDate: ApiDate;
  serviceRequestStatus: ServiceRequestStatus;
  decidedByAdmin: AdminInfo | null;
  decidedAt: ApiDate | null;
  rejectionReason: string | null;
  completedAt: ApiDate | null;
  createdAt: ApiDate;
  updatedAt: ApiDate | null;
  quotation: QuotationInfo | null;
  paid: boolean;
  review: ReviewInfo | null;
}

export interface CreateAdminInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}
