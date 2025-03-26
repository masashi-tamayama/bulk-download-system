# 一括ダウンロードシステム

## 概要
複数のウェブサイトから資料などをダウンロードする際に、一つずつダウンロードするのではなく、
まとめて管理し後から一括でダウンロードできるシステムです。

## 主な機能
- PDFや資料のアップロード機能（管理者用）
- **NEW!** URLからPDFを直接インポートする機能
- タグによるPDFのグループ管理
- 公開用ダウンロードリンク生成
- ユーザー情報入力後の一括ダウンロード
- ダウンロード履歴の管理

## 技術スタック
- バックエンド: Python (FastAPI)
- フロントエンド: React (Next.js)
- データベース: Firebase (Firestore)
- ファイル保存: Firebase Storage
- 環境構築: Docker（オプション）

## システムの使い方

### 管理者操作
1. **ユーザー管理ページ**
   - 新規顧客登録に会社名入力→顧客を登録を押下

2. **グループ管理ページ**
   - 新規グループ作成→グループ名入力→顧客選択→グループを作成ボタン押下

3. **PDFアップロードページ（URLからインポート）**
   - URLからインポートを選択→顧客を選択→グループを選択→PDFのURLを入力（ファイル名は自動入力）→URLからインポートボタン押下→PDFファイル一覧に表示

4. **グループ管理ページ**
   - 下部右の詳細ボタン押下→PDFファイルの関連付けが選択可の場合は押下して関連付けを行う→下部の関連PDFファイルが表示→これがダウンロードされます。

5. **ダウンロードページ（管理者・一般ユーザー）**
   - ダウンロード可能なグループを選択して押下→グループと利用可能なファイルを確認して一括ダウンロードボタンを押下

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
- ソースURL（新機能）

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

### 方法1: ローカル開発環境のセットアップ（Docker不要）

#### 前提条件
- Node.js（v18以上）がインストールされていること
- Python（v3.9以上）がインストールされていること
- npm（Node.jsに付属）
- pip（Pythonに付属）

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

#### 3. バックエンドのセットアップ
```bash
cd backend

# Python仮想環境を作成（任意だが推奨）
python -m venv venv

# 仮想環境を有効化
# Windowsの場合:
venv\Scripts\activate
# macOS/Linuxの場合:
source venv/bin/activate

# 依存関係のインストール
pip install -r requirements.txt

# バックエンドの起動
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

#### 4. フロントエンドのセットアップ (新しいターミナルで)
```bash
cd frontend

# 依存関係のインストール
npm install

# 開発サーバーの起動
npm run dev
```

#### 5. アプリケーションへのアクセス
- フロントエンド: [http://localhost:3000](http://localhost:3000)
- バックエンドAPI: [http://localhost:8000](http://localhost:8000)
- APIドキュメント: [http://localhost:8000/docs](http://localhost:8000/docs)

### 方法2: Docker を使用した環境構築

#### 前提条件
- Docker Desktop (Windows/Mac)または Docker + Docker Compose (Linux)がインストール済みであること
- 最小システム要件：4GB以上のメモリと2コア以上のCPU
- 推奨：8GB以上のメモリと4コア以上のCPU

#### 1. リポジトリのクローンと環境変数の設定
方法1の手順1と2と同じです。

#### 2. Docker コンテナのビルドと起動

##### 2.1 Docker イメージの直接プル（認証エラー回避のため）
まず、ビルドエラーを回避するために必要なベースイメージを直接プルします：
```bash
docker pull python:3.9-slim-buster
docker pull node:18-alpine
```

##### 2.2 アプリケーションのビルドと起動
```bash
# Dockerイメージをビルド
docker-compose build

# コンテナを起動（バックグラウンドモード）
docker-compose up -d
```

#### 3. アプリケーションへのアクセス
方法1の手順5と同じです。

### トラブルシューティング

#### バックエンドの起動エラー
`ModuleNotFoundError: No module named 'xxx'`というエラーが表示される場合：
```bash
pip install -r requirements.txt
```

#### フロントエンドの起動エラー
`Module not found: Error: Can't resolve 'xxx'`というエラーが表示される場合：
```bash
npm install
```

#### Firebaseの初期化エラー
Firebase SDKの初期化に関するエラーが発生する場合は、`FIREBASE_DISABLED=true`を環境変数に追加してFirebaseをバイパスできます。

#### ポートが既に使用されているエラー
`Address already in use`エラーが表示される場合は、別のポートを指定してみてください：
```bash
# バックエンドの場合
python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8001

# フロントエンドの場合（package.jsonの設定を変更）
"dev": "next dev -p 3001"
```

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
