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
            <p>
              一括ダウンロードシステムでは、PDFファイルをグループ化して管理し、
              ユーザー情報を入力するだけで簡単に一括ダウンロードができます。
            </p>
            <ol className="list-decimal pl-5 mt-3 space-y-1">
              <li>管理者がPDFファイルをアップロード</li>
              <li>ファイルをグループ化して整理</li>
              <li>公開用リンクをユーザーに共有</li>
              <li>ユーザーは情報を入力して一括ダウンロード</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
