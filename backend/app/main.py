from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
import logging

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

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True) 