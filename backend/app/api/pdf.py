from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from fastapi.responses import StreamingResponse
import io
import zipfile
import requests
from datetime import datetime
from typing import List, Optional
import uuid

from ..core.firebase import firebase_manager
from ..schemas import PDFCreate, PDF, PDFGroup, DownloadRequest

router = APIRouter(prefix="/pdf", tags=["PDF管理"])

@router.post("/upload", response_model=PDF)
async def upload_pdf(
    company: str = Form(...),
    file: UploadFile = File(...),
    group_id: Optional[str] = Form(None)
):
    """PDFファイルをアップロードする"""
    try:
        file_content = await file.read()
        # Firebase Storageにファイルをアップロード
        file_url = firebase_manager.upload_file(
            file_data=file_content,
            file_name=file.filename,
            content_type=file.content_type
        )
        
        # PDFのメタデータをFirestoreに保存
        pdf_data = {
            "company": company,
            "file_name": file.filename,
            "uploaded_at": datetime.now(),
            "file_url": file_url,
            "group_id": group_id
        }
        
        pdf_id = firebase_manager.add_document("pdfs", pdf_data)
        
        return {
            "id": pdf_id,
            **pdf_data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"アップロード中にエラーが発生しました: {str(e)}")

@router.get("/list", response_model=List[PDF])
async def list_pdfs():
    """アップロード済みのPDFファイル一覧を取得する"""
    try:
        pdfs = firebase_manager.get_all_documents("pdfs")
        return pdfs
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"PDFリスト取得中にエラーが発生しました: {str(e)}")

@router.get("/group/{group_id}", response_model=List[PDF])
async def list_pdfs_by_group(group_id: str):
    """グループIDに紐づくPDFファイル一覧を取得する"""
    try:
        pdfs = firebase_manager.query_documents("pdfs", "group_id", "==", group_id)
        return pdfs
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"グループのPDF取得中にエラーが発生しました: {str(e)}")

@router.post("/group", response_model=PDFGroup)
async def create_pdf_group(group: PDFGroup):
    """PDFグループを作成する"""
    try:
        # 公開リンクを生成
        public_link = f"/download/{str(uuid.uuid4())}"
        
        group_data = {
            "group_name": group.group_name,
            "tags": group.tags,
            "public_link": public_link
        }
        
        group_id = firebase_manager.add_document("pdf_groups", group_data)
        
        return {
            "group_id": group_id,
            **group_data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"グループ作成中にエラーが発生しました: {str(e)}")

@router.get("/groups", response_model=List[PDFGroup])
async def list_pdf_groups():
    """PDFグループ一覧を取得する"""
    try:
        groups = firebase_manager.get_all_documents("pdf_groups")
        return groups
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"グループリスト取得中にエラーが発生しました: {str(e)}")

@router.post("/download", response_model=dict)
async def download_pdfs(download_request: DownloadRequest, group_id: str):
    """ユーザー情報を記録し、グループのPDFをダウンロードする"""
    try:
        # ユーザー情報をFirestoreに保存
        request_data = {
            "company": download_request.company,
            "name": download_request.name,
            "email": download_request.email,
            "phone": download_request.phone,
            "position": download_request.position,
            "requested_at": datetime.now(),
            "group_id": group_id,
            "downloaded_files": []
        }
        
        request_id = firebase_manager.add_document("download_requests", request_data)
        
        # グループに紐づくPDFを取得
        pdfs = firebase_manager.query_documents("pdfs", "group_id", "==", group_id)
        
        # ダウンロードしたファイルIDを記録
        downloaded_files = [pdf["id"] for pdf in pdfs]
        firebase_manager.update_document("download_requests", request_id, {"downloaded_files": downloaded_files})
        
        return {"request_id": request_id, "pdf_count": len(pdfs)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ダウンロードリクエスト処理中にエラーが発生しました: {str(e)}")

@router.get("/download/{group_id}/zip")
async def download_pdfs_as_zip(group_id: str):
    """PDFグループ内のファイルをZIPにまとめてダウンロードする"""
    try:
        # グループに紐づくPDFを取得
        pdfs = firebase_manager.query_documents("pdfs", "group_id", "==", group_id)
        
        if not pdfs:
            raise HTTPException(status_code=404, detail="グループにPDFファイルが見つかりませんでした")
        
        # ZIPファイルを作成
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w") as zip_file:
            for pdf in pdfs:
                response = requests.get(pdf["file_url"])
                if response.status_code == 200:
                    zip_file.writestr(pdf["file_name"], response.content)
        
        # ZIPファイルをダウンロード
        zip_buffer.seek(0)
        group = firebase_manager.get_document("pdf_groups", group_id)
        filename = f"{group['group_name'] if group else 'documents'}.zip"
        
        return StreamingResponse(
            zip_buffer, 
            media_type="application/zip",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ZIPファイル生成中にエラーが発生しました: {str(e)}") 