from fastapi import APIRouter, HTTPException, Depends
from typing import List, Optional
import logging

from ..core.firebase import firebase_manager
from ..core.auth import get_current_user, get_admin_user
from ..schemas import User, UserCreate, Customer, CustomerCreate, CustomerWithUsers, UserRole

# ロガーの設定
logger = logging.getLogger(__name__)

router = APIRouter(prefix="/user", tags=["ユーザー管理"])

@router.post("/create", response_model=User)
async def create_user(user: UserCreate, current_user: User = Depends(get_admin_user)):
    """新しいユーザーを作成する（管理者のみ）"""
    try:
        # ユーザーデータをFirestoreに保存
        user_data = {
            "name": user.name,
            "customer_id": user.customer_id,
            "phone": user.phone,
            "email": user.email,
            "role": user.role.value,  # enumの値を保存
            "dl_form": None  # 初期値はNull
        }
        
        user_id = firebase_manager.add_document("users", user_data)
        
        return {
            "id": user_id,
            **user_data
        }
    except Exception as e:
        logger.error(f"ユーザー作成エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ユーザー作成中にエラーが発生しました: {str(e)}")

@router.get("/list", response_model=List[User])
async def list_users(current_user: User = Depends(get_current_user)):
    """ユーザー一覧を取得する（権限に基づいてフィルタリング）"""
    try:
        users_data = firebase_manager.get_all_documents("users")
        
        # Firebaseから取得したデータを必要な形式に変換
        formatted_users = []
        for user in users_data:
            # 必須フィールドの確認と変換
            formatted_user = {
                "id": user.get("id", ""),
                "name": user.get("name", user.get("displayName", "")),
                "customer_id": user.get("customer_id", ""),
                "phone": user.get("phone", ""),
                "email": user.get("email", ""),
                "role": user.get("role", "user"),
                "dl_form": user.get("dl_form", None)
            }
            
            formatted_users.append(formatted_user)
        
        # 権限に基づいてフィルタリング
        if current_user.role == UserRole.ADMIN:
            # 管理者は全ユーザーを閲覧可能
            return formatted_users
        else:
            # 一般ユーザーは自分と同じ顧客に所属するユーザーのみ閲覧可能
            return [
                user for user in formatted_users 
                if user["customer_id"] == current_user.customer_id
            ]
            
    except Exception as e:
        logger.error(f"ユーザーリスト取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ユーザーリスト取得中にエラーが発生しました: {str(e)}")

@router.get("/{user_id}", response_model=User)
async def get_user(user_id: str, current_user: User = Depends(get_current_user)):
    """特定のユーザー情報を取得する（権限に基づくアクセス制御）"""
    try:
        user = firebase_manager.get_document("users", user_id)
        if not user:
            raise HTTPException(status_code=404, detail="ユーザーが見つかりません")
        
        # 必須フィールドの確認と変換
        formatted_user = {
            "id": user_id,
            "name": user.get("name", user.get("displayName", "")),
            "customer_id": user.get("customer_id", ""),
            "phone": user.get("phone", ""),
            "email": user.get("email", ""),
            "role": user.get("role", "user"),
            "dl_form": user.get("dl_form", None)
        }
        
        # 権限チェック: 管理者または同じ顧客のユーザーのみアクセス可能
        if current_user.role == UserRole.ADMIN or formatted_user["customer_id"] == current_user.customer_id:
            return formatted_user
        else:
            # アクセス拒否
            logger.warning(f"不正アクセス: ユーザー {current_user.id} が {user_id} の情報にアクセスしようとしました")
            raise HTTPException(status_code=403, detail="このユーザー情報へのアクセス権限がありません")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"ユーザー情報取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ユーザー情報取得中にエラーが発生しました: {str(e)}")

@router.post("/customer/create", response_model=Customer)
async def create_customer(customer: CustomerCreate, current_user: User = Depends(get_current_user)):
    """新しい顧客を作成する（認証済みユーザー）"""
    try:
        # 顧客データをFirestoreに保存
        customer_data = {
            "company": customer.company,
            "created_by": current_user.id,  # 作成者のIDを記録
            "user_id": current_user.id      # この顧客の担当者として作成者を設定
        }
        
        customer_id = firebase_manager.add_document("customers", customer_data)
        
        return {
            "id": customer_id,
            **customer_data
        }
    except Exception as e:
        logger.error(f"顧客作成エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"顧客作成中にエラーが発生しました: {str(e)}")

@router.get("/customer/list", response_model=List[Customer])
async def list_customers(current_user: User = Depends(get_current_user)):
    """顧客一覧を取得する（権限に基づいてフィルタリング）"""
    try:
        customers = firebase_manager.get_all_documents("customers")
        
        # 権限に基づいてフィルタリング
        if current_user.role == UserRole.ADMIN:
            # 管理者は全顧客を閲覧可能
            return customers
        else:
            # 一般ユーザーは自分が担当する顧客のみ閲覧可能
            return [
                customer for customer in customers 
                if customer.get("user_id") == current_user.id
            ]
    except Exception as e:
        logger.error(f"顧客リスト取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"顧客リスト取得中にエラーが発生しました: {str(e)}")

@router.get("/customer/{customer_id}", response_model=Customer)
async def get_customer(customer_id: str, current_user: User = Depends(get_current_user)):
    """特定の顧客情報を取得する（権限に基づくアクセス制御）"""
    try:
        customer = firebase_manager.get_document("customers", customer_id)
        if not customer:
            raise HTTPException(status_code=404, detail="顧客が見つかりません")
        
        # 権限チェック: 管理者またはこの顧客の担当者のみアクセス可能
        if current_user.role == UserRole.ADMIN or customer.get("user_id") == current_user.id:
            return {
                "id": customer_id,
                **customer
            }
        else:
            # アクセス拒否
            logger.warning(f"不正アクセス: ユーザー {current_user.id} が顧客 {customer_id} の情報にアクセスしようとしました")
            raise HTTPException(status_code=403, detail="この顧客情報へのアクセス権限がありません")
        
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"顧客情報取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"顧客情報取得中にエラーが発生しました: {str(e)}")

@router.get("/customer/{customer_id}/users", response_model=List[User])
async def get_users_by_customer_id(customer_id: str, current_user: User = Depends(get_current_user)):
    """顧客IDに紐づくユーザー一覧を取得する（権限に基づくアクセス制御）"""
    try:
        # 顧客情報を取得して権限チェック
        customer = firebase_manager.get_document("customers", customer_id)
        if not customer:
            raise HTTPException(status_code=404, detail="顧客が見つかりません")
            
        # 権限チェック: 管理者またはこの顧客の担当者のみアクセス可能
        if current_user.role != UserRole.ADMIN and customer.get("user_id") != current_user.id:
            logger.warning(f"不正アクセス: ユーザー {current_user.id} が顧客 {customer_id} のユーザー一覧にアクセスしようとしました")
            raise HTTPException(status_code=403, detail="この顧客のユーザー一覧へのアクセス権限がありません")
            
        users = firebase_manager.query_documents("users", "customer_id", "==", customer_id)
        return users
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"顧客のユーザー取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"顧客のユーザー取得中にエラーが発生しました: {str(e)}")

@router.get("/customer/detail/{customer_id}", response_model=CustomerWithUsers)
async def get_customer_with_users(customer_id: str, current_user: User = Depends(get_current_user)):
    """顧客とその所属ユーザー一覧を取得する（権限に基づくアクセス制御）"""
    try:
        customer = firebase_manager.get_document("customers", customer_id)
        if not customer:
            raise HTTPException(status_code=404, detail="顧客が見つかりません")
        
        # 権限チェック: 管理者またはこの顧客の担当者のみアクセス可能
        if current_user.role != UserRole.ADMIN and customer.get("user_id") != current_user.id:
            logger.warning(f"不正アクセス: ユーザー {current_user.id} が顧客 {customer_id} の詳細情報にアクセスしようとしました")
            raise HTTPException(status_code=403, detail="この顧客の詳細情報へのアクセス権限がありません")
            
        users = firebase_manager.query_documents("users", "customer_id", "==", customer_id)
        
        return {
            "id": customer_id,
            **customer,
            "users": users
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"顧客詳細情報取得エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"顧客情報取得中にエラーが発生しました: {str(e)}")

@router.put("/{user_id}", response_model=User)
async def update_user(user_id: str, user_update: dict, current_user: User = Depends(get_current_user)):
    """ユーザー情報を更新する（自身または管理者のみ）"""
    try:
        # 既存のユーザーを取得
        existing_user = firebase_manager.get_document("users", user_id)
        if not existing_user:
            raise HTTPException(status_code=404, detail="ユーザーが見つかりません")
        
        # 権限チェック: 管理者、またはユーザー自身のみ更新可能
        if current_user.role != UserRole.ADMIN and current_user.id != user_id:
            logger.warning(f"不正アクセス: ユーザー {current_user.id} がユーザー {user_id} の情報を更新しようとしました")
            raise HTTPException(status_code=403, detail="このユーザー情報を更新する権限がありません")
        
        # 保護されたフィールドは一般ユーザーが変更できない
        protected_fields = ["role"]
        if current_user.role != UserRole.ADMIN:
            for field in protected_fields:
                if field in user_update:
                    user_update.pop(field)
        
        # ユーザーデータを更新
        firebase_manager.update_document("users", user_id, user_update)
        
        # 更新後のデータを取得
        updated_user = firebase_manager.get_document("users", user_id)
        
        return {
            "id": user_id,
            **updated_user
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"ユーザー更新エラー: {str(e)}")
        raise HTTPException(status_code=500, detail=f"ユーザー更新中にエラーが発生しました: {str(e)}")

# 非推奨APIを非表示に変更
# @router.get("/company/{company}", response_model=List[User], deprecated=True)
# async def get_users_by_company(company: str):
#     """会社名に紐づくユーザー一覧を取得する（非推奨）"""
#     # 実装は維持するが、使用は推奨しない