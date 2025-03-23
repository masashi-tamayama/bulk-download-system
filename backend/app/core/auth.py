from fastapi import Depends, HTTPException, Header, status
from typing import Optional, Dict, Any, Union
import logging
from firebase_admin import auth
from ..core.firebase import firebase_manager
from ..schemas import User, UserRole

# ロガーの設定
logger = logging.getLogger(__name__)

class AuthService:
    """認証と認可を処理するサービス"""
    
    @staticmethod
    async def get_current_user(authorization: Optional[str] = Header(None)) -> User:
        """
        認証トークンからユーザー情報を取得し、ユーザーオブジェクトを返す
        """
        if not authorization or not authorization.startswith("Bearer "):
            logger.warning("認証ヘッダーが不正です")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="認証が必要です",
                headers={"WWW-Authenticate": "Bearer"}
            )
        
        token = authorization.replace("Bearer ", "")
        
        try:
            # Firebaseでトークンを検証
            decoded_token = auth.verify_id_token(token)
            uid = decoded_token.get("uid")
            
            if not uid:
                logger.warning("トークンにUIDが含まれていません")
                raise HTTPException(
                    status_code=status.HTTP_401_UNAUTHORIZED,
                    detail="無効な認証トークンです",
                    headers={"WWW-Authenticate": "Bearer"}
                )
            
            # Firestoreからユーザー情報を取得
            user_data = firebase_manager.get_document("users", uid)
            
            # ユーザーが存在しない場合はFirebase Authの情報だけで作成
            if not user_data:
                logger.info(f"ユーザー {uid} のFirestoreデータが存在しません。Firebase Authから情報を取得します")
                try:
                    # Firebase Authからユーザー情報を取得
                    auth_user = auth.get_user(uid)
                    
                    # 認証情報からユーザーオブジェクトを作成
                    return User(
                        id=uid,
                        name=auth_user.display_name or "",
                        email=auth_user.email or "",
                        phone=auth_user.phone_number or "",
                        customer_id="",  # 初回アクセス時は空の顧客ID
                        role=UserRole.USER  # デフォルトは一般ユーザー
                    )
                except Exception as e:
                    logger.error(f"Firebase Authからのユーザー情報取得エラー: {str(e)}")
                    raise HTTPException(
                        status_code=status.HTTP_401_UNAUTHORIZED,
                        detail="ユーザー情報が見つかりません",
                        headers={"WWW-Authenticate": "Bearer"}
                    )
            
            # Firestoreのデータから必要な情報を抽出
            name = user_data.get("name", user_data.get("displayName", ""))
            email = user_data.get("email", "")
            phone = user_data.get("phone", "")
            customer_id = user_data.get("customer_id", "")
            role_str = user_data.get("role", "user")
            
            # ロール文字列をenum値に変換
            role = UserRole.ADMIN if role_str == "admin" else UserRole.USER
            
            return User(
                id=uid,
                name=name,
                email=email,
                phone=phone,
                customer_id=customer_id,
                role=role
            )
            
        except auth.InvalidIdTokenError:
            logger.warning("無効なIDトークンです")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="無効な認証トークンです",
                headers={"WWW-Authenticate": "Bearer"}
            )
        except auth.ExpiredIdTokenError:
            logger.warning("有効期限切れのIDトークンです")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="認証トークンの有効期限が切れています",
                headers={"WWW-Authenticate": "Bearer"}
            )
        except Exception as e:
            logger.error(f"認証エラー: {str(e)}")
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="認証処理中にエラーが発生しました",
                headers={"WWW-Authenticate": "Bearer"}
            )
    
    @staticmethod
    async def get_admin_user(user: User = Depends(get_current_user)) -> User:
        """
        管理者権限を持つユーザーのみ許可する
        """
        if user.role != UserRole.ADMIN:
            logger.warning(f"管理者権限が必要な操作への不正アクセス: ユーザー {user.id}")
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="この操作には管理者権限が必要です"
            )
        return user

# 依存性注入用の関数
async def get_current_user(authorization: Optional[str] = Header(None)) -> User:
    """
    現在のユーザーを取得する依存性注入
    """
    return await AuthService.get_current_user(authorization)

async def get_admin_user(user: User = Depends(get_current_user)) -> User:
    """
    管理者ユーザーを取得する依存性注入
    """
    return await AuthService.get_admin_user(user)