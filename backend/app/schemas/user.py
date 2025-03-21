from pydantic import BaseModel, Field
from typing import Optional, List
from enum import Enum

class UserRole(str, Enum):
    ADMIN = "admin"
    USER = "user"

class UserBase(BaseModel):
    name: str = Field(..., description="氏名")
    customer_id: str = Field(..., description="所属顧客ID")
    phone: str = Field(..., description="電話番号")
    email: str = Field(..., description="メールアドレス")
    role: UserRole = Field(default=UserRole.USER, description="ユーザー権限")

class UserCreate(UserBase):
    pass

class User(UserBase):
    id: str = Field(..., description="ユーザーID")
    dl_form: Optional[str] = Field(None, description="ダウンロードフォームURL")
    
class CustomerBase(BaseModel):
    company: str = Field(..., description="会社名")
    
class CustomerCreate(CustomerBase):
    pass
    
class Customer(CustomerBase):
    id: str = Field(..., description="顧客ID")
    created_by: Optional[str] = Field(None, description="登録した管理者ID")
    
class CustomerWithUsers(Customer):
    users: List[User] = Field(default=[], description="所属ユーザーリスト") 