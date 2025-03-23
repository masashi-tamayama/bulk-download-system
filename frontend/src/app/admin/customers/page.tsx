'use client';

import { useState, useEffect } from 'react';
import { userApi } from '@/lib/api';
import { Customer } from '@/types';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';

export default function CustomersPage() {
  const { currentUser } = useAuth();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  
  // 新規顧客登録用の状態
  const [newCompany, setNewCompany] = useState('');
  const [isCreatingCompany, setIsCreatingCompany] = useState(false);

  // 顧客一覧を取得
  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const customersData = await userApi.listCustomers();
      setCustomers(customersData);
    } catch (error) {
      console.error('顧客データ取得エラー:', error);
      setMessage({
        text: '顧客データの取得中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  // 初回読み込み時にデータを取得
  useEffect(() => {
    fetchCustomers();
  }, []);

  // 新規顧客登録処理
  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newCompany) {
      setMessage({
        text: '会社名を入力してください。',
        type: 'error'
      });
      return;
    }
    
    try {
      setIsCreatingCompany(true);
      // 現在のユーザーIDを作成者IDとして送信
      await userApi.createCustomer(newCompany);
      
      setMessage({
        text: `顧客 "${newCompany}" が登録されました`,
        type: 'success'
      });
      
      // フォームをリセット
      setNewCompany('');
      
      // データを再取得
      fetchCustomers();
    } catch (error) {
      console.error('顧客登録エラー:', error);
      setMessage({
        text: '顧客登録中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setIsCreatingCompany(false);
    }
  };

  return (
    <ProtectedRoute>
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">顧客管理</h1>
        
        {message.text && (
          <div 
            className={`p-4 mb-6 rounded ${
              message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
            }`}
          >
            {message.text}
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          {/* 新規顧客登録フォーム */}
          <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
            <h2 className="text-xl font-semibold mb-4">新規顧客登録</h2>
            
            <form onSubmit={handleCreateCustomer}>
              <div className="mb-4">
                <label htmlFor="company" className="block text-sm font-medium text-gray-700 mb-1">
                  会社名 <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  id="company"
                  value={newCompany}
                  onChange={(e) => setNewCompany(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
              
              <div className="mt-4">
                <p className="text-sm text-gray-600 mb-2">
                  ※ 登録した顧客情報は登録者のみがアクセスできます（管理者は全ての顧客情報にアクセス可能）
                </p>
              </div>
              
              <button
                type="submit"
                disabled={isCreatingCompany}
                className={`py-2 px-4 rounded-md text-white font-medium ${
                  isCreatingCompany
                    ? 'bg-blue-400 cursor-not-allowed'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {isCreatingCompany ? '登録中...' : '顧客を登録'}
              </button>
            </form>
          </div>
          
          {/* 現在の権限情報 */}
          <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
            <h2 className="text-xl font-semibold mb-4">アクセス権限情報</h2>
            <div className="mb-4">
              <p className="mb-2">
                <span className="font-medium">現在のユーザー:</span> {currentUser?.email}
              </p>
              <p className="mb-2">
                <span className="font-medium">ユーザーID:</span> {currentUser?.uid}
              </p>
              <p className="mb-4">
                <span className="font-medium">表示内容:</span> {currentUser?.uid ? (
                  customers.some(c => c.user_id === currentUser.uid) 
                    ? '担当している顧客のみ' 
                    : '担当顧客がありません'
                ) : ''}
              </p>
              <div className="p-3 bg-gray-100 rounded-md">
                <p className="text-sm text-gray-700">
                  ※ 一般ユーザーは担当している顧客のみが表示されます。<br />
                  ※ 管理者は全ての顧客が表示されます。
                </p>
              </div>
            </div>
          </div>
        </div>
        
        {/* 顧客一覧 */}
        <div className="bg-white rounded-lg shadow-md overflow-hidden border border-gray-200">
          <div className="p-6">
            <h2 className="text-xl font-semibold mb-4">顧客一覧</h2>
            
            {loading ? (
              <div className="text-center py-4">
                <p>データを読み込み中...</p>
              </div>
            ) : customers.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        ID
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        会社名
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        担当者ID
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {customers.map((customer) => (
                      <tr key={customer.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {customer.id}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {customer.company}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {customer.user_id === currentUser?.uid ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                              担当者（あなた）
                            </span>
                          ) : customer.user_id}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-4">
                <p>顧客データがありません。新しく顧客を登録してください。</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
} 