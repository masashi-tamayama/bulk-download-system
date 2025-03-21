from fastapi import APIRouter, HTTPException
from typing import List, Optional

from ..core.firebase import firebase_manager
from ..schemas import User, UserCreate, Customer, CustomerCreate, CustomerWithUsers, UserRole

router = APIRouter(prefix="/user", tags=["ユーザー管理"])

@router.post("/create", response_model=User)
async def create_user(user: UserCreate):
    """新しいユーザーを作成する"""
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
        raise HTTPException(status_code=500, detail=f"ユーザー作成中にエラーが発生しました: {str(e)}")

@router.get("/list", response_model=List[User])
async def list_users():
    """ユーザー一覧を取得する"""
    try:
        users = firebase_manager.get_all_documents("users")
        return users
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ユーザーリスト取得中にエラーが発生しました: {str(e)}")

@router.get("/{user_id}", response_model=User)
async def get_user(user_id: str):
    """特定のユーザー情報を取得する"""
    try:
        user = firebase_manager.get_document("users", user_id)
        if not user:
            raise HTTPException(status_code=404, detail="ユーザーが見つかりません")
        
        return {
            "id": user_id,
            **user
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ユーザー情報取得中にエラーが発生しました: {str(e)}")

@router.post("/customer/create", response_model=Customer)
async def create_customer(customer: CustomerCreate, created_by: Optional[str] = None):
    """新しい顧客を作成する"""
    try:
        # 顧客データをFirestoreに保存
        customer_data = {
            "company": customer.company,
            "created_by": created_by
        }
        
        customer_id = firebase_manager.add_document("customers", customer_data)
        
        return {
            "id": customer_id,
            **customer_data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"顧客作成中にエラーが発生しました: {str(e)}")

@router.get("/customer/list", response_model=List[Customer])
async def list_customers():
    """顧客一覧を取得する"""
    try:
        customers = firebase_manager.get_all_documents("customers")
        return customers
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"顧客リスト取得中にエラーが発生しました: {str(e)}")

@router.get("/customer/{customer_id}", response_model=Customer)
async def get_customer(customer_id: str):
    """特定の顧客情報を取得する"""
    try:
        customer = firebase_manager.get_document("customers", customer_id)
        if not customer:
            raise HTTPException(status_code=404, detail="顧客が見つかりません")
        
        return {
            "id": customer_id,
            **customer
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"顧客情報取得中にエラーが発生しました: {str(e)}")

@router.get("/company/{company}", response_model=List[User])
async def get_users_by_company(company: str):
    """会社名に紐づくユーザー一覧を取得する（非推奨）
    
    Note:
        customer_id での検索を推奨します。
        /customer/{customer_id}/users エンドポイントをご利用ください。
    """
    try:
        # 会社名から顧客IDを検索
        customers = firebase_manager.query_documents("customers", "company", "==", company)
        if not customers:
            return []
        
        # 見つかった最初の顧客IDに紐づくユーザーを取得
        customer_id = customers[0]["id"]
        users = firebase_manager.query_documents("users", "customer_id", "==", customer_id)
        return users
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"会社のユーザー取得中にエラーが発生しました: {str(e)}")

@router.get("/customer/{customer_id}/users", response_model=List[User])
async def get_users_by_customer_id(customer_id: str):
    """顧客IDに紐づくユーザー一覧を取得する"""
    try:
        users = firebase_manager.query_documents("users", "customer_id", "==", customer_id)
        return users
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"顧客のユーザー取得中にエラーが発生しました: {str(e)}")

@router.get("/customer/detail/{customer_id}", response_model=CustomerWithUsers)
async def get_customer_with_users(customer_id: str):
    """顧客とその所属ユーザー一覧を取得する"""
    try:
        customer = firebase_manager.get_document("customers", customer_id)
        if not customer:
            raise HTTPException(status_code=404, detail="顧客が見つかりません")
        
        users = firebase_manager.query_documents("users", "customer_id", "==", customer_id)
        
        return {
            "id": customer_id,
            **customer,
            "users": users
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"顧客情報取得中にエラーが発生しました: {str(e)}") 