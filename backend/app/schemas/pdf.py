from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class PDFBase(BaseModel):
    company: str = Field(..., description="会社名")
    file_name: str = Field(..., description="ファイル名")

class PDFCreate(PDFBase):
    pass

class PDFGroup(BaseModel):
    group_id: str = Field(..., description="グループID")
    group_name: str = Field(..., description="グループ名")
    tags: List[str] = Field(default=[], description="タグリスト")
    public_link: Optional[str] = Field(None, description="公開リンク")

class PDF(PDFBase):
    id: str = Field(..., description="PDF ID")
    uploaded_at: datetime = Field(..., description="アップロード日時")
    file_url: str = Field(..., description="ファイルURL")
    group_id: Optional[str] = Field(None, description="所属するグループID")

class DownloadRequest(BaseModel):
    company: str = Field(..., description="会社名")
    name: str = Field(..., description="氏名")
    email: str = Field(..., description="メールアドレス")
    phone: str = Field(..., description="電話番号")
    position: Optional[str] = Field(None, description="役職")
    
class DownloadRequestResponse(DownloadRequest):
    id: str = Field(..., description="リクエストID")
    requested_at: datetime = Field(..., description="リクエスト日時")
    downloaded_files: List[str] = Field(default=[], description="ダウンロードしたファイルIDリスト") 