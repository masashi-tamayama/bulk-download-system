'use client';

import { useEffect, useState } from 'react';
import { pdfApi } from '@/lib/api';
import { PDF, PDFGroup, DownloadRequest } from '@/types';
import { useParams } from 'next/navigation';

// グループIDのパラメータ型を定義
type DownloadPageParams = {
  groupId: string;
};

export default function DownloadPage() {
  const params = useParams<DownloadPageParams>();
  const groupId = params.groupId;
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [group, setGroup] = useState<PDFGroup | null>(null);
  const [pdfs, setPdfs] = useState<PDF[]>([]);
  const [downloadStatus, setDownloadStatus] = useState<{ [key: string]: 'pending' | 'downloading' | 'completed' | 'error' }>({});
  
  // ユーザー情報の状態
  const [userId, setUserId] = useState<string>('');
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

    if (!userId) {
      setMessage({ text: 'ユーザーIDを入力してください', type: 'error' });
      setSubmitting(false);
      return;
    }

    try {
      const downloadRequest: DownloadRequest = {
        user_id: userId,
        tag_id: groupId
      };

      const response = await pdfApi.downloadPdfs(downloadRequest);
      
      setMessage({
        text: `ダウンロードリクエストを受け付けました。${response.pdf_count}個のファイルがダウンロードリクエストに追加されました。`,
        type: 'success'
      });
      
      // フォームをリセット
      setUserId('');
    } catch (error) {
      console.error('ダウンロードリクエストエラー:', error);
      setMessage({
        text: 'ダウンロードリクエストに失敗しました。' + (error instanceof Error ? error.message : '不明なエラー'),
        type: 'error'
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ZIPファイルをダウンロードする
  const handleZipDownload = () => {
    if (group) {
      // 直接ダウンロードリンクを開く
      window.open(pdfApi.downloadZip(groupId), '_blank');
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
        <div className={`p-4 mb-4 rounded ${message.type === 'error' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
          {message.text}
        </div>
      )}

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
            すべてをZIPでダウンロード
          </button>
        </div>
      ) : (
        <p className="mb-8">このグループにはファイルがありません。</p>
      )}

      {/* ダウンロードフォーム */}
      <div className="bg-gray-50 p-6 rounded-lg">
        <h2 className="text-xl font-semibold mb-4">ダウンロードリクエスト</h2>
        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label className="block mb-1">ユーザーID <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
              className="w-full p-2 border rounded"
              placeholder="所属ユーザーのIDを入力してください"
            />
            <p className="text-sm text-gray-500 mt-1">
              登録済みのユーザーIDを入力してください。登録されていない場合はシステム管理者にお問い合わせください。
            </p>
          </div>
          
          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-2 px-4 rounded-md text-white font-medium ${
              submitting
                ? 'bg-blue-400 cursor-not-allowed'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {submitting ? 'リクエスト処理中...' : 'ダウンロードをリクエスト'}
          </button>
        </form>
      </div>
    </div>
  );
} 