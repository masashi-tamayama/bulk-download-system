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
  
  // ダウンロードフォームの状態
  const [formData, setFormData] = useState({
    name: '',
    company: '',
    email: '',
    phone: '',
    position: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });

  useEffect(() => {
    const fetchGroup = async () => {
      try {
        const fetchedGroup = await pdfApi.getGroup(groupId);
        setGroup(fetchedGroup);
        
        // PDFの詳細を取得
        if (fetchedGroup.pdf_ids && fetchedGroup.pdf_ids.length > 0) {
          const pdfPromises = fetchedGroup.pdf_ids.map((id: string) => pdfApi.get(id));
          const fetchedPdfs = await Promise.all(pdfPromises);
          setPdfs(fetchedPdfs);
        } else {
          // グループに紐づくPDFファイル一覧を取得
          const pdfsData = await pdfApi.listByGroup(groupId);
          setPdfs(pdfsData);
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

  // フォーム入力の変更を処理
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  // フォーム送信を処理
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMessage({ text: '', type: '' });

    try {
      const downloadRequest: DownloadRequest = {
        ...formData,
        group_id: groupId
      };

      const response = await pdfApi.downloadPdfs(downloadRequest, groupId);
      
      setMessage({
        text: 'ダウンロードリクエストを受け付けました。メールでダウンロードリンクをお送りします。',
        type: 'success'
      });
      
      // フォームをリセット
      setFormData({
        name: '',
        company: '',
        email: '',
        phone: '',
        position: ''
      });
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

  // 個別のPDFファイルをダウンロード
  const handleDownload = async (pdfId: string) => {
    setDownloadStatus(prev => ({ ...prev, [pdfId]: 'downloading' }));
    
    try {
      // ダウンロードリクエストを作成
      const email = window.prompt('PDFをダウンロードするメールアドレスを入力してください');
      
      if (!email) {
        setDownloadStatus(prev => ({ ...prev, [pdfId]: 'error' }));
        return;
      }

      const downloadRequest: DownloadRequest = {
        email: email,
        name: '',
        company: '',
        phone: '',
        pdf_id: pdfId,
        group_id: groupId
      };

      const response = await pdfApi.requestDownload(downloadRequest);
      console.log('Download requested:', response);
      
      setDownloadStatus(prev => ({ ...prev, [pdfId]: 'completed' }));
    } catch (error) {
      console.error('Download failed:', error);
      setDownloadStatus(prev => ({ ...prev, [pdfId]: 'error' }));
      alert('ダウンロードに失敗しました。' + (error instanceof Error ? error.message : '不明なエラー'));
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
                <button
                  onClick={() => handleDownload(pdf.id)}
                  disabled={downloadStatus[pdf.id] === 'downloading'}
                  className="mt-2 px-3 py-1 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
                >
                  {downloadStatus[pdf.id] === 'downloading'
                    ? 'ダウンロード中...'
                    : downloadStatus[pdf.id] === 'completed'
                    ? '完了'
                    : 'ダウンロード'}
                </button>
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
        <h2 className="text-xl font-semibold mb-4">ダウンロード情報の入力</h2>
        <form onSubmit={handleSubmit}>
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block mb-1">お名前 <span className="text-red-500">*</span></label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                className="w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block mb-1">会社名 <span className="text-red-500">*</span></label>
              <input
                type="text"
                name="company"
                value={formData.company}
                onChange={handleChange}
                required
                className="w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block mb-1">Eメール <span className="text-red-500">*</span></label>
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                className="w-full p-2 border rounded"
              />
            </div>
            <div>
              <label className="block mb-1">電話番号 <span className="text-red-500">*</span></label>
              <input
                type="tel"
                name="phone"
                value={formData.phone}
                onChange={handleChange}
                required
                className="w-full p-2 border rounded"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block mb-1">役職</label>
              <input
                type="text"
                name="position"
                value={formData.position}
                onChange={handleChange}
                className="w-full p-2 border rounded"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="mt-4 px-6 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:bg-gray-300"
          >
            {submitting ? '送信中...' : 'ダウンロード'}
          </button>
        </form>
      </div>
    </div>
  );
} 