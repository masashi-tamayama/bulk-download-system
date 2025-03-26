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
import re
from pathlib import Path

from ..core.firebase import firebase_manager
from ..core.auth import get_current_user, get_admin_user
from ..schemas import PDF, PDFGroup, DownloadRequest, PDFGroupRelation, DownloadedFilesRelation, User, UserRole, PDFGroupCreate

# ロガーの設定
logger = logging.getLogger(__name__)

# APIのURL
API_URL = os.getenv("BASE_URL", "http://localhost:8000")

router = APIRouter(prefix="", tags=["PDF管理"])

@router.post("/pdf/upload", response_model=PDF)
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

@router.get("/pdf/list", response_model=List[PDF])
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

@router.get("/pdf/group/{group_id}", response_model=PDFGroup)
async def get_group(group_id: str, current_user: User = Depends(get_current_user)):
    """特定のPDFグループ情報を取得する（権限に基づいてチェック）"""
    try:
        # グループの存在確認
        group = firebase_manager.get_document("pdf_groups", group_id)
        if not group:
            logger.warning(f"Group {group_id} not found")
            raise HTTPException(status_code=404, detail="指定されたグループが見つかりません")
        
        # 権限チェック
        group_customer_id = group.get("customer_id")
        logger.info(f"権限チェック: ユーザーロール={current_user.role}, ユーザー顧客ID={current_user.customer_id}, グループ顧客ID={group_customer_id}")
        
        if current_user.role != UserRole.ADMIN:
            # 管理者以外の場合、グループに顧客IDが設定されていて、かつユーザーの顧客IDと一致しない場合はアクセス不可
            if group_customer_id and group_customer_id != current_user.customer_id:
                logger.warning(f"不正アクセス: ユーザー {current_user.id} がグループ {group_id} の情報を取得しようとしました")
                logger.warning(f"ユーザー顧客ID: {current_user.customer_id}, グループ顧客ID: {group_customer_id}")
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

@router.post("/pdf/group", response_model=PDFGroup)
async def create_pdf_group(group: PDFGroupCreate, current_user: User = Depends(get_current_user)):
    """PDFグループを作成する（認証済みユーザーのみ）"""
    try:
        # 公開リンクを生成
        public_link = f"/download/{str(uuid.uuid4())}"
        
        # クライアントから送信された顧客IDがある場合はそれを使用し、
        # ない場合は現在のユーザーの顧客IDを使用
        customer_id = group.customer_id if group.customer_id else current_user.customer_id
        
        # 顧客IDが空文字列の場合、ログ出力
        if not customer_id:
            logger.warning(f"グループ作成時に顧客IDが未設定です。ユーザーID: {current_user.id}")
        
        group_data = {
            "group_name": group.group_name,
            "tags": group.tags,
            "public_link": public_link,
            "customer_id": customer_id,  # 適切な顧客IDを設定
            "created_by": current_user.id  # 作成者のIDを自動設定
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

@router.post("/pdf/group/relation", response_model=PDFGroupRelation)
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
        
        # 既に同じ関連が存在するか確認
        existing_relations = firebase_manager.query_documents(
            "pdf_group_relations", 
            "pdf_id", "==", relation.pdf_id,
            filters=[("tag_id", "==", relation.tag_id)]
        )
        
        if existing_relations:
            logger.warning(f"重複関連: PDF {relation.pdf_id} とグループ {relation.tag_id} の関連は既に存在します")
            raise HTTPException(status_code=422, detail=f"このPDFとグループの関連は既に存在します")
        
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

@router.get("/pdf/groups", response_model=List[PDFGroup])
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

@router.post("/pdf/download", response_model=dict)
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
        group_customer_id = group.get("customer_id")
        logger.info(f"権限チェック: ユーザーロール={current_user.role}, ユーザー顧客ID={current_user.customer_id}, グループ顧客ID={group_customer_id}")
        
        if current_user.role != UserRole.ADMIN:
            # 管理者以外の場合、グループに顧客IDが設定されていて、かつユーザーの顧客IDと一致しない場合はアクセス不可
            if group_customer_id and group_customer_id != current_user.customer_id:
                logger.warning(f"不正アクセス: ユーザー {current_user.id} がグループ {download_request.tag_id} のPDFをダウンロードしようとしました")
                logger.warning(f"ユーザー顧客ID: {current_user.customer_id}, グループ顧客ID: {group_customer_id}")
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

@router.get("/pdf/download/{group_id}/zip")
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
        
        logger.info(f"ZIPダウンロード要求受信: group_id={group_id}, ユーザー={user.id}, ロール={user.role}")
        
        # グループの存在確認
        group = firebase_manager.get_document("pdf_groups", group_id)
        if not group:
            logger.error(f"グループが見つかりません: group_id={group_id}")
            raise HTTPException(status_code=404, detail=f"グループ(ID: {group_id})が見つかりません")
        
        logger.info(f"グループ情報: {group}")
        
        # 権限チェック: 管理者または同じ顧客のユーザーのみダウンロード可能
        # 顧客IDが未設定（Noneまたは空文字）の場合でも適切にチェック
        group_customer_id = group.get("customer_id")
        logger.info(f"権限チェック: ユーザーロール={user.role}, ユーザー顧客ID={user.customer_id}, グループ顧客ID={group_customer_id}")
        
        if user.role != UserRole.ADMIN:
            # 管理者以外の場合、グループに顧客IDが設定されていて、かつユーザーの顧客IDと一致しない場合はアクセス不可
            if group_customer_id and group_customer_id != user.customer_id:
                logger.warning(f"不正アクセス: ユーザー {user.id} がグループ {group_id} のPDFをZIPでダウンロードしようとしました")
                logger.warning(f"ユーザー顧客ID: {user.customer_id}, グループ顧客ID: {group_customer_id}")
                raise HTTPException(status_code=403, detail="このグループのPDFをダウンロードする権限がありません")
        
        # グループに紐づくPDFの関連を取得
        relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", group_id)
        
        if not relations:
            raise HTTPException(status_code=404, detail="グループにPDFファイルが見つかりませんでした")
        
        # 関連するPDF IDからPDF情報を取得（重複を排除）
        pdf_ids = list(set([relation["pdf_id"] for relation in relations]))
        logger.info(f"重複排除後のPDF ID: {pdf_ids}")
        
        pdfs = []
        for pdf_id in pdf_ids:
            pdf = firebase_manager.get_document("pdfs", pdf_id)
            if pdf:
                pdfs.append({"id": pdf_id, **pdf})
        
        pdf_count = len(pdfs)
        logger.info(f"ZIPファイル生成: {pdf_count}件のPDFを処理します")
        
        # 少ないファイル数の場合は、非同期でなく直接処理（オーバーヘッド削減）
        if pdf_count <= 3:
            # ZIPファイルを作成（圧縮レベルを0に設定して高速化）
            zip_buffer = io.BytesIO()
            with zipfile.ZipFile(zip_buffer, "w", compression=zipfile.ZIP_STORED) as zip_file:
                for pdf in pdfs:
                    file_url = pdf["file_url"]
                    file_name = pdf["file_name"]
                    
                    try:
                        logger.info(f"ファイルダウンロード開始: {file_url}")
                        
                        # まずローカルファイルを探す - どのURLタイプでも最初に試みる
                        upload_dir = Path("./uploads")
                        local_file_found = False
                        
                        # URLからファイル名を抽出
                        if "firebasestorage.googleapis.com" in file_url:
                            # Firebaseストレージの場合は特別な処理
                            filename_parts = file_url.split('/')[-1].split('?')[0].split('_', 1)
                            if len(filename_parts) > 1:
                                # UUIDとファイル名の構成になっている場合
                                extracted_filename = filename_parts[1]
                            else:
                                # 構成が異なる場合はそのまま使用
                                extracted_filename = filename_parts[0]
                            url_file_name = extracted_filename
                        else:
                            # 通常のURLの場合は最後のパスコンポーネントを使用
                            url_file_name = file_url.split('/')[-1]
                            if '?' in url_file_name:
                                url_file_name = url_file_name.split('?')[0]
                        
                        # 可能性のあるローカルファイル名のパターンをいくつか試す
                        possible_filenames = [
                            url_file_name,                     # URLから抽出したファイル名
                            f"*_{file_name}",                  # UUID_ファイル名パターン
                            f"*{file_name}",                   # ファイル名を含むパターン
                            file_name                          # 単純なファイル名
                        ]
                        
                        for pattern in possible_filenames:
                            matching_files = list(upload_dir.glob(pattern))
                            if matching_files:
                                local_file_path = matching_files[0]  # 最初に見つかったファイルを使用
                                logger.info(f"ローカルファイルが見つかりました: {local_file_path}")
                                
                                # ファイルを読み込んでZIPに追加
                                with open(local_file_path, "rb") as f:
                                    pdf_content = f.read()
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                                    local_file_found = True
                                    break
                        
                        # ローカルファイルが見つからない場合は元の処理を続行
                        if local_file_found:
                            continue
                        
                        # Firebase Storage URLの場合
                        if "firebasestorage.googleapis.com" in file_url:
                            try:
                                logger.info(f"Firebase Storage URL ({file_url}) のプロキシ経由ダウンロード試行")
                                # ローカルAPIを使ってプロキシ経由でダウンロード
                                api_url = f"{API_URL or 'http://localhost:8000'}/pdf/proxy/{pdf['id']}"
                                response = requests.get(
                                    api_url, 
                                    timeout=20,
                                    headers={
                                        'Authorization': f'Bearer {token}' if token else ''
                                    }
                                )
                                if response.status_code == 200:
                                    pdf_content = response.content
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"プロキシ経由でファイル取得成功: {file_name}")
                                else:
                                    logger.error(f"プロキシ経由でのダウンロードエラー: ステータスコード={response.status_code}")
                            except Exception as e:
                                logger.error(f"プロキシリクエストエラー: {str(e)}")
                        
                        # ローカルファイルの場合
                        elif "/pdf/uploads/" in file_url or "/uploads/" in file_url:
                            # URLからファイル名を抽出
                            url_file_name = file_url.split("/")[-1]
                            file_path = Path("./uploads") / url_file_name
                            
                            if file_path.exists():
                                with open(file_path, "rb") as f:
                                    pdf_content = f.read()
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                            else:
                                # ファイルが存在しない場合はAPIエンドポイントから取得を試みる
                                local_url = f"{API_URL}/pdf/uploads/{url_file_name}" if API_URL else f"http://localhost:8000/pdf/uploads/{url_file_name}"
                                response = requests.get(local_url, timeout=15)
                                if response.status_code == 200:
                                    pdf_content = response.content
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルAPIからファイル取得成功: {file_name}")
                                else:
                                    logger.error(f"ローカルファイルが見つかりません: {file_path}")
                        
                        # その他の外部URLの場合
                        else:
                            response = requests.get(file_url, timeout=15)
                            if response.status_code == 200:
                                pdf_content = response.content
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"外部URLからファイル取得成功: {file_name}")
                            else:
                                logger.error(f"外部URLからのダウンロードエラー: {response.status_code} - {file_url}")
                        
                    except requests.exceptions.Timeout:
                        logger.error(f"ファイル取得タイムアウト: {file_url}")
                    except Exception as e:
                        logger.error(f"ファイル取得エラー: {file_url} - {str(e)}")
        
        # 多数のファイルの場合は非同期処理を使用
        else:
            # 非同期ダウンロード用にaiohttpをインポート
            import aiohttp
            import asyncio
            
            # ZIPファイルを作成
            zip_buffer = io.BytesIO()
            
            # ファイルの非同期ダウンロード関数
            async def download_file(session, pdf):
                file_url = pdf["file_url"]
                file_name = pdf["file_name"]
                pdf_content = None
                
                try:
                    logger.info(f"ファイルダウンロード開始: {file_url}")
                    
                    # まずローカルファイルを探す - どのURLタイプでも最初に試みる
                    upload_dir = Path("./uploads")
                    local_file_found = False
                    
                    # URLからファイル名を抽出
                    if "firebasestorage.googleapis.com" in file_url:
                        # Firebaseストレージの場合は特別な処理
                        filename_parts = file_url.split('/')[-1].split('?')[0].split('_', 1)
                        if len(filename_parts) > 1:
                            # UUIDとファイル名の構成になっている場合
                            extracted_filename = filename_parts[1]
                        else:
                            # 構成が異なる場合はそのまま使用
                            extracted_filename = filename_parts[0]
                        url_file_name = extracted_filename
                    else:
                        # 通常のURLの場合は最後のパスコンポーネントを使用
                        url_file_name = file_url.split('/')[-1]
                        if '?' in url_file_name:
                            url_file_name = url_file_name.split('?')[0]
                    
                    # 可能性のあるローカルファイル名のパターンをいくつか試す
                    possible_filenames = [
                        url_file_name,                     # URLから抽出したファイル名
                        f"*_{file_name}",                  # UUID_ファイル名パターン
                        f"*{file_name}",                   # ファイル名を含むパターン
                        file_name                          # 単純なファイル名
                    ]
                    
                    for pattern in possible_filenames:
                        matching_files = list(upload_dir.glob(pattern))
                        if matching_files:
                            local_file_path = matching_files[0]  # 最初に見つかったファイルを使用
                            logger.info(f"ローカルファイルが見つかりました: {local_file_path}")
                            
                            # ファイルを読み込んでZIPに追加
                            with open(local_file_path, "rb") as f:
                                pdf_content = f.read()
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                                local_file_found = True
                                break
                    
                    # ローカルファイルが見つからない場合は元の処理を続行
                    if local_file_found:
                        return {"name": file_name, "content": pdf_content}
                    
                    # Firebase Storage URLの場合
                    if "firebasestorage.googleapis.com" in file_url:
                        # タイムアウトを10秒に設定
                        async with session.get(file_url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                            if response.status == 200:
                                pdf_content = await response.read()
                                logger.info(f"Firebase Storageからファイル取得成功: {file_name}")
                            else:
                                logger.error(f"Firebase Storageからのダウンロードエラー: {response.status}")
                    
                    # ローカルファイルの場合
                    elif "/pdf/uploads/" in file_url or "/uploads/" in file_url:
                        # URLからファイル名を抽出
                        url_file_name = file_url.split("/")[-1]
                        file_path = Path("./uploads") / url_file_name
                        
                        if file_path.exists():
                            with open(file_path, "rb") as f:
                                pdf_content = f.read()
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                        else:
                            # ファイルが存在しない場合はAPIエンドポイントから取得を試みる
                            local_url = f"{API_URL}/pdf/uploads/{url_file_name}" if API_URL else f"http://localhost:8000/pdf/uploads/{url_file_name}"
                            async with session.get(local_url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                                if response.status == 200:
                                    pdf_content = await response.read()
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルAPIからファイル取得成功: {file_name}")
                                else:
                                    logger.error(f"ローカルファイルが見つかりません: {file_path}")
                    
                    # その他の外部URLの場合
                    else:
                        async with session.get(file_url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                            if response.status == 200:
                                pdf_content = await response.read()
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"外部URLからファイル取得成功: {file_name}")
                            else:
                                logger.error(f"外部URLからのダウンロードエラー: {response.status} - {file_url}")
                    
                    return {"name": file_name, "content": pdf_content}
                
                except asyncio.TimeoutError:
                    logger.error(f"非同期ダウンロードタイムアウト: {file_url}")
                    return {"name": file_name, "content": None, "error": "タイムアウト"}
                except Exception as e:
                    logger.error(f"ファイル取得エラー: {file_url} - {str(e)}")
                    return {"name": file_name, "content": None, "error": str(e)}
            
            # 非同期ダウンロード実行
            async def download_all_files():
                # タイムアウト設定を短く（全体で30秒）
                timeout = aiohttp.ClientTimeout(total=30)
                async with aiohttp.ClientSession(timeout=timeout) as session:
                    # 最大10の並列接続に制限（サーバー負荷考慮）
                    semaphore = asyncio.Semaphore(10)
                    
                    async def download_with_semaphore(pdf):
                        async with semaphore:
                            return await download_file(session, pdf)
                    
                    # すべてのファイルを並列ダウンロード
                    tasks = [download_with_semaphore(pdf) for pdf in pdfs]
                    return await asyncio.gather(*tasks)
            
            # 非同期ダウンロードを実行
            downloaded_files = await download_all_files()
            
            # ダウンロードしたファイルをZIPに追加（圧縮レベルを0に設定して高速化）
            with zipfile.ZipFile(zip_buffer, "w", compression=zipfile.ZIP_STORED) as zip_file:
                for file_data in downloaded_files:
                    if file_data["content"]:
                        zip_file.writestr(file_data["name"], file_data["content"])
                        logger.info(f"ZIPに追加: {file_data['name']}")
                    else:
                        logger.warning(f"ZIPに追加できないファイル: {file_data['name']} - コンテンツがありません")
        
        # ZIPファイルをダウンロード
        zip_buffer.seek(0)
        
        # ファイル名を安全に処理（日本語文字などを含む場合の対応）
        group_name = group.get("group_name", "documents") if group else "documents"
        
        # 安全なファイル名を生成（ASCIIのみに制限）
        import re
        # 非ASCII文字をすべて'_'に置換
        safe_name = re.sub(r'[^\x00-\x7F]', '_', group_name)
        # 残りの特殊文字も置換
        safe_name = re.sub(r'[^\w\-\.]', '_', safe_name)
        if not safe_name or safe_name == '_':
            safe_name = f"documents_{group_id[:8]}"
        filename = f"{safe_name}.zip"
        
        logger.info(f"ZIPファイル名: {filename}")
        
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
@router.get("/pdf/uploads/{file_name}")
async def serve_uploaded_file(file_name: str):
    """アップロードされたファイルを提供する"""
    try:
        upload_dir = Path("./uploads")
        
        # アップロードディレクトリが存在しない場合は作成
        if not upload_dir.exists():
            logger.info(f"アップロードディレクトリを作成します: {upload_dir}")
            upload_dir.mkdir(parents=True, exist_ok=True)
            
        file_path = upload_dir / file_name
        
        if not file_path.exists():
            logger.error(f"リクエストされたファイル {file_name} が見つかりません: {file_path}")
            raise HTTPException(status_code=404, detail="ファイルが見つかりません")
            
        logger.info(f"ファイル {file_name} をレスポンスとして送信します")
        return FileResponse(file_path, media_type="application/pdf")
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"ファイル {file_name} 提供中のエラー: {str(e)}")
        logger.error(f"詳細情報: 例外タイプ={type(e).__name__}")
        # トレースバックを表示
        import traceback
        logger.error(f"詳細なトレースバック: {traceback.format_exc()}")
        raise HTTPException(status_code=500, detail=f"ファイル提供中にエラーが発生しました: {str(e)}")

@router.get("/pdf/group/{group_id}/pdfs", response_model=List[PDF])
async def list_pdfs_by_group(group_id: str, current_user: User = Depends(get_current_user)):
    """グループIDに紐づくPDFファイル一覧を取得する（権限に基づいてフィルタリング）"""
    try:
        # まず、グループとPDFの関係を取得
        relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", group_id)
        
        if not relations:
            return []
            
        # 関連するPDF IDを取得（重複を排除）
        pdf_ids = list(set([relation["pdf_id"] for relation in relations]))
        logger.info(f"グループ {group_id} に関連するPDF ID (重複排除後): {pdf_ids}")
        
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

@router.get("/pdf/group/{group_id}/debug", response_model=dict)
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

@router.post("/pdf/test/create-relation", response_model=dict)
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
            filters=[("tag_id", "==", group_id)]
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

# Firebase Storageからファイルをプロキシ経由でダウンロードするエンドポイント
@router.get("/pdf/proxy/{file_id}")
async def proxy_download(file_id: str, current_user: User = Depends(get_current_user)):
    """Firebase Storageのファイルをプロキシとしてダウンロードするためのエンドポイント（CORSエラー回避）"""
    try:
        logger.info(f"プロキシエンドポイントが呼び出されました: file_id={file_id}")
        
        # ファイル情報をFirestoreから取得
        pdf = firebase_manager.get_document("pdfs", file_id)
        if not pdf:
            logger.error(f"プロキシ: ファイルID {file_id} が見つかりません")
            raise HTTPException(status_code=404, detail=f"ファイル(ID: {file_id})が見つかりません")
        
        # 権限チェック: 管理者または同じ顧客のユーザーのみダウンロード可能
        pdf_customer_id = pdf.get("customer_id")
        if current_user.role != UserRole.ADMIN:
            # 管理者以外の場合、グループに顧客IDが設定されていて、かつユーザーの顧客IDと一致しない場合はアクセス不可
            if pdf_customer_id and pdf_customer_id != current_user.customer_id:
                logger.warning(f"不正アクセス: ユーザー {current_user.id} がファイル {file_id} をダウンロードしようとしました")
                logger.warning(f"ユーザー顧客ID: {current_user.customer_id}, PDF顧客ID: {pdf_customer_id}")
                raise HTTPException(status_code=403, detail="このファイルをダウンロードする権限がありません")
        
        file_url = pdf.get("file_url")
        file_name = pdf.get("file_name")
        
        if not file_url:
            logger.error(f"プロキシ: ファイルID {file_id} のURLが未設定です")
            raise HTTPException(status_code=404, detail="ファイルURLが見つかりません")
        
        logger.info(f"プロキシ: ファイル取得開始 - URL={file_url}")
        
        # 少ないファイル数の場合は、非同期でなく直接処理（オーバーヘッド削減）
        if pdf_count <= 3:
            # ZIPファイルを作成（圧縮レベルを0に設定して高速化）
            zip_buffer = io.BytesIO()
            with zipfile.ZipFile(zip_buffer, "w", compression=zipfile.ZIP_STORED) as zip_file:
                for pdf in pdfs:
                    file_url = pdf["file_url"]
                    file_name = pdf["file_name"]
                    
                    try:
                        logger.info(f"ファイルダウンロード開始: {file_url}")
                        
                        # まずローカルファイルを探す - どのURLタイプでも最初に試みる
                        upload_dir = Path("./uploads")
                        local_file_found = False
                        
                        # URLからファイル名を抽出
                        if "firebasestorage.googleapis.com" in file_url:
                            # Firebaseストレージの場合は特別な処理
                            filename_parts = file_url.split('/')[-1].split('?')[0].split('_', 1)
                            if len(filename_parts) > 1:
                                # UUIDとファイル名の構成になっている場合
                                extracted_filename = filename_parts[1]
                            else:
                                # 構成が異なる場合はそのまま使用
                                extracted_filename = filename_parts[0]
                            url_file_name = extracted_filename
                        else:
                            # 通常のURLの場合は最後のパスコンポーネントを使用
                            url_file_name = file_url.split('/')[-1]
                            if '?' in url_file_name:
                                url_file_name = url_file_name.split('?')[0]
                        
                        # 可能性のあるローカルファイル名のパターンをいくつか試す
                        possible_filenames = [
                            url_file_name,                     # URLから抽出したファイル名
                            f"*_{file_name}",                  # UUID_ファイル名パターン
                            f"*{file_name}",                   # ファイル名を含むパターン
                            file_name                          # 単純なファイル名
                        ]
                        
                        for pattern in possible_filenames:
                            matching_files = list(upload_dir.glob(pattern))
                            if matching_files:
                                local_file_path = matching_files[0]  # 最初に見つかったファイルを使用
                                logger.info(f"ローカルファイルが見つかりました: {local_file_path}")
                                
                                # ファイルを読み込んでZIPに追加
                                with open(local_file_path, "rb") as f:
                                    pdf_content = f.read()
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                                    local_file_found = True
                                    break
                        
                        # ローカルファイルが見つからない場合は元の処理を続行
                        if local_file_found:
                            continue
                        
                        # Firebase Storage URLの場合
                        if "firebasestorage.googleapis.com" in file_url:
                            try:
                                logger.info(f"Firebase Storage URL ({file_url}) のプロキシ経由ダウンロード試行")
                                # ローカルAPIを使ってプロキシ経由でダウンロード
                                api_url = f"{API_URL or 'http://localhost:8000'}/pdf/proxy/{pdf['id']}"
                                response = requests.get(
                                    api_url, 
                                    timeout=20,
                                    headers={
                                        'Authorization': f'Bearer {token}' if token else ''
                                    }
                                )
                                if response.status_code == 200:
                                    pdf_content = response.content
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"プロキシ経由でファイル取得成功: {file_name}")
                                else:
                                    logger.error(f"プロキシ経由でのダウンロードエラー: ステータスコード={response.status_code}")
                            except Exception as e:
                                logger.error(f"プロキシリクエストエラー: {str(e)}")
                        
                        # ローカルファイルの場合
                        elif "/pdf/uploads/" in file_url or "/uploads/" in file_url:
                            # URLからファイル名を抽出
                            url_file_name = file_url.split("/")[-1]
                            file_path = Path("./uploads") / url_file_name
                            
                            if file_path.exists():
                                with open(file_path, "rb") as f:
                                    pdf_content = f.read()
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                            else:
                                # ファイルが存在しない場合はAPIエンドポイントから取得を試みる
                                local_url = f"{API_URL}/pdf/uploads/{url_file_name}" if API_URL else f"http://localhost:8000/pdf/uploads/{url_file_name}"
                                response = requests.get(local_url, timeout=15)
                                if response.status_code == 200:
                                    pdf_content = response.content
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルAPIからファイル取得成功: {file_name}")
                                else:
                                    logger.error(f"ローカルファイルが見つかりません: {file_path}")
                        
                        # その他の外部URLの場合
                        else:
                            response = requests.get(file_url, timeout=15)
                            if response.status_code == 200:
                                pdf_content = response.content
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"外部URLからファイル取得成功: {file_name}")
                            else:
                                logger.error(f"外部URLからのダウンロードエラー: {response.status_code} - {file_url}")
                        
                    except requests.exceptions.Timeout:
                        logger.error(f"ファイル取得タイムアウト: {file_url}")
                    except Exception as e:
                        logger.error(f"ファイル取得エラー: {file_url} - {str(e)}")
        
        # 多数のファイルの場合は非同期処理を使用
        else:
            # 非同期ダウンロード用にaiohttpをインポート
            import aiohttp
            import asyncio
            
            # ZIPファイルを作成
            zip_buffer = io.BytesIO()
            
            # ファイルの非同期ダウンロード関数
            async def download_file(session, pdf):
                file_url = pdf["file_url"]
                file_name = pdf["file_name"]
                pdf_content = None
                
                try:
                    logger.info(f"ファイルダウンロード開始: {file_url}")
                    
                    # まずローカルファイルを探す - どのURLタイプでも最初に試みる
                    upload_dir = Path("./uploads")
                    local_file_found = False
                    
                    # URLからファイル名を抽出
                    if "firebasestorage.googleapis.com" in file_url:
                        # Firebaseストレージの場合は特別な処理
                        filename_parts = file_url.split('/')[-1].split('?')[0].split('_', 1)
                        if len(filename_parts) > 1:
                            # UUIDとファイル名の構成になっている場合
                            extracted_filename = filename_parts[1]
                        else:
                            # 構成が異なる場合はそのまま使用
                            extracted_filename = filename_parts[0]
                        url_file_name = extracted_filename
                    else:
                        # 通常のURLの場合は最後のパスコンポーネントを使用
                        url_file_name = file_url.split('/')[-1]
                        if '?' in url_file_name:
                            url_file_name = url_file_name.split('?')[0]
                    
                    # 可能性のあるローカルファイル名のパターンをいくつか試す
                    possible_filenames = [
                        url_file_name,                     # URLから抽出したファイル名
                        f"*_{file_name}",                  # UUID_ファイル名パターン
                        f"*{file_name}",                   # ファイル名を含むパターン
                        file_name                          # 単純なファイル名
                    ]
                    
                    for pattern in possible_filenames:
                        matching_files = list(upload_dir.glob(pattern))
                        if matching_files:
                            local_file_path = matching_files[0]  # 最初に見つかったファイルを使用
                            logger.info(f"ローカルファイルが見つかりました: {local_file_path}")
                            
                            # ファイルを読み込んでZIPに追加
                            with open(local_file_path, "rb") as f:
                                pdf_content = f.read()
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                                local_file_found = True
                                break
                    
                    # ローカルファイルが見つからない場合は元の処理を続行
                    if local_file_found:
                        return {"name": file_name, "content": pdf_content}
                    
                    # Firebase Storage URLの場合
                    if "firebasestorage.googleapis.com" in file_url:
                        # タイムアウトを10秒に設定
                        async with session.get(file_url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                            if response.status == 200:
                                pdf_content = await response.read()
                                logger.info(f"Firebase Storageからファイル取得成功: {file_name}")
                            else:
                                logger.error(f"Firebase Storageからのダウンロードエラー: {response.status}")
                    
                    # ローカルファイルの場合
                    elif "/pdf/uploads/" in file_url or "/uploads/" in file_url:
                        # URLからファイル名を抽出
                        url_file_name = file_url.split("/")[-1]
                        file_path = Path("./uploads") / url_file_name
                        
                        if file_path.exists():
                            with open(file_path, "rb") as f:
                                pdf_content = f.read()
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"ローカルファイルからファイル取得成功: {file_name}")
                        else:
                            # ファイルが存在しない場合はAPIエンドポイントから取得を試みる
                            local_url = f"{API_URL}/pdf/uploads/{url_file_name}" if API_URL else f"http://localhost:8000/pdf/uploads/{url_file_name}"
                            async with session.get(local_url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                                if response.status == 200:
                                    pdf_content = await response.read()
                                    zip_file.writestr(file_name, pdf_content)
                                    logger.info(f"ローカルAPIからファイル取得成功: {file_name}")
                                else:
                                    logger.error(f"ローカルファイルが見つかりません: {file_path}")
                    
                    # その他の外部URLの場合
                    else:
                        async with session.get(file_url, timeout=aiohttp.ClientTimeout(total=10)) as response:
                            if response.status == 200:
                                pdf_content = await response.read()
                                zip_file.writestr(file_name, pdf_content)
                                logger.info(f"外部URLからファイル取得成功: {file_name}")
                            else:
                                logger.error(f"外部URLからのダウンロードエラー: {response.status} - {file_url}")
                    
                    return {"name": file_name, "content": pdf_content}
                
                except asyncio.TimeoutError:
                    logger.error(f"非同期ダウンロードタイムアウト: {file_url}")
                    return {"name": file_name, "content": None, "error": "タイムアウト"}
                except Exception as e:
                    logger.error(f"ファイル取得エラー: {file_url} - {str(e)}")
                    return {"name": file_name, "content": None, "error": str(e)}
            
            # 非同期ダウンロード実行
            async def download_all_files():
                # タイムアウト設定を短く（全体で30秒）
                timeout = aiohttp.ClientTimeout(total=30)
                async with aiohttp.ClientSession(timeout=timeout) as session:
                    # 最大10の並列接続に制限（サーバー負荷考慮）
                    semaphore = asyncio.Semaphore(10)
                    
                    async def download_with_semaphore(pdf):
                        async with semaphore:
                            return await download_file(session, pdf)
                    
                    # すべてのファイルを並列ダウンロード
                    tasks = [download_with_semaphore(pdf) for pdf in pdfs]
                    return await asyncio.gather(*tasks)
            
            # 非同期ダウンロードを実行
            downloaded_files = await download_all_files()
            
            # ダウンロードしたファイルをZIPに追加（圧縮レベルを0に設定して高速化）
            with zipfile.ZipFile(zip_buffer, "w", compression=zipfile.ZIP_STORED) as zip_file:
                for file_data in downloaded_files:
                    if file_data["content"]:
                        zip_file.writestr(file_data["name"], file_data["content"])
                        logger.info(f"ZIPに追加: {file_data['name']}")
                    else:
                        logger.warning(f"ZIPに追加できないファイル: {file_data['name']} - コンテンツがありません")
        
        # ZIPファイルをダウンロード
        zip_buffer.seek(0)
        
        # ファイル名を安全に処理（日本語文字などを含む場合の対応）
        group_name = group.get("group_name", "documents") if group else "documents"
        
        # 安全なファイル名を生成（ASCIIのみに制限）
        import re
        # 非ASCII文字をすべて'_'に置換
        safe_name = re.sub(r'[^\x00-\x7F]', '_', group_name)
        # 残りの特殊文字も置換
        safe_name = re.sub(r'[^\w\-\.]', '_', safe_name)
        if not safe_name or safe_name == '_':
            safe_name = f"documents_{group_id[:8]}"
        filename = f"{safe_name}.zip"
        
        logger.info(f"ZIPファイル名: {filename}")
        
        return StreamingResponse(
            zip_buffer, 
            media_type="application/zip",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"プロキシエンドポイント実行エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"プロキシ処理中にエラーが発生しました")

@router.get("/pdf/debug-group-status/{group_id}")
async def debug_group_status(group_id: str, current_user: User = Depends(get_current_user)):
    """グループの詳細なステータスを診断し、ダウンロード問題を解決するためのエンドポイント"""
    try:
        # まずグループ情報を取得
        group = firebase_manager.get_document("pdf_groups", group_id)
        if not group:
            return {
                "status": "error",
                "message": f"グループが見つかりません: {group_id}",
                "error_code": "GROUP_NOT_FOUND"
            }
            
        # グループ情報のログ出力
        logger.info(f"グループ情報: {group}")
        
        # グループと関連付けられたPDF関係を取得
        relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", group_id)
        if not relations:
            return {
                "status": "warning",
                "message": f"グループにPDF関連が見つかりません: {group_id}",
                "error_code": "NO_PDF_RELATIONS",
                "group": group
            }
            
        # 関連するPDF IDを収集（重複排除）
        pdf_ids = list(set([relation["pdf_id"] for relation in relations]))
        
        # 各PDFの状態を確認
        pdf_status = []
        for pdf_id in pdf_ids:
            pdf = firebase_manager.get_document("pdfs", pdf_id)
            if not pdf:
                pdf_status.append({
                    "pdf_id": pdf_id,
                    "status": "error",
                    "message": "PDFドキュメントが見つかりません"
                })
                continue
                
            # ファイルURLの確認
            file_url = pdf.get("file_url")
            if not file_url:
                pdf_status.append({
                    "pdf_id": pdf_id,
                    "status": "error",
                    "message": "ファイルURLが未設定です",
                    "pdf": pdf
                })
                continue
                
            # ローカルファイルの場合
            if "/pdf/uploads/" in file_url or "/uploads/" in file_url:
                url_file_name = file_url.split("/")[-1]
                file_path = Path("./uploads") / url_file_name
                
                if file_path.exists():
                    # ファイルサイズを取得
                    file_size = file_path.stat().st_size
                    pdf_status.append({
                        "pdf_id": pdf_id,
                        "status": "ok",
                        "file_type": "local",
                        "file_path": str(file_path),
                        "file_size": file_size,
                        "file_exists": True,
                        "pdf": {
                            "id": pdf_id,
                            "file_name": pdf.get("file_name"),
                            "customer_id": pdf.get("customer_id")
                        }
                    })
                else:
                    pdf_status.append({
                        "pdf_id": pdf_id,
                        "status": "error",
                        "file_type": "local",
                        "message": "ローカルファイルが見つかりません",
                        "file_path": str(file_path),
                        "file_exists": False,
                        "pdf": {
                            "id": pdf_id,
                            "file_name": pdf.get("file_name"),
                            "file_url": file_url
                        }
                    })
            # Firebase Storage URLの場合
            elif "firebasestorage.googleapis.com" in file_url:
                pdf_status.append({
                    "pdf_id": pdf_id,
                    "status": "warning",
                    "file_type": "firebase",
                    "message": "Firebase StorageのURLを使用中（CORS問題の可能性あり）",
                    "pdf": {
                        "id": pdf_id,
                        "file_name": pdf.get("file_name"),
                        "file_url": file_url
                    }
                })
            # その他の外部URL
            else:
                pdf_status.append({
                    "pdf_id": pdf_id,
                    "status": "warning",
                    "file_type": "external",
                    "message": "外部URLを使用中（アクセス不可の可能性あり）",
                    "pdf": {
                        "id": pdf_id,
                        "file_name": pdf.get("file_name"),
                        "file_url": file_url
                    }
                })
        
        # 診断結果を返す
        return {
            "status": "success",
            "group_id": group_id,
            "group_name": group.get("group_name"),
            "customer_id": group.get("customer_id"),
            "relations_count": len(relations),
            "pdf_count": len(pdf_ids),
            "pdf_status": pdf_status,
            "has_errors": any(item["status"] == "error" for item in pdf_status),
            "has_warnings": any(item["status"] == "warning" for item in pdf_status)
        }
        
    except Exception as e:
        logger.error(f"グループ診断中のエラー: {str(e)}")
        import traceback
        trace = traceback.format_exc()
        logger.error(f"詳細なトレースバック: {trace}")
        return {
            "status": "error",
            "message": f"グループ診断中にエラーが発生しました: {str(e)}",
            "traceback": trace
        }

@router.get("/download/{download_id}")
async def public_download_page(download_id: str):
    """公開ダウンロードページのリダイレクト用エンドポイント"""
    try:
        # 公開リンクからグループIDを検索
        groups = firebase_manager.query_documents(
            collection="pdf_groups",
            field="public_link",
            op="==",
            value=f"/download/{download_id}"
        )
        
        if not groups or len(groups) == 0:
            logger.warning(f"公開リンク /download/{download_id} に対応するグループが見つかりません")
            raise HTTPException(status_code=404, detail="指定されたダウンロードリンクが見つかりません")
            
        group = groups[0]
        group_id = group["id"]
        
        # ダウンロードURLを生成
        download_url = f"/pdf/download/{group_id}/zip"
        
        return {
            "group_id": group_id,
            "group_name": group.get("group_name", "名称未設定グループ"),
            "download_url": download_url
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"公開ダウンロードページの処理エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ダウンロードページの処理中にエラーが発生しました: {str(e)}") 