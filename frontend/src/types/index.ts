// PDFファイル関連の型定義
export interface PDF {
  id: string;
  customer_id: string;
  file_name: string;
  uploaded_at: string;
  file_url: string;
  uploaded_by?: string;
  source_url?: string; // 元URL
}

export interface PDFGroup {
  group_id: string;
  group_name: string;
  tags: string[];
  public_link?: string;
  customer_id?: string;  // 顧客ID
  created_by?: string;   // 作成者ID
}

export interface PDFGroupRelation {
  pdf_id: string;
  tag_id: string;
}

// ユーザー関連の型定義
export type UserRole = "admin" | "user";

export interface User {
  id: string;
  name: string;
  customer_id: string;
  phone: string;
  email: string;
  role?: UserRole;
  dl_form?: string;
}

export interface Customer {
  id: string;
  company: string;
  created_by?: string;
  user_id?: string;  // 担当ユーザーID
}

export interface CustomerWithUsers extends Customer {
  users: User[];
}

// ダウンロードリクエスト関連の型定義
export interface DownloadRequest {
  user_id: string;
  tag_id: string;
}

export interface DownloadRequestResponse {
  request_id: string;
  pdf_count: number;
  download_url?: string;
  group_name?: string;
} 