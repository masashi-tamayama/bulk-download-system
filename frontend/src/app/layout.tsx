'use client';

import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "../contexts/AuthContext";
import NavBar from "../components/NavBar";

const inter = Inter({ subsets: ["latin"] });

// サーバーコンポーネントではmetadataを定義できない
const metadata = {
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
        <AuthProvider>
          <div className="min-h-screen flex flex-col">
            <NavBar />
            
            <main className="flex-grow container mx-auto py-8 px-6">
              {children}
            </main>
            
            <footer className="bg-gray-100 border-t">
              <div className="container mx-auto py-4 px-6 text-center text-gray-600">
                &copy; {new Date().getFullYear()} 一括ダウンロードシステム
              </div>
            </footer>
          </div>
        </AuthProvider>
      </body>
    </html>
  );
}
