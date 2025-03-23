'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import ProtectedRoute from '../../components/ProtectedRoute';
import { AuthError } from 'firebase/auth';
import { userApi } from '@/lib/api';
import { Customer, User, UserRole } from '@/types';

export default function ProfilePage() {
  const { currentUser, resetPassword, getErrorMessage } = useAuth();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [userProfile, setUserProfile] = useState<User | null>(null);
  const [updateLoading, setUpdateLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(true);
  
  const [updatedProfile, setUpdatedProfile] = useState({
    name: '',
    phone: '',
    customer_id: '',
    role: 'user' as UserRole
  });

  // 顧客一覧とユーザー情報を取得
  useEffect(() => {
    const fetchData = async () => {
      if (!currentUser) return;
      
      try {
        setFetchingData(true);
        
        // 顧客一覧を取得
        const customersData = await userApi.listCustomers();
        setCustomers(customersData);
        
        // ユーザー情報を取得
        const userData = await userApi.get(currentUser.uid);
        setUserProfile(userData);
        
        // 更新フォームに初期値をセット
        setUpdatedProfile({
          name: userData.name || '',
          phone: userData.phone || '',
          customer_id: userData.customer_id || '',
          role: userData.role || 'user'
        });
      } catch (err) {
        console.error('データ取得エラー:', err);
        setError('ユーザー情報の取得に失敗しました');
      } finally {
        setFetchingData(false);
      }
    };
    
    fetchData();
  }, [currentUser]);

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
  
  // ユーザー情報更新処理
  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    
    try {
      setMessage('');
      setError('');
      setUpdateLoading(true);
      
      // ユーザー情報を更新
      const updatedUser = await userApi.updateUser(currentUser.uid, updatedProfile);
      setUserProfile(updatedUser);
      
      setMessage('プロフィール情報を更新しました');
    } catch (err) {
      console.error('プロフィール更新エラー:', err);
      setError('プロフィール情報の更新に失敗しました');
    } finally {
      setUpdateLoading(false);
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
        
        <div className="bg-white shadow-md rounded-lg overflow-hidden mb-8">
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
                  <dt className="text-sm font-medium text-gray-500">表示名</dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
                    {userProfile?.name || 'まだ設定されていません'}
                  </dd>
                </div>
                
                <div className="bg-gray-50 px-4 py-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 rounded-md mb-2">
                  <dt className="text-sm font-medium text-gray-500">所属会社</dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
                    {userProfile?.customer_id 
                      ? customers.find(c => c.id === userProfile.customer_id)?.company || userProfile.customer_id
                      : 'まだ設定されていません'}
                  </dd>
                </div>
                
                <div className="bg-white px-4 py-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 rounded-md mb-2">
                  <dt className="text-sm font-medium text-gray-500">電話番号</dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
                    {userProfile?.phone || 'まだ設定されていません'}
                  </dd>
                </div>
                
                <div className="bg-gray-50 px-4 py-4 sm:grid sm:grid-cols-3 sm:gap-4 sm:px-6 rounded-md mb-2">
                  <dt className="text-sm font-medium text-gray-500">ユーザー権限</dt>
                  <dd className="mt-1 text-sm text-gray-900 sm:col-span-2 sm:mt-0">
                    {userProfile?.role === 'admin' ? '管理者' : '一般ユーザー'}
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
        
        <div className="bg-white shadow-md rounded-lg overflow-hidden">
          <div className="p-6">
            <h2 className="text-xl font-semibold mb-6">プロフィール情報の更新</h2>
            
            {fetchingData ? (
              <div className="flex justify-center py-4">
                <p>データを読み込み中...</p>
              </div>
            ) : (
              <form onSubmit={handleUpdateProfile}>
                <div className="mb-4">
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                    氏名
                  </label>
                  <input
                    type="text"
                    id="name"
                    value={updatedProfile.name}
                    onChange={(e) => setUpdatedProfile({ ...updatedProfile, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div className="mb-4">
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                    電話番号
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    value={updatedProfile.phone}
                    onChange={(e) => setUpdatedProfile({ ...updatedProfile, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                
                <div className="mb-6">
                  <label htmlFor="customer_id" className="block text-sm font-medium text-gray-700 mb-1">
                    所属会社
                  </label>
                  <select
                    id="customer_id"
                    value={updatedProfile.customer_id}
                    onChange={(e) => setUpdatedProfile({ ...updatedProfile, customer_id: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">所属会社を選択してください</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.company} (ID: {customer.id})
                      </option>
                    ))}
                  </select>
                </div>
                
                <button
                  type="submit"
                  disabled={updateLoading}
                  className={`py-2 px-4 rounded-md text-white font-medium ${
                    updateLoading
                      ? 'bg-blue-400 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {updateLoading ? '更新中...' : 'プロフィールを更新'}
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200">
          <h3 className="text-lg font-medium mb-4">一括ダウンロード</h3>
          
          <p>下のボタンをクリックすると、このグループに含まれる全てのPDFファイルをダウンロードできます。（X個のファイル）</p>
          
          <button
            className="inline-flex items-center px-4 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
          >
            [一括ダウンロードする]
          </button>
        </div>
      </div>
    </ProtectedRoute>
  );
} 