'use client';

import Link from 'next/link';
import { useAuth } from '../contexts/AuthContext';
import { useState } from 'react';

export default function NavBar() {
  const { currentUser, isAdmin, logout } = useAuth();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      setIsDropdownOpen(false);
    } catch (error) {
      console.error('ログアウトエラー:', error);
    }
  };

  return (
    <header className="bg-blue-600 text-white shadow-md">
      <div className="container mx-auto py-4 px-6">
        <div className="flex justify-between items-center">
          <Link href="/" className="text-xl font-bold">一括ダウンロードシステム</Link>
          <nav>
            <ul className="flex space-x-6 items-center">
              {/* 管理者のみに表示するメニュー項目 */}
              {isAdmin && (
                <>
                  <li>
                    <Link href="/admin/upload" className="hover:underline">
                      PDFアップロード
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
                </>
              )}
              
              {!currentUser ? (
                <li>
                  <Link 
                    href="/auth/login" 
                    className="bg-white text-blue-600 px-4 py-2 rounded-md hover:bg-blue-100"
                  >
                    ログイン
                  </Link>
                </li>
              ) : (
                <li className="relative">
                  <button
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="flex items-center bg-blue-700 px-4 py-2 rounded-md hover:bg-blue-800"
                  >
                    <span className="mr-1">{currentUser.email || 'ユーザー'}</span>
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>
                  
                  {isDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg z-10">
                      <div className="py-1">
                        <Link 
                          href="/profile" 
                          className="block px-4 py-2 text-gray-800 hover:bg-gray-100"
                          onClick={() => setIsDropdownOpen(false)}
                        >
                          プロフィール
                        </Link>
                        <button
                          onClick={handleLogout}
                          className="block w-full text-left px-4 py-2 text-gray-800 hover:bg-gray-100"
                        >
                          ログアウト
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              )}
            </ul>
          </nav>
        </div>
      </div>
    </header>
  );
} 