from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
import logging
from dotenv import load_dotenv

# .envファイルを読み込む
load_dotenv()

from .api import pdf_router, user_router
from .core.firebase import firebase_manager

app = FastAPI(title="一括ダウンロードシステム API", description="PDFファイルの一括ダウンロードシステムのAPI")

# CORS設定
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 本番環境では適切に制限すること
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ロギング設定
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

# Firebase設定
firebase_disabled = os.getenv('FIREBASE_DISABLED', '').lower() == 'true'

# ルーターの登録
app.include_router(pdf_router)
app.include_router(user_router)

@app.get("/")
async def root():
    return {"message": "一括ダウンロードシステム API"}

@app.get("/health")
async def health_check():
    if firebase_disabled:
        return {"status": "ok", "firebase": "disabled"}
    if firebase_manager.db:
        return {"status": "ok", "firebase": "connected"}
    return {"status": "ok", "firebase": "not connected"}

# Firebase Storageの設定を確認
@app.on_event("startup")
async def startup_event():
    from .core.firebase import firebase_manager
    import os
    
    # 環境変数の確認
    firebase_disabled = os.getenv('FIREBASE_DISABLED', 'false').lower() == 'true'
    firebase_storage_bucket = os.getenv('FIREBASE_STORAGE_BUCKET', 'なし')
    
    print(f"\n=== Firebase Storage 設定 ===")
    print(f"Storage 無効化設定: {firebase_disabled}")
    print(f"Storage バケット: {firebase_storage_bucket}")
    print(f"Firebase 初期化: {'成功' if firebase_manager.app else '失敗'}")
    print(f"Firestore 接続: {'OK' if firebase_manager.db else 'エラー'}")
    print(f"Storage バケット接続: {'OK' if firebase_manager.bucket else 'エラー'}")
    print(f"==============================\n")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True) 