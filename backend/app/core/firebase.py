import firebase_admin
from firebase_admin import credentials, firestore, storage
import os
import logging
import uuid
from typing import Dict, List, Optional, Any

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
                if os.path.exists("firebase-adminsdk.json"):
                    cred = credentials.Certificate("firebase-adminsdk.json")
                    self.app = firebase_admin.initialize_app(cred, {
                        'storageBucket': os.getenv('FIREBASE_STORAGE_BUCKET')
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
            
    def query_documents(self, collection: str, field: str, op: str, value: Any) -> List[Dict[str, Any]]:
        """条件に合致するドキュメントを取得する"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning empty list.")
            return []

        try:
            docs = self.db.collection(collection).where(field, op, value).stream()
            return [{"id": doc.id, **doc.to_dict()} for doc in docs]
        except Exception as e:
            logger.error(f"Error querying documents from {collection} where {field} {op} {value}: {str(e)}")
            raise e
            
    def upload_file(self, file_data: bytes, file_name: str, content_type: str) -> str:
        """Firebase Storageにファイルをアップロードする"""
        if self.disabled:
            logger.warning("Firebase operations are disabled. Returning mock URL.")
            return f"https://mockurl.example.com/uploads/{uuid.uuid4()}_{file_name}"

        if not self.bucket:
            raise Exception("Firebase Storage is not initialized")
            
        try:
            unique_filename = f"{uuid.uuid4()}_{file_name}"
            blob = self.bucket.blob(f"uploads/{unique_filename}")
            blob.upload_from_string(file_data, content_type=content_type)
            blob.make_public()
            return blob.public_url
        except Exception as e:
            logger.error(f"Error uploading file {file_name} to Firebase Storage: {str(e)}")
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

# シングルトンインスタンス
firebase_manager = FirebaseManager() 