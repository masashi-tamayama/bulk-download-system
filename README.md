# 一括ダウンロードシステム

## 概要
複数のウェブサイトから資料などをダウンロードする際に、一つずつダウンロードするのではなく、
まとめて管理し後から一括でダウンロードできるシステムです。

## 機能
- PDFや資料のアップロード機能（管理者用）
- タグによるPDFのグループ管理
- 公開用ダウンロードリンク生成
- ユーザー情報入力後の一括ダウンロード
- ダウンロード履歴の管理

## 技術スタック
- バックエンド: Python (FastAPI)
- フロントエンド: React (Next.js)
- データベース: Firebase (Firestore)
- ファイル保存: Firebase Storage
- 環境構築: Docker

## データベース構成

### ユーザーリスト管理
- ユーザーID
- 氏名
- 社名
- 電話番号
- メールアドレス
- DLフォーム

### 顧客管理
- ID
- 社名

### PDFアップロード管理
- 社名
- アップロード日
- ファイル
- ID

### PDFグループ管理
- グループID
- タグ名
- 公開リンク

### ユーザーダウンロードフォーム
- 社名
- 氏名
- メールアドレス
- 電話番号
- 役職
- ダウンロード履歴

## 環境構築ガイド

### 前提条件
- Docker Desktop (Windows/Mac)または Docker + Docker Compose (Linux)がインストール済みであること
- 最小システム要件：4GB以上のメモリと2コア以上のCPU
- 推奨：8GB以上のメモリと4コア以上のCPU

### 開発環境のセットアップ手順

#### 1. リポジトリのクローン
```bash
git clone https://github.com/your-username/bulk-download-system.git
cd bulk-download-system
```

#### 2. 環境変数の設定
プロジェクトのルートに `.env` ファイルを作成し、必要な環境変数を設定します。

```bash
# サンプルの環境変数ファイルをコピー
cp .env.example .env
```

`.env` ファイルの内容を編集し、必要な設定を行います：
```bash
# Firebase設定
FIREBASE_STORAGE_BUCKET=your-firebase-project-id.appspot.com
NEXT_PUBLIC_FIREBASE_API_KEY=your-api-key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your-project-id.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your-project-id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your-project-id.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
NEXT_PUBLIC_FIREBASE_APP_ID=your-app-id

# APIの設定
API_HOST=0.0.0.0
API_PORT=8000

# フロントエンドの設定
NEXT_PUBLIC_API_URL=http://localhost:8000
```

**注意**: 開発環境では以下の行を追加することで、Firebase接続なしでアプリケーションをテストできます：
```bash
FIREBASE_DISABLED=true
```

#### 3. Docker コンテナのビルドと起動

##### 3.1 Docker イメージの直接プル（認証エラー回避のため）
まず、ビルドエラーを回避するために必要なベースイメージを直接プルします：
```bash
docker pull python:3.9-slim-buster
docker pull node:18-alpine
```

##### 3.2 アプリケーションのビルドと起動
```bash
# Dockerイメージをビルド
docker-compose build

# コンテナを起動（バックグラウンドモード）
docker-compose up -d
```

#### 4. アプリケーションへのアクセス

- フロントエンド: [http://localhost:3000](http://localhost:3000)
- バックエンドAPI: [http://localhost:8000](http://localhost:8000)
- APIドキュメント: [http://localhost:8000/docs](http://localhost:8000/docs)

#### 5. 動作確認
バックエンドの健全性を確認：
```bash
curl http://localhost:8000/health
```

正常に動作していれば、以下のような応答があります：
```json
{
  "status": "ok",
  "firebase": "disabled"  // または "connected"（Firebase有効時）
}
```

### コンテナの操作

#### コンテナの停止
```bash
docker-compose down
```

#### ログの確認
```bash
# すべてのコンテナのログを表示
docker-compose logs

# フロントエンドのログのみ表示
docker-compose logs frontend

# バックエンドのログのみ表示
docker-compose logs backend

# ログをリアルタイムで追跡（-fオプション）
docker-compose logs -f
```

#### コンテナ内でのコマンド実行
```bash
# バックエンドコンテナでPythonコマンドを実行
docker-compose exec backend python -m app.main

# フロントエンドコンテナでnpmコマンドを実行
docker-compose exec frontend npm run lint
```

### トラブルシューティング

#### Docker認証エラー
`failed to solve: rpc error: code = Unknown desc = error getting credentials`というエラーが表示される場合：

```bash
# 必要なイメージを直接プル
docker pull python:3.9-slim-buster
docker pull node:18-alpine
```

#### フロントエンドのビルドエラー
`sh: next: not found`というエラーが表示される場合：

```bash
# フロントエンドコンテナを再ビルド
docker-compose build frontend
docker-compose up -d
```

#### Firebaseの初期化エラー
Firebase SDKの初期化に関するエラーが発生する場合は、`FIREBASE_DISABLED=true`を環境変数に追加してFirebaseをバイパスできます。

## ディレクトリ構成

```
bulk-download-system/
├── backend/                  # FastAPIバックエンド
│   ├── app/
│   │   ├── api/              # APIエンドポイント
│   │   ├── core/             # コアロジック
│   │   └── main.py           # アプリケーションのエントリポイント
│   ├── Dockerfile            # バックエンドのDockerfile
│   └── requirements.txt      # Pythonの依存関係
├── frontend/                 # Next.jsフロントエンド
│   ├── public/               # 静的ファイル
│   ├── src/                  # ソースコード
│   │   ├── app/              # Next.jsアプリルーター
│   │   ├── components/       # UIコンポーネント
│   │   ├── lib/              # ユーティリティ関数
│   │   └── types/            # TypeScript型定義
│   ├── .env                  # フロントエンド環境変数
│   ├── Dockerfile            # フロントエンドのDockerfile
│   ├── next.config.js        # Next.js設定
│   └── package.json          # Node.js依存関係
├── docker-compose.yml        # Docker Compose設定
├── .env                      # 環境変数
└── README.md                 # プロジェクト説明
```

## 開発環境情報

### 構築時の環境
- OS: Windows 10 22631
- Docker Desktop: 4.33.0
- Docker Engine: 26.1.1
- Docker Compose: 2.28.1
- Node.js: 18.18.0
- Python: 3.9.18

### Dockerコンテナ
- バックエンド: Python 3.9 Slim Buster
- フロントエンド: Node 18 Alpine
- ポート: 8000 (バックエンド), 3000 (フロントエンド)

## 本番環境でのデプロイ
本番環境用のデプロイ手順は別途提供します。
