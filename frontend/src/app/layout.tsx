import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Link from "next/link";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "一括ダウンロードシステム",
  description: "PDFファイルの一括ダウンロードシステム",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className={inter.className}>
        <div className="min-h-screen flex flex-col">
          <header className="bg-blue-600 text-white shadow-md">
            <div className="container mx-auto py-4 px-6">
              <div className="flex justify-between items-center">
                <Link href="/" className="text-xl font-bold">一括ダウンロードシステム</Link>
                <nav>
                  <ul className="flex space-x-6">
                    <li>
                      <Link href="/admin/upload" className="hover:underline">
                        PDF管理
                      </Link>
                    </li>
                    <li>
                      <Link href="/admin/groups" className="hover:underline">
                        グループ管理
                      </Link>
                    </li>
                    <li>
                      <Link href="/admin/users" className="hover:underline">
                        ユーザー管理
                      </Link>
                    </li>
                  </ul>
                </nav>
              </div>
            </div>
          </header>
          
          <main className="flex-grow container mx-auto py-8 px-6">
            {children}
          </main>
          
          <footer className="bg-gray-100 border-t">
            <div className="container mx-auto py-4 px-6 text-center text-gray-600">
              &copy; {new Date().getFullYear()} 一括ダウンロードシステム
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
