'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { pdfApi, userApi } from '@/lib/api';
import { PDFGroup, PDF, Customer } from '@/types';
import Link from 'next/link';
import DisplayID from '@/components/DisplayID';

// PDFとグループを関連付けるコンポーネント
const PDFRelationSection = ({ groupId }: { groupId: string }) => {
  const [allPdfs, setAllPdfs] = useState<PDF[]>([]);
  const [relatedPdfIds, setRelatedPdfIds] = useState<Set<string>>(new Set());
  const [selectedPdfId, setSelectedPdfId] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingPdfs, setLoadingPdfs] = useState(true);
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    // 利用可能なPDFとグループに関連付けられたPDFを取得
    const fetchPdfs = async () => {
      try {
        setLoadingPdfs(true);
        // すべてのPDFを取得
        const pdfList = await pdfApi.list();
        setAllPdfs(pdfList);
        
        // このグループに既に関連付けられているPDFを取得
        const relatedPdfs = await pdfApi.listByGroup(groupId);
        
        // 関連付け済みのPDF IDをセットに保存
        const relatedIds = new Set(relatedPdfs.map(pdf => pdf.id));
        setRelatedPdfIds(relatedIds);
        
        console.log(`全PDFファイル: ${pdfList.length}件, 関連付け済み: ${relatedIds.size}件`);
      } catch (error) {
        console.error('PDFリスト取得エラー:', error);
      } finally {
        setLoadingPdfs(false);
      }
    };

    fetchPdfs();
  }, [groupId]);

  // 選択可能なPDF（まだ関連付けられていないPDF）
  const availablePdfs = useMemo(() => {
    return allPdfs.filter(pdf => !relatedPdfIds.has(pdf.id));
  }, [allPdfs, relatedPdfIds]);

  const handleRelation = async () => {
    if (!selectedPdfId) {
      setMessage({ text: 'PDFを選択してください', type: 'error' });
      return;
    }

    setLoading(true);
    setMessage({ text: '', type: '' });

    try {
      await pdfApi.createGroupRelation(selectedPdfId, groupId);
      setMessage({ text: 'PDFを関連付けました', type: 'success' });
      setSelectedPdfId('');
      
      // 関連付け済みのIDに追加
      setRelatedPdfIds(prev => new Set([...prev, selectedPdfId]));
      
      // 成功後、3秒待ってからページをリロード
      setTimeout(() => {
        window.location.reload();
      }, 3000);
    } catch (error) {
      console.error('関連付けエラー:', error);
      
      // エラーメッセージを判別
      let errorMessage = '不明なエラー';
      
      if (error instanceof Error) {
        errorMessage = error.message;
        
        // APIエラーレスポンスからの詳細なメッセージを取得
        if ('detailedMessage' in error) {
          errorMessage = (error as any).detailedMessage;
        }
        
        // 特定のエラーステータスコードを処理
        if ('response' in error && (error as any).response) {
          const status = (error as any).response.status;
          
          if (status === 422) {
            errorMessage = 'このPDFは既にグループに関連付けられています';
          } else if (status === 404) {
            errorMessage = 'PDFまたはグループが見つかりません';
          } else if (status === 403) {
            errorMessage = 'この操作を行う権限がありません';
          }
        }
      }
      
      setMessage({ text: `エラー: ${errorMessage}`, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mt-6 p-4 bg-gray-50 rounded-lg border">
      <h3 className="text-lg font-semibold mb-4">PDFファイルの関連付け</h3>
      
      {message.text && (
        <div className={`p-3 mb-4 rounded ${
          message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
        }`}>
          {message.text}
        </div>
      )}
      
      <div className="flex flex-col md:flex-row gap-4">
        {loadingPdfs ? (
          <p className="text-gray-500">PDFリスト読み込み中...</p>
        ) : availablePdfs.length === 0 ? (
          <p className="text-gray-500">関連付け可能なPDFファイルがありません。新しいPDFをアップロードしてください。</p>
        ) : (
          <>
            <select
              value={selectedPdfId}
              onChange={(e) => setSelectedPdfId(e.target.value)}
              className="flex-1 p-2 border rounded"
              disabled={loading}
            >
              <option value="">PDFを選択してください</option>
              {availablePdfs.map(pdf => (
                <option key={pdf.id} value={pdf.id}>
                  {decodeURIComponent(pdf.file_name)}
                </option>
              ))}
            </select>
            
            <button
              onClick={handleRelation}
              disabled={loading || !selectedPdfId}
              className={`px-4 py-2 rounded text-white ${
                loading || !selectedPdfId
                  ? 'bg-blue-300 cursor-not-allowed'
                  : 'bg-blue-500 hover:bg-blue-600'
              }`}
            >
              {loading ? '処理中...' : '関連付けする'}
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default function GroupDetailPage() {
  const params = useParams();
  const router = useRouter();
  const groupId = params.groupId as string;
  
  const [group, setGroup] = useState<PDFGroup | null>(null);
  const [pdfs, setPdfs] = useState<PDF[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState({ text: '', type: '' });
  const [copiedLink, setCopiedLink] = useState(false);

  // グループ情報とPDFファイル一覧を取得
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        
        // グループ情報を取得
        const groupData = await pdfApi.getGroup(groupId);
        console.log('取得したグループ情報:', groupData);
        setGroup(groupData);
        
        // グループに関連するPDFファイル一覧を取得
        const pdfData = await pdfApi.listByGroup(groupId);
        console.log('取得したPDFファイル:', pdfData);
        setPdfs(pdfData);
        
        // 顧客情報を取得（PDFの顧客名表示用）
        const customerData = await userApi.listCustomers();
        setCustomers(customerData);
        
      } catch (error) {
        console.error('データ取得エラー:', error);
        setError('グループ情報の取得中にエラーが発生しました。');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, [groupId]);

  // 顧客名を取得するヘルパー関数
  const getCustomerName = (customerId: string) => {
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.company : '不明';
  };

  // リンクをクリップボードにコピーする関数
  const copyToClipboard = async () => {
    if (!group?.public_link) return;
    
    try {
      // ベースURLを取得（例: http://localhost:3000）
      const baseUrl = window.location.origin;
      // 完全なダウンロードURLを作成
      const fullUrl = `${baseUrl}${group.public_link}`;
      
      await navigator.clipboard.writeText(fullUrl);
      setCopiedLink(true);
      
      setMessage({
        text: 'ダウンロードリンクがクリップボードにコピーされました',
        type: 'success'
      });
      
      setTimeout(() => {
        setMessage({ text: '', type: '' });
        setCopiedLink(false);
      }, 3000);
    } catch (error) {
      console.error('クリップボードへのコピーに失敗:', error);
      setMessage({
        text: 'リンクのコピーに失敗しました。ブラウザの設定を確認してください。',
        type: 'error'
      });
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto pt-8 px-4">
        <p className="text-center py-8">読み込み中...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-4xl mx-auto pt-8 px-4">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
        <button
          onClick={() => router.back()}
          className="text-blue-600 hover:text-blue-800"
        >
          戻る
        </button>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="max-w-4xl mx-auto pt-8 px-4">
        <div className="bg-yellow-100 border border-yellow-400 text-yellow-700 px-4 py-3 rounded mb-4">
          指定されたグループが見つかりません。
        </div>
        <Link href="/admin/groups" className="text-blue-600 hover:text-blue-800">
          グループ一覧に戻る
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto pt-8 px-4">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">グループ詳細</h1>
        <Link href="/admin/groups" className="text-blue-600 hover:text-blue-800">
          グループ一覧へ戻る
        </Link>
      </div>
      
      {message.text && (
        <div 
          className={`p-4 mb-6 rounded ${
            message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}
      
      {/* グループ情報 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 mb-8">
        <h2 className="text-xl font-semibold mb-4">グループ情報</h2>
        
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-sm text-gray-500 mb-1">グループID</p>
            <div className="font-medium flex items-center">
              <DisplayID id={group.group_id} />
            </div>
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-1">グループ名</p>
            <p className="font-medium">{group.group_name || '未設定'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-1">顧客</p>
            {group.customer_id ? (
              <p className="font-medium">{getCustomerName(group.customer_id)}</p>
            ) : (
              <p className="text-gray-400 italic">未設定（顧客情報なし）</p>
            )}
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-1">タグ</p>
            {group.tags && group.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {group.tags.map((tag, index) => (
                  <span key={index} className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full">
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-gray-400 italic">タグ設定なし</p>
            )}
          </div>
          
          {/* デバッグ情報（開発時のみ表示） */}
          {process.env.NODE_ENV === 'development' && (
            <div className="col-span-2 p-3 mt-3 bg-gray-100 rounded-md">
              <details>
                <summary className="cursor-pointer text-xs text-gray-500">デバッグ情報を表示</summary>
                <pre className="mt-2 text-xs overflow-auto">
                  {JSON.stringify(group, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </div>
        
        <div className="mt-4 pt-4 border-t border-gray-200">
          <p className="text-sm text-gray-500 mb-1">公開ダウンロードリンク</p>
          {group.public_link ? (
            <div className="flex items-center">
              <button
                onClick={copyToClipboard}
                className={`mr-2 px-3 py-1 border ${
                  copiedLink 
                    ? 'bg-green-100 text-green-700 border-green-300' 
                    : 'bg-blue-100 text-blue-700 border-blue-300'
                } rounded-md text-sm`}
              >
                {copiedLink ? 'コピー完了' : 'リンクをコピー'}
              </button>
              <span className="text-gray-600 text-sm">{window.location.origin}{group.public_link}</span>
            </div>
          ) : (
            <p className="text-gray-400 italic">リンク未設定</p>
          )}
        </div>
      </div>
      
      {/* PDFファイル関連付けセクション */}
      <PDFRelationSection groupId={groupId} />
      
      {/* 関連PDFファイル一覧 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 mt-8">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-semibold">関連PDFファイル</h2>
          <Link href="/admin/upload" className="text-blue-600 hover:text-blue-800">
            新規アップロード
          </Link>
        </div>
        
        {pdfs.length === 0 ? (
          <p className="text-gray-500 py-4">このグループに関連付けられたPDFファイルはありません。</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ファイル名</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">アップロード日</th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {pdfs.map((pdf) => (
                  <tr key={pdf.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2 whitespace-nowrap text-sm font-medium text-gray-900 truncate max-w-[250px]">
                      {decodeURIComponent(pdf.file_name)}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                      {new Date(pdf.uploaded_at).toLocaleString('ja-JP')}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                      <DisplayID id={pdf.id} />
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