'use client';

import { useState, useEffect } from 'react';
import { userApi } from '@/lib/api';
import { User, Customer } from '@/types';

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });
  
  // 新規ユーザー登録用の状態
  const [newUser, setNewUser] = useState({
    name: '',
    company: '',
    email: '',
    phone: ''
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
    
    if (!newUser.name || !newUser.company || !newUser.email || !newUser.phone) {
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
        company: '',
        email: '',
        phone: ''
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
      await userApi.createCustomer(newCompany);
      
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
              <label htmlFor="company" className="block text-sm font-medium text-gray-700 mb-1">
                会社名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="company"
                value={newUser.company}
                onChange={(e) => setNewUser({ ...newUser, company: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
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
            
            <div className="mb-6">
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
          <p className="text-gray-500">読み込み中...</p>
        ) : users.length === 0 ? (
          <p className="text-gray-500">登録ユーザーがありません。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">氏名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">会社名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">メールアドレス</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">電話番号</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{user.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.company}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.email}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{user.phone}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      
      {/* 顧客一覧 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-xl font-semibold mb-4">顧客一覧</h2>
        
        {loading ? (
          <p className="text-gray-500">読み込み中...</p>
        ) : customers.length === 0 ? (
          <p className="text-gray-500">登録顧客がありません。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">会社ID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">会社名</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{customer.id}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{customer.company}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
} 