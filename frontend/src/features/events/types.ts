export type EventKind = 'ANNUAL' | 'AD_HOC';

export type EventStatus =
  'DRAFT' | 'PENDING_REVIEW' | 'CHANGE_REQUESTED' | 'APPROVED' | 'SCHEDULED';

export interface EventRecord {
  id: string;
  planId: string;
  name: string;
  clubName: string;
  kind: EventKind;
  eventDate: string;
  location: string;
  sessions: number;
  itemCount: number;
  approvedItems: number;
  estimatedBudget: number;
  status: EventStatus;
  ownerName: string;
  description: string;
}

export interface EventInfoSection {
  id: string;
  title: string;
  subtitle: string;
  status: 'APPROVED' | 'IN_REVIEW' | 'PENDING';
}

export interface EventComment {
  id: string;
  author: string;
  initials: string;
  role: 'CHAIRMAN' | 'CLUB OWNER';
  createdAt: string;
  message: string;
  attachment?: string;
}

export interface EventBudgetItem {
  id: string;
  code: string;
  name: string;
  unitPrice: number;
  quantity: number;
  sessions: number;
  status: 'APPROVED' | 'PENDING_REVIEW' | 'CHANGE_REQUESTED';
  comments: number;
}

export interface EventBudgetCategory {
  id: string;
  name: string;
  items: EventBudgetItem[];
}

export interface AuditEntry {
  id: string;
  title: string;
  actor: string;
  createdAt: string;
  detail: string;
}
