from pydantic import BaseModel, Field
from typing import List, Optional
from datetime import datetime

class PDFBase(BaseModel):
    customer_id: str = Field(..., description="顧客ID")
    file_name: str = Field(..., description="ファイル名")
    source_url: Optional[str] = Field(None, description="PDF元URL")

class PDFCreate(PDFBase):
    pass

class PDFGroup(BaseModel):
    group_id: str = Field(..., description="グループID")
    group_name: str = Field(..., description="グループ名")
    tags: List[str] = Field(default=[], description="タグリスト")
    public_link: Optional[str] = Field(None, description="公開リンク")
    customer_id: Optional[str] = Field(None, description="顧客ID")
    created_by: Optional[str] = Field(None, description="作成者ID")

class PDFGroupCreate(BaseModel):
    group_name: str = Field(..., description="グループ名")
    tags: List[str] = Field(default=[], description="タグリスト")
    customer_id: Optional[str] = Field(None, description="顧客ID")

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

class DownloadRequestResponse(BaseModel):
    request_id: str = Field(..., description="リクエストID")
    pdf_count: int = Field(..., description="ダウンロードするPDFの数")
    download_url: Optional[str] = Field(None, description="ダウンロードURL")
    group_name: Optional[str] = Field(None, description="グループ名")
    
class DownloadedFilesRelation(BaseModel):
    request_id: str = Field(..., description="リクエストID")
    pdf_id: str = Field(..., description="ダウンロードしたPDF ID") 