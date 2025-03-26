import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col items-center">
      <h1 className="text-4xl font-bold mb-8">一括ダウンロードシステム</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-4xl">
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-2xl font-semibold mb-4">管理者メニュー</h2>
          <ul className="space-y-3">
            <li>
              <Link 
                href="/admin/upload" 
                className="block bg-blue-500 hover:bg-blue-600 text-white py-3 px-4 rounded text-center"
              >
                PDFアップロード
              </Link>
            </li>
            <li>
              <Link 
                href="/admin/groups" 
                className="block bg-blue-500 hover:bg-blue-600 text-white py-3 px-4 rounded text-center"
              >
                グループ管理
              </Link>
            </li>
            <li>
              <Link 
                href="/admin/users" 
                className="block bg-blue-500 hover:bg-blue-600 text-white py-3 px-4 rounded text-center"
              >
                ユーザー管理
              </Link>
            </li>
          </ul>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-2xl font-semibold mb-4">一般ユーザー</h2>
          <ul className="space-y-3">
            <li>
              <Link 
                href="/download" 
                className="block bg-green-500 hover:bg-green-600 text-white py-3 px-4 rounded text-center"
              >
                ダウンロードページ
              </Link>
            </li>
          </ul>
        </div>
        
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 md:col-span-2">
          <h2 className="text-2xl font-semibold mb-4">利用案内</h2>
          <div className="prose">
            <h3 className="font-semibold text-lg mt-3 mb-2">（管理者操作）</h3>
            <ol className="list-decimal pl-5 mt-3 space-y-3">
              <li>
                <strong>ユーザー管理ページ</strong>
                <p className="mt-1">新規顧客登録に会社名入力→顧客を登録を押下</p>
              </li>
              <li>
                <strong>グループ管理ページ</strong>
                <p className="mt-1">新規グループ作成→グループ名入力→顧客選択→グループを作成ボタン押下</p>
              </li>
              <li>
                <strong>PDFアップロードページ（URLからインポート）</strong>
                <p className="mt-1">URLからインポートを選択→顧客を選択→グループを選択→PDFのURLを入力（ファイル名は自動入力）→URLからインポートボタン押下→PDFファイル一覧に表示</p>
              </li>
              <li>
                <strong>グループ管理ページ</strong>
                <p className="mt-1">下部右の詳細ボタン押下→PDFファイルの関連付けが選択可の場合は押下して関連付けを行う→下部の関連PDFファイルが表示→これがダウンロードされます。</p>
              </li>
              <li>
                <strong>ダウンロードページ（管理者・一般ユーザー）</strong>
                <p className="mt-1">ダウンロード可能なグループを選択して押下→グループと利用可能なファイルを確認して一括ダウンロードボタンを押下</p>
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
