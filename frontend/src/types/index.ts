// PDFファイル関連の型定義
export interface PDF {
  id: string;
  company: string;
  file_name: string;
  uploaded_at: string;
  file_url: string;
  group_id?: string;
}

export interface PDFGroup {
  group_id: string;
  group_name: string;
  tags: string[];
  public_link?: string;
  pdf_ids?: string[];
}

// ユーザー関連の型定義
export interface User {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  dl_form?: string;
}

export interface Customer {
  id: string;
  company: string;
}

export interface CustomerWithUsers extends Customer {
  users: User[];
}

// ダウンロードリクエスト関連の型定義
export interface DownloadRequest {
  company: string;
  name: string;
  email: string;
  phone: string;
  position?: string;
  pdf_id?: string;
  group_id?: string;
}

export interface DownloadRequestResponse extends DownloadRequest {
  id: string;
  requested_at: string;
  downloaded_files: string[];
} 