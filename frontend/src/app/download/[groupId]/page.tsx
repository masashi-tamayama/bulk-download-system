'use client';

import { useEffect, useState } from 'react';
import { pdfApi, userApi } from '@/lib/api';
import { PDF, PDFGroup, DownloadRequest, Customer } from '@/types';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

// グループIDのパラメータ型を定義
type DownloadPageParams = {
  groupId: string;
};

export default function DownloadPage() {
  const { currentUser } = useAuth();
  const params = useParams<DownloadPageParams>();
  const groupId = params.groupId;
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [group, setGroup] = useState<PDFGroup | null>(null);
  const [pdfs, setPdfs] = useState<PDF[]>([]);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [downloadStatus, setDownloadStatus] = useState<{ [key: string]: 'pending' | 'downloading' | 'completed' | 'error' }>({});
  
  // ユーザー情報の状態
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    const fetchGroup = async () => {
      try {
        // グループ情報を取得
        const fetchedGroup = await pdfApi.getGroup(groupId);
        setGroup(fetchedGroup);
        
        // グループに紐づくPDFファイル一覧を取得
        const pdfsData = await pdfApi.listByGroup(groupId);
        setPdfs(pdfsData);

        // 顧客情報を取得（顧客IDがある場合）
        if (fetchedGroup.customer_id) {
          try {
            const customers = await userApi.listCustomers();
            const customerInfo = customers.find(c => c.id === fetchedGroup.customer_id);
            if (customerInfo) {
              setCustomer(customerInfo);
              console.log('顧客情報を取得しました:', customerInfo);
            }
          } catch (customerError) {
            console.error('顧客情報の取得に失敗:', customerError);
          }
        }
      } catch (error) {
        console.error('Error fetching group:', error);
        setError('グループ情報の取得に失敗しました。' + (error instanceof Error ? error.message : '不明なエラー'));
      } finally {
        setLoading(false);
      }
    };

    fetchGroup();
  }, [groupId]);

  // フォーム送信を処理
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ text: '', type: '' });

    try {
      // ダウンロード開始メッセージを表示
      setMessage({
        text: 'ダウンロードリクエストを処理中... 大きなファイルの場合は時間がかかることがあります。',
        type: 'info'
      });
      
      // 現在のユーザーIDを使用
      const downloadUserId = currentUser?.uid || 'anonymous';
      
      const downloadRequest: DownloadRequest = {
        user_id: downloadUserId,
        tag_id: groupId
      };

      const response = await pdfApi.downloadPdfs(downloadRequest);
      
      // PDFをダウンロード中であることを示すメッセージを表示
      setMessage({
        text: `ダウンロードを開始しました。${response.pdf_count}個のファイルがあります。ブラウザのダウンロード状況を確認してください。`,
        type: 'success'
      });
      
    } catch (error) {
      console.error('ダウンロードリクエストエラー詳細:', error);
      
      let errorMessage = '不明なエラー';
      if (error instanceof Error) {
        errorMessage = error.message;
      }
      
      setMessage({
        text: `ダウンロードリクエストに失敗しました。${errorMessage}`,
        type: 'error'
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ZIPファイルをダウンロードする
  const handleZipDownload = async () => {
    if (group) {
      try {
        // ダウンロード開始メッセージを表示
        setMessage({
          text: 'ZIPファイルのダウンロード準備中... ファイルサイズによっては数分かかる場合があります。',
          type: 'info'
        });
        
        // ダウンロードURLを取得
        const downloadUrl = await pdfApi.downloadZip(groupId);
        
        // 成功メッセージを表示
        setMessage({
          text: 'ZIPファイルのダウンロードを開始しました。ブラウザのダウンロード状況を確認してください。',
          type: 'success'
        });
        
        // 10秒後にメッセージをクリア
        setTimeout(() => {
          setMessage({ text: '', type: '' });
        }, 10000);
      } catch (error) {
        console.error('ZIPダウンロードエラー:', error);
        let errorMessage = '不明なエラー';
        if (error instanceof Error) {
          errorMessage = error.message;
        }
        
        setMessage({
          text: `ZIPファイルのダウンロードに失敗しました。${errorMessage}`,
          type: 'error'
        });
      }
    }
  };

  // グループとPDFの関連をデバッグ
  const handleDebugGroup = async () => {
    try {
      const response = await fetch(`/api/pdf/group/${groupId}/debug`);
      const data = await response.json();
      console.log('グループデバッグ情報:', data);
      
      setMessage({
        text: `デバッグ情報: ${data.relations_count}件の関連、${data.pdf_files_count}件のPDF（詳細はコンソールを確認）`,
        type: 'info'
      });
    } catch (error) {
      console.error('デバッグエラー:', error);
      setMessage({
        text: '情報取得に失敗しました。コンソールで詳細を確認してください。',
        type: 'error'
      });
    }
  };

  if (loading) {
    return <div className="container mx-auto p-4">読み込み中...</div>;
  }

  if (error) {
    return <div className="container mx-auto p-4 text-red-500">{error}</div>;
  }

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-6">{group?.group_name || 'ファイルダウンロード'}</h1>
      
      {message.text && (
        <div className={`p-4 mb-4 rounded ${
          message.type === 'error' ? 'bg-red-100 text-red-700' : 
          message.type === 'info' ? 'bg-blue-100 text-blue-700' :
          'bg-green-100 text-green-700'
        }`}>
          {message.text}
        </div>
      )}

      {/* グループ詳細情報 */}
      <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200 mb-8">
        <h2 className="text-xl font-semibold mb-4">グループ情報</h2>
        
        <div className="grid md:grid-cols-2 gap-4 mb-4">
          <div>
            <p className="text-sm text-gray-500 mb-1">グループID</p>
            <p className="font-medium">{group?.group_id || 'なし'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-1">グループ名</p>
            <p className="font-medium">{group?.group_name || '未設定'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-1">顧客</p>
            {group?.customer_id ? (
              <div>
                <p className="font-medium">{customer?.company || group.customer_id}</p>
                <p className="text-xs text-gray-500">ID: {group.customer_id}</p>
              </div>
            ) : (
              <p className="text-gray-400 italic">未設定（顧客情報なし）</p>
            )}
          </div>
          <div>
            <p className="text-sm text-gray-500 mb-1">タグ</p>
            {group?.tags && group.tags.length > 0 ? (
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
        </div>

        {/* デバッグボタン - 開発環境でのみ表示 */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-4 p-2 border-t pt-4">
            <button
              onClick={handleDebugGroup}
              className="px-3 py-1 bg-gray-500 text-white rounded text-sm hover:bg-gray-600"
            >
              グループ情報をデバッグ
            </button>
          </div>
        )}
      </div>

      {/* PDFファイル一覧 */}
      {pdfs.length > 0 ? (
        <div className="mb-8">
          <h2 className="text-xl font-semibold mb-4">利用可能なファイル</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {pdfs.map((pdf) => (
              <div key={pdf.id} className="border p-4 rounded shadow-sm">
                <h3 className="font-medium">{pdf.file_name}</h3>
                <p className="text-sm text-gray-600 mb-2">アップロード日: {new Date(pdf.uploaded_at).toLocaleDateString()}</p>
                <p className="text-sm text-gray-600">顧客ID: {pdf.customer_id}</p>
              </div>
            ))}
          </div>
          
          <button
            onClick={handleZipDownload}
            className="mt-4 px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
          >
            ZIPファイルとしてダウンロード
          </button>
        </div>
      ) : (
        <p className="mb-8">このグループにはファイルがありません。</p>
      )}

      {/* ダウンロードフォーム */}
      <div className="bg-gray-50 p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-4">一括ダウンロード</h2>
        <form onSubmit={handleSubmit}>
          <p className="text-sm text-gray-600 mb-4">
            下のボタンをクリックすると、このグループに含まれる全てのPDFファイルをダウンロードできます。
            {pdfs.length > 0 && ` （${pdfs.length}個のファイル）`}
          </p>
          
          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-3 px-4 rounded-md text-white font-medium ${
              submitting
                ? 'bg-blue-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {submitting ? 'ダウンロード処理中...' : '一括ダウンロードする'}
          </button>
        </form>
      </div>
    </div>
  );
} 