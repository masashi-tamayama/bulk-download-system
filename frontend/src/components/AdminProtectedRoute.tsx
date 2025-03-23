'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { userApi } from '@/lib/api';

export default function AdminProtectedRoute({ children }: { children: React.ReactNode }) {
  const { currentUser, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checkingRole, setCheckingRole] = useState(true);

  // PDF管理ページのパスを定義
  const isPdfUploadPage = pathname === '/admin/upload';

  useEffect(() => {
    if (!loading && !currentUser) {
      // ユーザーが認証されていない場合はログインページにリダイレクト
      router.push('/auth/login');
      return;
    }

    // ユーザーが認証されている場合、管理者権限を確認
    const checkAdminStatus = async () => {
      if (!currentUser) return;
      
      try {
        setCheckingRole(true);
        const userData = await userApi.get(currentUser.uid);
        
        // 管理者ロールを持つユーザーのみ管理者ページにアクセス可能
        if (userData.role === 'admin') {
          setIsAdmin(true);
        } else {
          // 管理者でない場合はホームページにリダイレクト
          console.log('一般ユーザーが管理者専用ページにアクセスしようとしました。リダイレクトします。');
          router.push('/');
          setIsAdmin(false);
        }
      } catch (error) {
        console.error('ユーザー権限の確認中にエラーが発生しました:', error);
        router.push('/');
        setIsAdmin(false);
      } finally {
        setCheckingRole(false);
      }
    };

    if (currentUser) {
      checkAdminStatus();
    }
  }, [currentUser, loading, router, pathname]);

  // 認証状態や管理者権限チェック中はローディング表示
  if (loading || checkingRole) {
    return (
      <div className="flex justify-center items-center h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  // 管理者の場合のみ子コンポーネントを表示
  return (isAdmin === true) ? <>{children}</> : null;
} 