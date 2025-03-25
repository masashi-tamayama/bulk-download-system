from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends, status
from fastapi.responses import StreamingResponse, FileResponse
import io
import zipfile
import requests
from datetime import datetime
from typing import List, Optional
import uuid
import logging
from firebase_admin import auth
import os
from pathlib import Path

from ..core.firebase import firebase_manager
from ..core.auth import get_current_user, get_admin_user
from ..schemas import PDF, PDFGroup, DownloadRequest, PDFGroupRelation, DownloadedFilesRelation, User, UserRole, PDFGroupCreate

# ロガーの設定
logger = logging.getLogger(__name__)

# APIのURL
API_URL = os.getenv("BASE_URL", "http://localhost:8000")

router = APIRouter(prefix="/pdf", tags=["PDF管理"])

@router.post("/upload", response_model=PDF)
async def upload_pdf(
    customer_id: str = Form(...),
    file: UploadFile = File(...),
    tag_id: Optional[str] = Form(None),
    uploaded_by: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user)
):
    """PDFファイルをアップロードする（認証済みユーザーのみ）"""
    try:
        # 権限チェック: 管理者または同じ顧客のユーザーのみアップロード可能
        if current_user.role != UserRole.ADMIN and current_user.customer_id != customer_id:
            logger.warning(f"不正アクセス: ユーザー {current_user.id} が顧客 {customer_id} のPDFをアップロードしようとしました")
            raise HTTPException(status_code=403, detail="この顧客のPDFをアップロードする権限がありません")
        
        file_content = await file.read()
        # Firebase Storageにファイルをアップロード
        file_url = firebase_manager.upload_file(
            file_data=file_content,
            file_name=file.filename,
            content_type=file.content_type
        )
        
        # PDFのメタデータをFirestoreに保存
        pdf_data = {
            "customer_id": customer_id,
            "file_name": file.filename,
            "uploaded_at": datetime.now(),
            "uploaded_by": uploaded_by or current_user.id,  # アップロードしたユーザーIDを記録
            "file_url": file_url
        }
        
        pdf_id = firebase_manager.add_document("pdfs", pdf_data)
        
        # タグが指定されている場合、タグとPDFの関連を追加
        if tag_id:
            logger.info(f"PDFとグループの関連を作成: PDF ID={pdf_id}, グループID={tag_id}")
            relation_data = {
                "pdf_id": pdf_id,
                "tag_id": tag_id
            }
            relation_id = firebase_manager.add_document("pdf_group_relations", relation_data)
            logger.info(f"関連作成完了: relation_id={relation_id}")
        
        return {
            "id": pdf_id,
            **pdf_data
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"PDF アップロードエラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"アップロード中にエラーが発生しました: {str(e)}")

@router.get("/list", response_model=List[PDF])
async def list_pdfs(current_user: User = Depends(get_current_user)):
    """アップロード済みのPDFファイル一覧を取得する（権限に基づいてフィルタリング）"""
    try:
        pdfs = firebase_manager.get_all_documents("pdfs")
        
        # 権限に基づいてフィルタリング
        if current_user.role == UserRole.ADMIN:
            # 管理者は全PDFを閲覧可能
            return pdfs
        else:
            # 一般ユーザーは自分の顧客のPDFのみ閲覧可能
            return [
                pdf for pdf in pdfs 
                if pdf.get("customer_id") == current_user.customer_id
            ]
    except Exception as e:
        logger.error(f"PDFリスト取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"PDFリスト取得中にエラーが発生しました: {str(e)}")

@router.get("/group/{group_id}", response_model=PDFGroup)
async def get_group(group_id: str, current_user: User = Depends(get_current_user)):
    """特定のPDFグループ情報を取得する（権限に基づいてチェック）"""
    try:
        # グループの存在確認
        group = firebase_manager.get_document("pdf_groups", group_id)
        if not group:
            logger.warning(f"Group {group_id} not found")
            raise HTTPException(status_code=404, detail="指定されたグループが見つかりません")
        
        # 権限チェック
        if current_user.role != UserRole.ADMIN and group.get("customer_id") != current_user.customer_id:
            logger.warning(f"不正アクセス: ユーザー {current_user.id} がグループ {group_id} の情報を取得しようとしました")
            raise HTTPException(status_code=403, detail="このグループの情報を取得する権限がありません")
        
        # idをgroup_idに変換する処理
        if 'id' in group and 'group_id' not in group:
            group['group_id'] = group.pop('id')
            
        # 必須フィールドが存在することを確認
        if 'group_name' not in group:
            group['group_name'] = "名称未設定グループ"
            
        if 'tags' not in group:
            group['tags'] = []
            
        # 返却用データを作成
        result = {
            "group_id": group.get("group_id") or group_id,
            "group_name": group.get("group_name", "名称未設定グループ"),
            "tags": group.get("tags", []),
            "public_link": group.get("public_link"),
            "customer_id": group.get("customer_id"),
            "created_by": group.get("created_by")
        }
        
        # レスポンスを提供する
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"グループ情報取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"グループ情報の取得中にエラーが発生しました: {str(e)}")

@router.post("/group", response_model=PDFGroup)
async def create_pdf_group(group: PDFGroupCreate, current_user: User = Depends(get_current_user)):
    """PDFグループを作成する（認証済みユーザーのみ）"""
    try:
        # 公開リンクを生成
        public_link = f"/download/{str(uuid.uuid4())}"
        
        group_data = {
            "group_name": group.group_name,
            "tags": group.tags,
            "public_link": public_link,
            "customer_id": current_user.customer_id,  # 作成者の顧客IDを自動設定
            "created_by": current_user.id              # 作成者のIDを自動設定
        }
        
        group_id = firebase_manager.add_document("pdf_groups", group_data)
        
        # レスポンスモデルに合わせた形式で返す
        result = {
            "group_id": group_id,
            **group_data
        }
        
        return result
    except Exception as e:
        logger.error(f"PDFグループ作成エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"グループ作成中にエラーが発生しました: {str(e)}")

@router.post("/group/relation", response_model=PDFGroupRelation)
async def create_pdf_group_relation(relation: PDFGroupRelation, current_user: User = Depends(get_current_user)):
    """PDFとグループの関連を作成する（認証済みユーザーのみ）"""
    try:
        # PDFとグループの存在確認と権限チェック
        pdf = firebase_manager.get_document("pdfs", relation.pdf_id)
        group = firebase_manager.get_document("pdf_groups", relation.tag_id)
        
        if not pdf:
            raise HTTPException(status_code=404, detail="指定されたPDFが見つかりません")
        
        if not group:
            raise HTTPException(status_code=404, detail="指定されたグループが見つかりません")
        
        # 権限チェック: 管理者または同じ顧客のユーザーのみ操作可能
        if current_user.role != UserRole.ADMIN and (
            pdf.get("customer_id") != current_user.customer_id or 
            group.get("customer_id") != current_user.customer_id
        ):
            logger.warning(f"不正アクセス: ユーザー {current_user.id} がPDF {relation.pdf_id} とグループ {relation.tag_id} の関連を作成しようとしました")
            raise HTTPException(status_code=403, detail="このPDFまたはグループに対する操作権限がありません")
        
        relation_data = {
            "pdf_id": relation.pdf_id,
            "tag_id": relation.tag_id
        }
        
        relation_id = firebase_manager.add_document("pdf_group_relations", relation_data)
        
        return {
            **relation_data
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"PDF-グループ関連作成エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"PDFとグループの関連作成中にエラーが発生しました: {str(e)}")

@router.get("/groups", response_model=List[PDFGroup])
async def list_pdf_groups(current_user: User = Depends(get_current_user)):
    """PDFグループ一覧を取得する（権限に基づいてフィルタリング）"""
    try:
        groups = firebase_manager.get_all_documents("pdf_groups")
        
        # 各グループのidをgroup_idにマッピング
        for group in groups:
            if 'id' in group and 'group_id' not in group:
                group['group_id'] = group.pop('id')
        
        # 権限に基づいてフィルタリング
        if current_user.role == UserRole.ADMIN:
            # 管理者は全グループを閲覧可能
            return groups
        else:
            # 一般ユーザーは自分の顧客のグループのみ閲覧可能
            return [
                group for group in groups 
                if group.get("customer_id") == current_user.customer_id
            ]
    except Exception as e:
        logger.error(f"グループリスト取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"グループリスト取得中にエラーが発生しました: {str(e)}")

@router.post("/download", response_model=dict)
async def download_pdfs(download_request: DownloadRequest, current_user: User = Depends(get_current_user)):
    """ユーザー情報を記録し、グループのPDFをダウンロードする（認証済みユーザーのみ）"""
    try:
        logger.info(f"ダウンロードリクエスト受信: user_id={download_request.user_id}, tag_id={download_request.tag_id}")
        
        # グループの存在確認
        group = firebase_manager.get_document("pdf_groups", download_request.tag_id)
        if not group:
            logger.warning(f"グループが見つかりません: tag_id={download_request.tag_id}")
            raise HTTPException(status_code=404, detail=f"指定されたグループ(ID: {download_request.tag_id})が見つかりません")
        
        logger.info(f"グループ情報: {group}")
        
        # 権限チェック: 管理者または同じ顧客のユーザーのみダウンロード可能
        if current_user.role != UserRole.ADMIN and group.get("customer_id") != current_user.customer_id:
            logger.warning(f"不正アクセス: ユーザー {current_user.id} がグループ {download_request.tag_id} のPDFをダウンロードしようとしました")
            raise HTTPException(status_code=403, detail="このグループのPDFをダウンロードする権限がありません")
        
        # ダウンロードリクエストをFirestoreに保存
        request_data = {
            "user_id": download_request.user_id or current_user.id,  # リクエストにuser_idがない場合は現在のユーザーを使用
            "tag_id": download_request.tag_id,
            "requested_at": datetime.now(),
            "completed_at": None
        }
        
        request_id = firebase_manager.add_document("download_requests", request_data)
        
        # タグに関連するPDFを取得
        relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", download_request.tag_id)
        logger.info(f"グループ関連: {len(relations)}件の関連が見つかりました")
        
        # PDFファイルの情報を収集
        pdf_files = []
        for relation in relations:
            pdf_id = relation["pdf_id"]
            pdf_info = firebase_manager.get_document("pdfs", pdf_id)
            if pdf_info:
                pdf_files.append(pdf_info)
                logger.info(f"PDF情報: {pdf_info}")
            else:
                logger.warning(f"PDF情報が見つかりません: pdf_id={pdf_id}")
                
            # ダウンロード関連を記録
            relation_data = {
                "request_id": request_id,
                "pdf_id": pdf_id
            }
            firebase_manager.add_document("downloaded_files_relations", relation_data)
        
        # リクエスト完了時間を更新
        firebase_manager.update_document("download_requests", request_id, {"completed_at": datetime.now()})
        
        if not pdf_files:
            logger.warning(f"グループに関連するPDFが見つかりません: tag_id={download_request.tag_id}")
            if not relations:
                raise HTTPException(status_code=404, detail=f"このグループ(ID: {download_request.tag_id})には関連付けられたPDFファイルがありません")
            else:
                raise HTTPException(status_code=404, detail=f"このグループには{len(relations)}件の関連がありますが、有効なPDFファイルが見つかりません")
        
        # ダウンロード情報をレスポンスとして返す
        group_name = group.get("group_name", "unnamed_group")
        group_id = download_request.tag_id
        download_url = f"/pdf/download/{group_id}/zip"
        
        logger.info(f"ダウンロードレスポンス: request_id={request_id}, pdf_count={len(pdf_files)}")
        return {
            "request_id": request_id, 
            "pdf_count": len(pdf_files),
            "download_url": download_url,
            "group_name": group_name
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"ダウンロードリクエスト処理エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ダウンロードリクエスト処理中にエラーが発生しました: {str(e)}")

@router.get("/download/{group_id}/zip")
async def download_pdfs_as_zip(
    group_id: str, 
    token: Optional[str] = None,
    current_user: Optional[User] = Depends(get_current_user)
):
    """PDFグループ内のファイルをZIPにまとめてダウンロードする（認証済みユーザーのみ）"""
    try:
        # Firebase認証トークンの確認
        user = current_user
        
        # ユーザー情報の検証
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="認証が必要です")
        
        # グループの存在確認
        group = firebase_manager.get_document("pdf_groups", group_id)
        if not group:
            raise HTTPException(status_code=404, detail=f"グループ(ID: {group_id})が見つかりません")
        
        # 権限チェック: 管理者または同じ顧客のユーザーのみダウンロード可能
        if user.role != UserRole.ADMIN and group.get("customer_id") != user.customer_id:
            logger.warning(f"不正アクセス: ユーザー {user.id} がグループ {group_id} のPDFをZIPでダウンロードしようとしました")
            raise HTTPException(status_code=403, detail="このグループのPDFをダウンロードする権限がありません")
        
        # グループに紐づくPDFの関連を取得
        relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", group_id)
        
        if not relations:
            raise HTTPException(status_code=404, detail="グループにPDFファイルが見つかりませんでした")
        
        # 関連するPDF IDからPDF情報を取得
        pdfs = []
        for relation in relations:
            pdf_id = relation["pdf_id"]
            pdf = firebase_manager.get_document("pdfs", pdf_id)
            if pdf:
                pdfs.append({"id": pdf_id, **pdf})
        
        # ZIPファイルを作成
        zip_buffer = io.BytesIO()
        with zipfile.ZipFile(zip_buffer, "w") as zip_file:
            for pdf in pdfs:
                file_url = pdf["file_url"]
                
                try:
                    logger.info(f"ファイルダウンロード開始: {file_url}")
                    # Firebase Storage URLの場合
                    if "firebasestorage.googleapis.com" in file_url:
                        response = requests.get(file_url)
                        if response.status_code == 200:
                            pdf_content = response.content
                            zip_file.writestr(pdf["file_name"], pdf_content)
                            logger.info(f"Firebase Storageからファイル取得成功: {pdf['file_name']}")
                        else:
                            logger.error(f"Firebase Storageからのダウンロードエラー: {response.status_code} - {response.text}")
                    # ローカルファイルの場合
                    elif "/pdf/uploads/" in file_url or "/uploads/" in file_url:
                        # URLからファイル名を抽出
                        file_name = file_url.split("/")[-1]
                        file_path = Path("./uploads") / file_name
                        
                        if file_path.exists():
                            with open(file_path, "rb") as f:
                                pdf_content = f.read()
                                zip_file.writestr(pdf["file_name"], pdf_content)
                                logger.info(f"ローカルファイルからファイル取得成功: {pdf['file_name']}")
                        else:
                            # ファイルが存在しない場合はAPIエンドポイントから取得を試みる
                            local_url = f"{API_URL}/pdf/uploads/{file_name}" if API_URL else f"http://localhost:8000/pdf/uploads/{file_name}"
                            response = requests.get(local_url)
                            if response.status_code == 200:
                                pdf_content = response.content
                                zip_file.writestr(pdf["file_name"], pdf_content)
                                logger.info(f"ローカルAPIからファイル取得成功: {pdf['file_name']}")
                            else:
                                logger.error(f"ローカルファイルが見つかりません: {file_path}")
                    # その他の外部URLの場合
                    else:
                        response = requests.get(file_url)
                        if response.status_code == 200:
                            pdf_content = response.content
                            zip_file.writestr(pdf["file_name"], pdf_content)
                            logger.info(f"外部URLからファイル取得成功: {pdf['file_name']}")
                        else:
                            logger.error(f"外部URLからのダウンロードエラー: {response.status_code} - {file_url}")
                    
                except Exception as file_error:
                    logger.error(f"ファイル取得エラー: {file_url} - {str(file_error)}")
        
        # ZIPファイルをダウンロード
        zip_buffer.seek(0)
        filename = f"{group['group_name'] if group else 'documents'}.zip"
        
        return StreamingResponse(
            zip_buffer, 
            media_type="application/zip",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"ZIP生成エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ZIPファイル生成中にエラーが発生しました: {str(e)}")

# アップロードされたファイルを提供するエンドポイント
@router.get("/uploads/{file_name}")
async def serve_uploaded_file(file_name: str):
    """アップロードされたファイルを提供する"""
    try:
        upload_dir = Path("./uploads")
        file_path = upload_dir / file_name
        
        if not file_path.exists():
            logger.error(f"Requested file {file_name} not found")
            raise HTTPException(status_code=404, detail="ファイルが見つかりません")
            
        return FileResponse(file_path, media_type="application/pdf")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error serving file {file_name}: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ファイル提供中にエラーが発生しました: {str(e)}")

@router.get("/group/{group_id}/pdfs", response_model=List[PDF])
async def list_pdfs_by_group(group_id: str, current_user: User = Depends(get_current_user)):
    """グループIDに紐づくPDFファイル一覧を取得する（権限に基づいてフィルタリング）"""
    try:
        # まず、グループとPDFの関係を取得
        relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", group_id)
        
        if not relations:
            return []
            
        # 関連するPDF IDを取得
        pdf_ids = [relation["pdf_id"] for relation in relations]
        
        # PDFの詳細情報を取得
        pdfs = []
        for pdf_id in pdf_ids:
            pdf = firebase_manager.get_document("pdfs", pdf_id)
            if pdf:
                # 権限チェック: 管理者または同じ顧客のユーザーのみアクセス可能
                if current_user.role == UserRole.ADMIN or pdf.get("customer_id") == current_user.customer_id:
                    pdfs.append({"id": pdf_id, **pdf})
                
        return pdfs
    except Exception as e:
        logger.error(f"グループのPDF取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"グループのPDF取得中にエラーが発生しました: {str(e)}")

@router.get("/group/{group_id}/debug", response_model=dict)
async def debug_group(group_id: str, current_user: User = Depends(get_current_user)):
    """グループのデバッグ情報を取得する（開発用）"""
    try:
        # グループの存在確認
        group = firebase_manager.get_document("pdf_groups", group_id)
        if not group:
            return {"status": "error", "message": f"グループが見つかりません: {group_id}"}
        
        # グループ情報の取得
        if 'id' in group and 'group_id' not in group:
            group['group_id'] = group.pop('id')
            
        # タグに関連するPDFを取得
        relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", group_id)
        
        # PDFファイルの情報を収集
        pdf_files = []
        for relation in relations:
            pdf_id = relation["pdf_id"]
            pdf_info = firebase_manager.get_document("pdfs", pdf_id)
            if pdf_info:
                pdf_files.append({"id": pdf_id, **pdf_info})
        
        # デバッグ情報をレスポンスとして返す
        return {
            "status": "success",
            "group": group,
            "relations_count": len(relations),
            "relations": relations,
            "pdf_files_count": len(pdf_files),
            "pdf_files": pdf_files
        }
    except Exception as e:
        logger.error(f"グループデバッグ情報取得エラー: {str(e)}")
        return {"status": "error", "message": str(e)}

@router.post("/test/create-relation", response_model=dict)
async def create_test_relation(
    pdf_id: str, 
    group_id: str,
    current_user: User = Depends(get_admin_user)  # 管理者ユーザーのみ実行可能
):
    """テスト用：グループとPDFの関連を作成する（管理者ユーザーのみ）"""
    try:
        # PDFとグループの存在確認
        pdf = firebase_manager.get_document("pdfs", pdf_id)
        if not pdf:
            raise HTTPException(status_code=404, detail=f"指定されたPDF(ID: {pdf_id})が見つかりません")
            
        group = firebase_manager.get_document("pdf_groups", group_id)
        if not group:
            raise HTTPException(status_code=404, detail=f"指定されたグループ(ID: {group_id})が見つかりません")
        
        # PDFとグループの関連をFirestoreに保存
        relation_data = {
            "pdf_id": pdf_id,
            "tag_id": group_id
        }
        
        # 既存の関連を確認
        existing_relations = firebase_manager.query_documents(
            "pdf_group_relations", 
            "pdf_id", "==", pdf_id,
            "tag_id", "==", group_id
        )
        
        if existing_relations:
            return {
                "status": "exists",
                "message": "既に関連が存在します",
                "relation": existing_relations[0]
            }
        
        # 関連を作成
        relation_id = firebase_manager.add_document("pdf_group_relations", relation_data)
        
        return {
            "status": "success",
            "message": "PDFとグループの関連を作成しました",
            "relation_id": relation_id,
            "pdf_id": pdf_id,
            "group_id": group_id
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"テスト用関連作成エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"関連作成中にエラーが発生しました: {str(e)}") 