'use client';

import { useEffect, useState, FormEvent } from 'react';
import { pdfApi, userApi } from '@/lib/api';
import { PDF, PDFGroup, DownloadRequest, Customer } from '@/types';
import { useParams } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

// グループIDのパラメータ型を定義
type DownloadPageParams = {
  groupId: string;
};

// ダウンロード中のステータスを示すインジケーターコンポーネント
const DownloadStatusIndicator = ({ status, message }: { status: string, message: string }) => {
  if (status === 'idle') return null;
  
  return (
    <div className="mt-4 p-4 border rounded bg-blue-50">
      <div className="flex items-center">
        {status === 'loading' ? (
          <div className="mr-3 h-5 w-5 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"></div>
        ) : status === 'success' ? (
          <svg className="w-5 h-5 mr-3 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
          </svg>
        ) : (
          <svg className="w-5 h-5 mr-3 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        )}
        <p className={`text-sm ${status === 'error' ? 'text-red-700' : status === 'success' ? 'text-green-700' : 'text-blue-700'}`}>
          {message}
        </p>
      </div>
    </div>
  );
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
  const [downloadStatus, setDownloadStatus] = useState({ status: 'idle', message: '' });
  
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
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!currentUser) {
      setError('ユーザー情報が取得できませんでした。');
      return;
    }
    
    try {
      setSubmitting(true);
      setError('');
      setMessage({ text: '', type: '' });
      
      // ダウンロード処理中のステータスを表示
      setDownloadStatus({ status: 'loading', message: 'ダウンロードリクエストを処理中...' });
      
      // ダウンロードリクエストを送信
      const downloadRequest: DownloadRequest = {
        user_id: currentUser.uid,
        tag_id: groupId
      };
      
      // バックエンドAPIでダウンロードリクエストを処理
      const response = await pdfApi.downloadPdfs(downloadRequest);
      
      // ダウンロード処理完了後
      setDownloadStatus({ status: 'success', message: `${response.pdf_count}件のファイルをダウンロード中...` });
      
      setMessage({
        text: `ダウンロードが完了しました (${response.pdf_count} ファイル)。保存先を確認してください。`,
        type: 'success'
      });
    } catch (error: any) {
      console.error('ダウンロードエラー:', error);
      setDownloadStatus({ status: 'error', message: error.message || 'ダウンロード処理中にエラーが発生しました。' });
      setError(error.message || 'ダウンロード処理中にエラーが発生しました。');
    } finally {
      setSubmitting(false);
      
      // 成功時は5秒後にステータスをリセット
      if (downloadStatus.status === 'success') {
        setTimeout(() => {
          setDownloadStatus({ status: 'idle', message: '' });
        }, 5000);
      }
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
      // 直接fetchではなく、認証トークン付きのapiClientを使用する
      const response = await pdfApi.debugGroup(groupId);
      console.log('グループデバッグ情報:', response);
      
      setMessage({
        text: `デバッグ情報: ${response.relations_count}件の関連、${response.pdf_files_count}件のPDF（詳細はコンソールを確認）`,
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
        
        {/* ダウンロードステータスインジケーター */}
        <DownloadStatusIndicator 
          status={downloadStatus.status} 
          message={downloadStatus.message} 
        />
      </div>
    </div>
  );
} 