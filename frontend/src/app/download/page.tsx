'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { PDFGroup } from '@/types';
import { pdfApi } from '@/lib/api';
import ProtectedRoute from '@/components/ProtectedRoute';

export default function DownloadIndexPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [groups, setGroups] = useState<PDFGroup[]>([]);

  useEffect(() => {
    const fetchGroups = async () => {
      try {
        const groupsData = await pdfApi.listGroups();
        setGroups(groupsData);
      } catch (error) {
        console.error('Error fetching groups:', error);
        setError('グループ情報の取得に失敗しました。' + (error instanceof Error ? error.message : '不明なエラー'));
      } finally {
        setLoading(false);
      }
    };

    fetchGroups();
  }, []);

  if (loading) {
    return (
      <ProtectedRoute>
        <div className="container mx-auto p-4">
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute>
      <div className="container mx-auto p-4">
        <h1 className="text-3xl font-bold mb-8">ダウンロード可能なグループ</h1>
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-6" role="alert">
            <span className="block sm:inline">{error}</span>
          </div>
        )}
        
        {groups.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {groups.map((group) => (
              <Link key={group.group_id} href={`/download/${group.group_id}`}>
                <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 transition duration-200 hover:shadow-lg hover:border-blue-300 cursor-pointer">
                  <h2 className="text-xl font-semibold mb-2">{group.group_name}</h2>
                  
                  {/* グループ詳細情報 */}
                  <div className="mt-2 mb-4 space-y-2 text-sm">
                    <p className="text-gray-600">
                      <span className="font-medium">グループID:</span> {group.group_id}
                    </p>
                    
                    {/* タグ一覧 */}
                    <div>
                      <span className="font-medium text-gray-600">タグ:</span>{' '}
                      {group.tags && group.tags.length > 0 ? (
                        <div className="flex flex-wrap gap-1 mt-1">
                          {group.tags.map((tag, index) => (
                            <span key={index} className="px-2 py-0.5 bg-blue-100 text-blue-800 text-xs rounded-full">
                              {tag}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-gray-500 italic">設定なし</span>
                      )}
                    </div>
                  </div>
                  
                  <div className="mt-4 flex justify-end">
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                      詳細を確認
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="bg-gray-50 p-8 rounded-lg text-center">
            <p className="text-gray-600">利用可能なグループがありません。</p>
            <p className="text-gray-500 text-sm mt-2">システム管理者にお問い合わせください。</p>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
} 