'use client';

import { useState, useEffect } from 'react';
import { userApi } from '@/lib/api';
import { User, Customer, UserRole } from '@/types';
import { useAuth } from '@/contexts/AuthContext';

export default function UsersPage() {
  const { currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  
  // 新規ユーザー登録用の状態
  const [newUser, setNewUser] = useState({
    name: '',
    customer_id: '',
    email: '',
    phone: '',
    role: 'user' as UserRole
  });

  // 新規顧客登録用の状態
  const [newCompany, setNewCompany] = useState('');
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [isCreatingCompany, setIsCreatingCompany] = useState(false);

  // ユーザー一覧とカスタマー一覧を取得
  const fetchData = async () => {
    try {
      setLoading(true);
      const [usersData, customersData] = await Promise.all([
        userApi.list(),
        userApi.listCustomers()
      ]);
      setUsers(usersData);
      setCustomers(customersData);
    } catch (error) {
      console.error('データ取得エラー:', error);
      setMessage({
        text: 'データの取得中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  // 初回読み込み時にデータを取得
  useEffect(() => {
    fetchData();
  }, []);

  // 新規ユーザー登録処理
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!newUser.name || !newUser.customer_id || !newUser.email || !newUser.phone) {
      setMessage({
        text: '必須項目をすべて入力してください。',
        type: 'error'
      });
      return;
    }
    
    try {
      setIsCreatingUser(true);
      await userApi.create(newUser);
      
      setMessage({
        text: `ユーザー "${newUser.name}" が登録されました`,
        type: 'success'
      });
      
      // フォームをリセット
      setNewUser({
        name: '',
        customer_id: '',
        email: '',
        phone: '',
        role: 'user'
      });
      
      // データを再取得
      fetchData();
    } catch (error) {
      console.error('ユーザー登録エラー:', error);
      setMessage({
        text: 'ユーザー登録中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setIsCreatingUser(false);
    }
  };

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
      const userId = currentUser?.uid;
      await userApi.createCustomer(newCompany, userId);
      
      setMessage({
        text: `顧客 "${newCompany}" が登録されました`,
        type: 'success'
      });
      
      // フォームをリセット
      setNewCompany('');
      
      // データを再取得
      fetchData();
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
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">ユーザー管理</h1>
      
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
        {/* 新規ユーザー登録フォーム */}
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-xl font-semibold mb-4">新規ユーザー登録</h2>
          
          <form onSubmit={handleCreateUser}>
            <div className="mb-4">
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                氏名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="name"
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            
            <div className="mb-4">
              <label htmlFor="customer_id" className="block text-sm font-medium text-gray-700 mb-1">
                顧客ID <span className="text-red-500">*</span>
              </label>
              <select
                id="customer_id"
                value={newUser.customer_id}
                onChange={(e) => setNewUser({ ...newUser, customer_id: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              >
                <option value="">顧客を選択してください</option>
                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.company} (ID: {customer.id})
                  </option>
                ))}
              </select>
            </div>
            
            <div className="mb-4">
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                メールアドレス <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                id="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            
            <div className="mb-4">
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                電話番号 <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                id="phone"
                value={newUser.phone}
                onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            
            <div className="mb-6">
              <label htmlFor="role" className="block text-sm font-medium text-gray-700 mb-1">
                ユーザー権限
              </label>
              <select
                id="role"
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="user">一般ユーザー</option>
                <option value="admin">管理者</option>
              </select>
            </div>
            
            <button
              type="submit"
              disabled={isCreatingUser}
              className={`py-2 px-4 rounded-md text-white font-medium ${
                isCreatingUser
                  ? 'bg-blue-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {isCreatingUser ? '登録中...' : 'ユーザーを登録'}
            </button>
          </form>
        </div>
        
        {/* 新規顧客登録フォーム */}
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-xl font-semibold mb-4">新規顧客登録</h2>
          
          <form onSubmit={handleCreateCustomer}>
            <div className="mb-6">
              <label htmlFor="company-name" className="block text-sm font-medium text-gray-700 mb-1">
                会社名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="company-name"
                value={newCompany}
                onChange={(e) => setNewCompany(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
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
      </div>
      
      {/* ユーザー一覧 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 mb-8">
        <h2 className="text-xl font-semibold mb-4">ユーザー一覧</h2>
        
        {loading ? (
          <p className="text-center py-4">読み込み中...</p>
        ) : users.length === 0 ? (
          <p className="text-center py-4">ユーザーがまだ登録されていません。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">氏名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">会社名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">メールアドレス</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">電話番号</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">権限</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {users.map((user) => {
                  // 関連する顧客を見つける
                  const customer = customers.find(c => c.id === user.customer_id);
                  
                  return (
                    <tr key={user.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.id}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{user.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{customer?.company || 'Unknown'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.email}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.phone}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex items-center">
                          <span className={`mr-2 ${user.role === 'admin' ? 'text-green-600 font-medium' : 'text-gray-500'}`}>
                            {user.role === 'admin' ? '管理者' : '一般ユーザー'}
                          </span>
                          {/* 権限変更ボタン */}
                          <button
                            onClick={async () => {
                              if (window.confirm(`ユーザー "${user.name}" の権限を${user.role === 'admin' ? '一般ユーザー' : '管理者'}に変更しますか？`)) {
                                try {
                                  await userApi.updateUser(user.id, {
                                    role: user.role === 'admin' ? 'user' : 'admin'
                                  });
                                  setMessage({
                                    text: `ユーザー "${user.name}" の権限を${user.role === 'admin' ? '一般ユーザー' : '管理者'}に変更しました`,
                                    type: 'success'
                                  });
                                  fetchData(); // データを再取得
                                } catch (error) {
                                  console.error('権限変更エラー:', error);
                                  setMessage({
                                    text: '権限変更中にエラーが発生しました。',
                                    type: 'error'
                                  });
                                }
                              }
                            }}
                            className="text-xs bg-blue-100 hover:bg-blue-200 text-blue-700 py-1 px-2 rounded"
                          >
                            {user.role === 'admin' ? '一般ユーザーに変更' : '管理者に変更'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      
      {/* 顧客一覧 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-xl font-semibold mb-4">顧客一覧</h2>
        
        {loading ? (
          <p className="text-center py-4">読み込み中...</p>
        ) : customers.length === 0 ? (
          <p className="text-center py-4">顧客がまだ登録されていません。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">会社名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">登録者</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {customers.map((customer) => {
                  // 関連するユーザーを見つける (作成者)
                  const creator = users.find(u => u.id === customer.created_by);
                  
                  return (
                    <tr key={customer.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{customer.id}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{customer.company}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{creator?.name || '不明'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
} 