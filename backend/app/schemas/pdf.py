from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class PDFBase(BaseModel):
    customer_id: str = Field(..., description="顧客ID")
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
    uploaded_by: Optional[str] = Field(None, description="アップロードしたユーザーID")
    file_url: str = Field(..., description="ファイルURL")

class PDFGroupRelation(BaseModel):
    pdf_id: str = Field(..., description="PDF ID")
    tag_id: str = Field(..., description="タグID")

class DownloadRequest(BaseModel):
    user_id: str = Field(..., description="ユーザーID")
    tag_id: str = Field(..., description="ダウンロードするタグID")
    requested_at: datetime = Field(..., description="リクエスト日時")
    completed_at: Optional[datetime] = Field(None, description="ダウンロード完了日時")
    
class DownloadRequestResponse(DownloadRequest):
    id: str = Field(..., description="リクエストID")
    
class DownloadedFilesRelation(BaseModel):
    request_id: str = Field(..., description="リクエストID")
    pdf_id: str = Field(..., description="ダウンロードしたPDF ID") 