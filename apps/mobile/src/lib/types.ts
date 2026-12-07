export type Role = 'USER' | 'OWNER' | 'SUPERADMIN';

export interface Profile {
  id: string;
  role: Role;
  full_name: string;
  phone: string;
  avatar_url: string | null;
  is_blocked: boolean;
  shop_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface Shop {
  id: string;
  owner_id: string;
  name: string;
  upi_id: string;
  phone: string;
  address: string;
  status: 'PENDING' | 'ACTIVE' | 'SUSPENDED';
  max_customers: number;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  shop_id: string;
  user_id: string | null;
  display_name: string;
  phone: string;
  last_reminded: string | null;
  notes: string;
  is_blocked: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  shop_id: string;
  name: string;
  price: number;
  track_stock: boolean;
  stock: number;
  low_at: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BillItem {
  name: string;
  price: number;
  qty: number;
  product_id?: string | null;
}

export interface Bill {
  id: string;
  shop_id: string;
  customer_id: string;
  total: number;
  items: BillItem[];
  is_void: boolean;
  note: string;
  created_by: string | null;
  created_at: string;
}

export interface Payment {
  id: string;
  shop_id: string;
  customer_id: string;
  amount: number;
  method: 'cash' | 'upi' | 'other';
  note: string;
  is_void: boolean;
  created_by: string | null;
  created_at: string;
}

export interface KhataRow {
  customer_id: string;
  shop_id: string;
  display_name: string;
  phone: string;
  balance: number;
  last_activity: string | null;
  is_blocked: boolean;
}

export interface MyKhata {
  customer_id: string;
  shop_id: string;
  shop_name: string;
  balance: number;
  last_activity: string | null;
}

export interface MobileConfig {
  min_required_version: string;
  latest_version: string;
  store_url: string;
  maintenance_mode: boolean;
  message: string;
}

export interface PlatformConfig {
  announcement: string;
  signup_open: boolean;
}

export const rupees = (n: number): string =>
  '₹' + (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN');
