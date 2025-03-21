'use client';

import { useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter } from 'next/navigation';

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { currentUser, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !currentUser) {
      // ユーザーが認証されていない場合はログインページにリダイレクト
      router.push('/auth/login');
    }
  }, [currentUser, loading, router]);

  // 認証状態が確認中の場合はローディング表示
  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // ユーザーが認証されている場合は子コンポーネントを表示
  return currentUser ? <>{children}</> : null;
} 