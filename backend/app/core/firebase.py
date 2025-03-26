import firebase_admin
from firebase_admin import credentials, firestore, storage
import os
import logging
import uuid
from typing import Dict, List, Optional, Any
from dotenv import load_dotenv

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
                
                if os.path.exists(credentials_file):
                    cred = credentials.Certificate(credentials_file)
                    bucket_name = os.getenv('FIREBASE_STORAGE_BUCKET')
                    logger.info(f"Firebase Storage bucket name: {bucket_name}")
                    self.app = firebase_admin.initialize_app(cred, {
                        'storageBucket': bucket_name
                    })
                    logger.info("Firebase initialized with credentials file")
                else:
                    self.app = firebase_admin.initialize_app()
                    logger.info("Firebase initialized with default credentials")
            except Exception as e:
                logger.error(f"Firebase initialization failed: {str(e)}")
                raise e
        
        self.db = firestore.client()
        self.bucket = None
        try:
            self.bucket = storage.bucket()
        except Exception as e:
            logger.error(f"Firebase Storage initialization failed: {str(e)}")
            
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
        """Firebase Storageにファイルをアップロードする（Firebase設定エラー時はローカルファイルシステム使用）"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning mock URL.")
            return f"https://mockurl.example.com/uploads/{uuid.uuid4()}_{file_name}"

        try:
            # ユニークなファイル名を生成
            unique_filename = f"{uuid.uuid4()}_{file_name}"
            
            # ローカルアップロードディレクトリを作成
            from pathlib import Path
            import os
            upload_dir = Path("./uploads")
            os.makedirs(upload_dir, exist_ok=True)
            
            # ローカルにファイルを保存（バックアップ目的）
            file_path = upload_dir / unique_filename
            with open(file_path, "wb") as f:
                f.write(file_data)
                logger.info(f"ローカルにバックアップ保存: {file_path}")
            
            # Firebase Storageへのアップロードを試みる
            file_url = None
            use_local_storage = False  # デフォルトではFirebase Storageを使用する
            
            # Firebaseが無効化されていない場合のみFirebase Storageを試す
            if not use_local_storage and self.bucket:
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
                    logger.info("Falling back to local file storage...")
                    # エラーが発生した場合はローカルストレージにフォールバック
                    use_local_storage = True
            
            # ローカルファイルシステムを使用
            if use_local_storage:
                # ローカルサーバーからアクセス可能なURL
                base_url = os.getenv("BASE_URL", "http://localhost:8000")
                file_url = f"{base_url}/pdf/uploads/{unique_filename}"
                
                logger.info(f"ローカルファイルストレージ使用: {file_path}")
                logger.info(f"アクセスURL: {file_url}")
                return file_url
            
        except Exception as e:
            logger.error(f"Error uploading file {file_name}: {str(e)}")
            # エラーが発生しても、最低限のURLを返してシステムが動作するようにする
            return f"http://localhost:8000/pdf/uploads/{uuid.uuid4()}_{file_name}"
            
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

# シングルトンインスタンス
firebase_manager = FirebaseManager() 