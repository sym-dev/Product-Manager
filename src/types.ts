/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Service {
  id: string;
  name: string;
  description: string;
  priceType: 'fixed' | 'per_page' | 'range';
  price: number;
  category: string;
  createdAt: any; // Firestore Timestamp or ISO string
  updatedAt: any;
  ownerId: string;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  imageUrl: string;
  createdAt: any;
  updatedAt: any;
  ownerId: string;
}

export interface OrderItem {
  id: string; // Product ID or Service ID
  name: string;
  type: 'product' | 'service';
  quantity: number;
  price: number;
  customSpecs?: string; // e.g. custom paper size, duplex setting, envelope text
}

export interface Order {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: OrderItem[];
  totalPrice: number;
  status: 'pending' | 'processing' | 'completed' | 'cancelled';
  createdAt: any;
  updatedAt: any;
}

export interface Inquiry {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  productOrServiceId?: string;
  productOrServiceName?: string;
  message: string;
  status: 'unread' | 'replied' | 'resolved';
  createdAt: any;
  updatedAt: any;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}
