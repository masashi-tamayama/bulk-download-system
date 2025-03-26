import os
import sys
import json
from dotenv import load_dotenv

# カレントディレクトリをPythonパスに追加
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# .envファイルを読み込む
load_dotenv()

# Firebaseの初期化
from core.firebase import firebase_manager

def main():
    """デバッグ用のメイン関数"""
    print("=== グループ一覧の取得テスト ===")
    
    # すべてのグループを取得
    try:
        groups = firebase_manager.get_all_documents("pdf_groups")
        print(f"グループ総数: {len(groups)}")
        
        for i, group in enumerate(groups):
            print(f"\nグループ {i+1}:")
            print(f"  ID: {group.get('id')}")
            print(f"  名前: {group.get('group_name')}")
            print(f"  顧客ID: {group.get('customer_id')}")
            
            # グループに関連するPDFの数を取得
            relations = firebase_manager.query_documents("pdf_group_relations", "tag_id", "==", group.get('id'))
            print(f"  関連PDFファイル数: {len(relations)}")
    except Exception as e:
        print(f"エラー: {str(e)}")
    
    # 現在のフィルタリングロジックをテスト
    print("\n=== アクセス権限テスト ===")
    
    # テスト用のユーザー情報
    test_users = [
        {"role": "admin", "customer_id": None},
        {"role": "user", "customer_id": None},
        {"role": "user", "customer_id": "2BfbeUvv02OVMWG0JkU7PWWwqq02"}  # 指定された顧客ID
    ]
    
    for user in test_users:
        user_role = user["role"]
        user_customer_id = user["customer_id"]
        
        print(f"\nユーザー（ロール: {user_role}, 顧客ID: {user_customer_id}）のアクセス可能グループ:")
        
        # フィルターロジックをテスト
        accessible_groups = []
        for group in groups:
            group_customer_id = group.get("customer_id")
            
            if user_role == "admin":
                accessible_groups.append(group)
            elif not group_customer_id or group_customer_id == user_customer_id:
                accessible_groups.append(group)
        
        print(f"アクセス可能グループ数: {len(accessible_groups)}")
        for i, group in enumerate(accessible_groups):
            print(f"  {i+1}. {group.get('group_name')} (ID: {group.get('id')}, 顧客ID: {group.get('customer_id')})")

if __name__ == "__main__":
    main() 