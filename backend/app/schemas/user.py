from pydantic import BaseModel, Field, EmailStr
from typing import Optional, List

class UserBase(BaseModel):
    name: str = Field(..., description="氏名")
    company: str = Field(..., description="社名")
    phone: str = Field(..., description="電話番号")
    email: str = Field(..., description="メールアドレス")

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
    
class CustomerWithUsers(Customer):
    users: List[User] = Field(default=[], description="所属ユーザーリスト") 