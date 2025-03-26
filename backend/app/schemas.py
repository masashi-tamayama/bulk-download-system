from enum import Enum
from typing import List, Optional
from pydantic import BaseModel

# ユーザーの役割を表すEnum
class UserRole(str, Enum):
    ADMIN = "admin"
    USER = "user"

# ユーザー関連のスキーマ
class User(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    customer_id: str
    role: UserRole = UserRole.USER
    dl_form: Optional[str] = None

class UserCreate(BaseModel):
    name: str
    customer_id: str
    phone: str
    email: str
    role: UserRole = UserRole.USER

# 顧客関連のスキーマ
class CustomerCreate(BaseModel):
    company: str

class Customer(BaseModel):
    id: str
    company: str
    created_by: Optional[str] = None  # 顧客情報を作成したユーザーID
    user_id: Optional[str] = None     # この顧客情報に紐づくユーザーID（担当者）

class CustomerWithUsers(Customer):
    users: List[User] = []

# PDF関連のスキーマ
class PDF(BaseModel):
    id: str
    customer_id: str
    file_name: str
    file_url: str
    uploaded_at: str
    uploaded_by: Optional[str] = None

class PDFGroup(BaseModel):
    group_id: str
    group_name: str
    tags: List[str] = []
    public_link: Optional[str] = None
    customer_id: Optional[str] = None  # 顧客ID
    created_by: Optional[str] = None   # 作成者ID

class PDFGroupCreate(BaseModel):
    group_name: str
    tags: List[str] = []
    customer_id: Optional[str] = None  # 顧客IDフィールドを追加

class PDFGroupRelation(BaseModel):
    pdf_id: str
    tag_id: str

class DownloadedFilesRelation(BaseModel):
    request_id: str
    pdf_id: str

# ダウンロードリクエスト関連のスキーマ
class DownloadRequest(BaseModel):
    user_id: str
    tag_id: str 