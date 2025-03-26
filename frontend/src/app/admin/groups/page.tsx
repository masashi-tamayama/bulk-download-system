'use client';

import { useState, useEffect, FormEvent } from 'react';
import { pdfApi } from '@/lib/api';
import { PDFGroup } from '@/types';
import Link from 'next/link';
import DisplayID from '@/components/DisplayID';
import { userApi } from '@/lib/api';
import { Customer } from '@/types';

export default function GroupsPage() {
  const [groups, setGroups] = useState<PDFGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [newGroupName, setNewGroupName] = useState('');
  const [tags, setTags] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [isCreating, setIsCreating] = useState(false);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // グループ一覧を取得
  const fetchGroups = async () => {
    try {
      setLoading(true);
      const data = await pdfApi.listGroups();
      setGroups(data);
    } catch (error) {
      console.error('グループ取得エラー:', error);
      setMessage({
        text: 'グループ情報の取得中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setLoading(false);
    }
  };

  // 顧客一覧を取得
  const fetchCustomers = async () => {
    try {
      setLoadingCustomers(true);
      const data = await userApi.listCustomers();
      setCustomers(data);
      // デフォルトで最初の顧客を選択
      if (data.length > 0 && !customerId) {
        setCustomerId(data[0].id);
      }
    } catch (error) {
      console.error('顧客データ取得エラー:', error);
      setMessage({
        text: '顧客情報の取得中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setLoadingCustomers(false);
    }
  };

  // 初回読み込み時にグループ一覧を取得
  useEffect(() => {
    fetchGroups();
    // 顧客一覧も取得
    fetchCustomers();
  }, []);

  // グループ作成処理
  const handleCreateGroup = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!newGroupName) {
      setMessage({
        text: 'グループ名を入力してください。',
        type: 'error'
      });
      return;
    }

    if (!customerId) {
      setMessage({
        text: '顧客を選択してください。',
        type: 'error'
      });
      return;
    }
    
    try {
      setIsCreating(true);
      // タグをスペースまたはカンマで分割
      const tagList = tags
        .split(/[,\s]+/)
        .filter(tag => tag.trim() !== '')
        .map(tag => tag.trim());
      
      await pdfApi.createGroup(newGroupName, tagList, customerId);
      
      setMessage({
        text: `グループ "${newGroupName}" が作成されました`,
        type: 'success'
      });
      
      // フォームをリセット
      setNewGroupName('');
      setTags('');
      // 顧客IDはリセットしない（連続して同じ顧客のグループを作成しやすいように）
      
      // グループ一覧を更新
      fetchGroups();
    } catch (error) {
      console.error('グループ作成エラー:', error);
      setMessage({
        text: 'グループ作成中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setIsCreating(false);
    }
  };

  // クリップボードにリンクをコピーする関数
  const copyToClipboard = async (link: string) => {
    // ベースURLを取得（例: http://localhost:3000）
    const baseUrl = window.location.origin;
    // 完全なダウンロードURLを作成
    const fullUrl = `${baseUrl}${link}`;
    
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(link);
      
      // コピー成功メッセージを表示し、3秒後に消す
      setMessage({
        text: 'ダウンロードリンクがクリップボードにコピーされました',
        type: 'success'
      });
      
      setTimeout(() => {
        setMessage({ text: '', type: '' });
        setCopiedLink(null);
      }, 3000);
    } catch (error) {
      console.error('クリップボードへのコピーに失敗:', error);
      setMessage({
        text: 'リンクのコピーに失敗しました。ブラウザの設定を確認してください。',
        type: 'error'
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">グループ管理</h1>
      
      {message.text && (
        <div 
          className={`p-4 mb-6 rounded ${
            message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}
      
      {/* 新規グループ作成フォーム */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 mb-8">
        <h2 className="text-xl font-semibold mb-4">新規グループ作成</h2>
        
        <form onSubmit={handleCreateGroup}>
          <div className="mb-4">
            <label htmlFor="groupName" className="block text-sm font-medium text-gray-700 mb-1">
              グループ名 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="groupName"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          
          <div className="mb-4">
            <label htmlFor="customerId" className="block text-sm font-medium text-gray-700 mb-1">
              顧客 <span className="text-red-500">*</span>
            </label>
            {loadingCustomers ? (
              <p className="text-sm text-gray-500">顧客データを読み込み中...</p>
            ) : (
              <select
                id="customerId"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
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
            )}
          </div>
          
          <div className="mb-6">
            <label htmlFor="tags" className="block text-sm font-medium text-gray-700 mb-1">
              タグ（スペースまたはカンマ区切り）
            </label>
            <input
              type="text"
              id="tags"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="例: プレゼン資料, 製品カタログ"
            />
          </div>
          
          <button
            type="submit"
            disabled={isCreating}
            className={`py-2 px-4 rounded-md text-white font-medium ${
              isCreating
                ? 'bg-blue-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {isCreating ? '作成中...' : 'グループを作成'}
          </button>
        </form>
      </div>
      
      {/* グループ一覧 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <h2 className="text-xl font-semibold mb-4">グループ一覧</h2>
        
        {loading ? (
          <p className="text-gray-500">読み込み中...</p>
        ) : groups.length === 0 ? (
          <p className="text-gray-500">グループがありません。新しいグループを作成してください。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">グループID</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">グループ名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">タグ</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">公開リンク</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">操作</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {groups.map((group) => (
                  <tr key={group.group_id}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <DisplayID id={group.group_id} />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{group.group_name}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {group.tags && group.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {group.tags.map((tag, index) => (
                            <span key={index} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-400">なし</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {group.public_link ? (
                        <button
                          onClick={() => copyToClipboard(group.public_link || '')}
                          className={`text-blue-600 hover:text-blue-800 underline flex items-center ${
                            copiedLink === group.public_link ? 'text-green-600' : ''
                          }`}
                        >
                          {copiedLink === group.public_link ? (
                            <>
                              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              コピー完了
                            </>
                          ) : (
                            <>リンクをコピー</>
                          )}
                        </button>
                      ) : (
                        <span className="text-gray-400">なし</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      <Link 
                        href={`/admin/groups/${group.group_id}`}
                        className="text-blue-600 hover:text-blue-800 mr-4"
                      >
                        詳細
                      </Link>
                    </td>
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