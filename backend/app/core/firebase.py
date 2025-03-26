import firebase_admin
from firebase_admin import credentials, firestore, storage
import os
import logging
import uuid
from typing import Dict, List, Optional, Any
from dotenv import load_dotenv
import urllib.parse

# .envファイルを読み込む
load_dotenv()

logger = logging.getLogger(__name__)

class FirebaseManager:
    """Firebaseとの接続と操作を担当するクラス"""
    
    def __init__(self):
        # Firebase無効化フラグを確認
        self.disabled = os.getenv('FIREBASE_DISABLED', '').lower() == 'true'
        if self.disabled:
            logger.info("Firebase is disabled by configuration")
            self.app = None
            self.db = None
            self.bucket = None
            return

        # 初期化済みかどうかを確認
        if not firebase_admin._apps:
            try:
                # 環境に応じてFirebase認証情報を取得
                current_dir = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
                credentials_file = os.path.join(current_dir, "firebase-adminsdk.json")
                logger.info(f"Checking for credentials file at: {credentials_file}")
                
                # バケット名を取得
                bucket_name = os.getenv('FIREBASE_STORAGE_BUCKET')
                logger.info(f"Firebase Storage bucket name: {bucket_name}")
                
                if not bucket_name:
                    logger.error("Firebase Storage bucket name is not set in environment variables")
                    raise ValueError("FIREBASE_STORAGE_BUCKET environment variable is required")
                
                if os.path.exists(credentials_file):
                    cred = credentials.Certificate(credentials_file)
                    self.app = firebase_admin.initialize_app(cred, {
                        'storageBucket': bucket_name
                    })
                    logger.info(f"Firebase initialized with credentials file and bucket: {bucket_name}")
                else:
                    # デフォルト認証情報でも必ずバケット名を指定
                    self.app = firebase_admin.initialize_app(None, {
                        'storageBucket': bucket_name
                    })
                    logger.info(f"Firebase initialized with default credentials and bucket: {bucket_name}")
            except Exception as e:
                logger.error(f"Firebase initialization failed: {str(e)}")
                raise e
        
        # Firestoreクライアントを初期化
        try:
            self.db = firestore.client()
            logger.info("Firestore client initialized successfully")
        except Exception as e:
            logger.error(f"Firestore initialization failed: {str(e)}")
            self.db = None
        
        # Storageバケットを初期化
        try:
            self.bucket = storage.bucket()
            logger.info(f"Firebase Storage bucket initialized: {self.bucket.name}")
        except Exception as e:
            logger.error(f"Firebase Storage initialization failed: {str(e)}")
            self.bucket = None
            
    def add_document(self, collection: str, data: Dict[str, Any]) -> str:
        """Firestoreにドキュメントを追加する"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning mock document ID.")
            return str(uuid.uuid4())

        try:
            doc_ref = self.db.collection(collection).document()
            doc_ref.set(data)
            return doc_ref.id
        except Exception as e:
            logger.error(f"Error adding document to {collection}: {str(e)}")
            raise e
            
    def get_document(self, collection: str, doc_id: str) -> Optional[Dict[str, Any]]:
        """Firestoreからドキュメントを取得する"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning None.")
            return None

        try:
            doc_ref = self.db.collection(collection).document(doc_id)
            doc = doc_ref.get()
            if doc.exists:
                return doc.to_dict()
            return None
        except Exception as e:
            logger.error(f"Error getting document {doc_id} from {collection}: {str(e)}")
            raise e
            
    def update_document(self, collection: str, doc_id: str, data: Dict[str, Any]) -> bool:
        """Firestoreのドキュメントを更新する"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning success.")
            return True

        try:
            doc_ref = self.db.collection(collection).document(doc_id)
            doc_ref.update(data)
            return True
        except Exception as e:
            logger.error(f"Error updating document {doc_id} in {collection}: {str(e)}")
            raise e
            
    def delete_document(self, collection: str, doc_id: str) -> bool:
        """Firestoreのドキュメントを削除する"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning success.")
            return True

        try:
            doc_ref = self.db.collection(collection).document(doc_id)
            doc_ref.delete()
            return True
        except Exception as e:
            logger.error(f"Error deleting document {doc_id} from {collection}: {str(e)}")
            raise e
            
    def get_all_documents(self, collection: str) -> List[Dict[str, Any]]:
        """コレクション内のすべてのドキュメントを取得する"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning empty list.")
            return []

        try:
            docs = self.db.collection(collection).stream()
            return [{"id": doc.id, **doc.to_dict()} for doc in docs]
        except Exception as e:
            logger.error(f"Error getting all documents from {collection}: {str(e)}")
            raise e
            
    def query_documents(self, collection: str, field: str, op: str, value: Any, filters=None) -> List[Dict[str, Any]]:
        """条件に合致するドキュメントを取得する
        
        Args:
            collection: クエリを実行するコレクション名
            field: クエリのプライマリフィールド
            op: 比較演算子 ('==', '>=', '<=', '>', '<', 'in', 'array_contains')
            value: 比較する値
            filters: 追加のフィルター条件のリスト：[(フィールド名, 演算子, 値), ...]
        """
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning empty list.")
            return []

        try:
            logger.info(f"クエリ実行: collection={collection}, field={field}, op={op}, value={value}, filters={filters}")
            
            # 基本クエリを作成
            query = self.db.collection(collection).where(field, op, value)
            
            # 追加のフィルター条件がある場合は適用
            if filters and isinstance(filters, list):
                for filter_condition in filters:
                    if len(filter_condition) == 3:
                        f_field, f_op, f_value = filter_condition
                        query = query.where(f_field, f_op, f_value)
                    else:
                        logger.warning(f"不正なフィルター形式: {filter_condition}, 正しい形式は (フィールド, 演算子, 値) です")
            
            docs = query.stream()
            results = [{"id": doc.id, **doc.to_dict()} for doc in docs]
            logger.info(f"クエリ結果: {len(results)}件のドキュメントが見つかりました")
            return results
        except Exception as e:
            logger.error(f"Error querying documents from {collection} where {field} {op} {value}: {str(e)}")
            raise e
            
    def upload_file(self, file_data: bytes, file_name: str, content_type: str) -> str:
        """Firebase Storageにファイルをアップロードする"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning mock URL.")
            return f"https://mockurl.example.com/uploads/{uuid.uuid4()}_{file_name}"

        try:
            # ユニークなファイル名を生成
            unique_filename = f"{uuid.uuid4()}_{file_name}"
            
            # Firebase Storageへのアップロードを試みる
            if self.bucket:
                try:
                    logger.info(f"Firebase Storageにアップロード開始: {file_name}")
                    blob = self.bucket.blob(f"uploads/{unique_filename}")
                    blob.upload_from_string(file_data, content_type=content_type)
                    blob.make_public()
                    
                    public_url = blob.public_url
                    logger.info(f"Firebase Storageへのアップロード成功: {public_url}")
                    return public_url
                except Exception as storage_error:
                    logger.error(f"Firebase Storage error: {str(storage_error)}")
                    # Firebase Storageが失敗した場合はエラーを返す
                    raise storage_error
            else:
                logger.error("Firebase Storage bucket is not available")
                raise Exception("Firebase Storage is not initialized")
            
        except Exception as e:
            logger.error(f"Error uploading file {file_name}: {str(e)}")
            raise e
            
    def delete_file(self, file_url: str) -> bool:
        """Firebase Storageからファイルを削除する"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning success.")
            return True

        if not self.bucket:
            raise Exception("Firebase Storage is not initialized")
            
        try:
            # URLからblobのパスを抽出
            file_path = file_url.split("/o/")[1].split("?")[0].replace("%2F", "/")
            blob = self.bucket.blob(file_path)
            blob.delete()
            return True
        except Exception as e:
            logger.error(f"Error deleting file {file_url} from Firebase Storage: {str(e)}")
            raise e

    def download_file(self, file_url: str) -> Optional[bytes]:
        """Firebase Storageからファイルをダウンロードしてバイトデータとして返す"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning None.")
            return None

        try:
            if not self.bucket:
                logger.error("Firebase Storage bucket is not initialized")
                return None
                
            # URLからパスを取得
            if "firebasestorage.googleapis.com" in file_url:
                # Firebase Storage URLからパスを抽出する
                try:
                    # 例: https://firebasestorage.googleapis.com/v0/b/bucket-name/o/uploads%2Ffile.pdf?alt=media
                    file_path = file_url.split("/o/")[1].split("?")[0].replace("%2F", "/")
                    logger.info(f"抽出されたファイルパス: {file_path}")
                except Exception as e:
                    logger.error(f"URLからファイルパス抽出エラー: {str(e)}")
                    return None
            elif "storage.googleapis.com" in file_url:
                # 新形式のStorage URLからパスを抽出
                try:
                    # 例: https://storage.googleapis.com/bucket-name.firebasestorage.app/uploads/uuid_file.pdf
                    # バケット名の後のパスを取得
                    parts = file_url.split(".firebasestorage.app/")
                    if len(parts) > 1:
                        file_path = parts[1]  # uploads/uuid_file.pdf
                        logger.info(f"storage.googleapis.com形式から抽出されたファイルパス: {file_path}")
                    else:
                        # 別の方法で試行
                        parts = file_url.split("/uploads/")
                        if len(parts) > 1:
                            file_path = "uploads/" + parts[1]
                            logger.info(f"別の方法でのパス抽出: {file_path}")
                        else:
                            logger.error(f"URLからファイルパスを抽出できません: {file_url}")
                            return None
                except Exception as e:
                    logger.error(f"storage.googleapis.com形式のURLからファイルパス抽出エラー: {str(e)}")
                    return None
            else:
                # すでにファイルパスとして渡された場合はそのまま使用
                file_path = file_url
                
            # BlobをSDKから直接取得
            logger.info(f"Firebase Storageからファイル取得を試行: {file_path}")
            blob = self.bucket.blob(file_path)
            
            # blobが存在するか確認
            if not blob.exists():
                logger.error(f"Firebase Storageにファイルが存在しません: {file_path}")
                
                # もしuploadsディレクトリが指定されていなければ、自動的に追加して再試行
                if not file_path.startswith('uploads/'):
                    alt_path = f"uploads/{file_path}"
                    logger.info(f"代替パスで再試行: {alt_path}")
                    blob = self.bucket.blob(alt_path)
                    if not blob.exists():
                        logger.error(f"代替パスでもファイルが見つかりません: {alt_path}")
                        return None
                else:
                    return None
                
            # ファイルをダウンロード
            content = blob.download_as_bytes()
            content_length = len(content)
            logger.info(f"Firebase Storageからファイル取得成功: {file_path}, サイズ={content_length}バイト")
            return content
            
        except Exception as e:
            logger.error(f"Firebase Storageからのファイル取得エラー: {str(e)}, URL={file_url}")
            import traceback
            logger.error(traceback.format_exc())
            return None

# シングルトンインスタンス
firebase_manager = FirebaseManager() 