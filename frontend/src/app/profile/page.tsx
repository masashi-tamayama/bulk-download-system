'use client';

import { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import ProtectedRoute from '../../components/ProtectedRoute';
import { AuthError } from 'firebase/auth';

export default function ProfilePage() {
  const { currentUser, resetPassword, getErrorMessage } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResetPassword = async () => {
    if (!currentUser?.email) return;
    
    try {
      setMessage('');
      setError('');
      setLoading(true);
      await resetPassword(currentUser.email);
      setMessage('パスワード再設定用のメールを送信しました。メールをご確認ください。');
    } catch (error) {
      console.error('パスワードリセットエラー:', error);
      setError(
        (error as AuthError).code 
          ? getErrorMessage(error as AuthError)
          : 'パスワードリセット中にエラーが発生しました。しばらく経ってからもう一度お試しください'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="max-w-3xl mx-auto">
        <h1 className="text-3xl font-bold mb-8">プロフィール</h1>
        
        {message && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4" role="alert">
            <span className="block sm:inline">{message}</span>
          </div>
        )}
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}
        
        <div className="bg-white shadow-md rounded-lg overflow-hidden">
          <div className="p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold">アカウント情報</h2>
            </div>
            
            <div className="border-t border-gray-200 pt-4">
              <dl>
                <div className="bg-gray-50 px-4 py-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 rounded-md mb-2">
                  <dt className="text-sm font-medium text-gray-500">メールアドレス</dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
                    {currentUser?.email || 'メールアドレスが設定されていません'}
                  </dd>
                </div>
                
                <div className="bg-white px-4 py-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 rounded-md mb-2">
                  <dt className="text-sm font-medium text-gray-500">アカウント作成日</dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
                    {currentUser?.metadata.creationTime
                      ? new Date(currentUser.metadata.creationTime).toLocaleString('ja-JP')
                      : '不明'}
                  </dd>
                </div>
                
                <div className="bg-gray-50 px-4 py-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 rounded-md mb-2">
                  <dt className="text-sm font-medium text-gray-500">最終ログイン</dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
                    {currentUser?.metadata.lastSignInTime
                      ? new Date(currentUser.metadata.lastSignInTime).toLocaleString('ja-JP')
                      : '不明'}
                  </dd>
                </div>
              </dl>
            </div>
            
            <div className="mt-6 pt-6 border-t border-gray-200">
              <h3 className="text-lg font-medium mb-4">アカウント設定</h3>
              
              <button
                onClick={handleResetPassword}
                disabled={loading}
                className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
              >
                {loading ? 'メール送信中...' : 'パスワード変更'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
} 