'use client';

import { useState, useEffect } from 'react';
import { pdfApi } from '@/lib/api';
import { PDFGroup, PDF, DownloadRequest } from '@/types';
import { useParams } from 'next/navigation';

export default function DownloadPage() {
  const params = useParams();
  const groupId = params.groupId as string;
  
  const [group, setGroup] = useState<PDFGroup | null>(null);
  const [pdfs, setPdfs] = useState<PDF[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [showThankYou, setShowThankYou] = useState(false);
  
  // ダウンロードフォーム用の状態
  const [formData, setFormData] = useState<DownloadRequest>({
    company: '',
    name: '',
    email: '',
    phone: '',
    position: ''
  });

  // グループ情報とPDFリストを取得
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // グループ一覧を取得して、該当するグループを探す
        const groups = await pdfApi.listGroups();
        const foundGroup = groups.find((g: PDFGroup) => g.group_id === groupId);
        
        if (foundGroup) {
          setGroup(foundGroup);
          // グループに紐づくPDFファイル一覧を取得
          const pdfsData = await pdfApi.listByGroup(groupId);
          setPdfs(pdfsData);
        } else {
          setMessage({
            text: '指定されたグループが見つかりませんでした。',
            type: 'error'
          });
        }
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

    fetchData();
  }, [groupId]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // 必須項目のバリデーション
    if (!formData.company || !formData.name || !formData.email || !formData.phone) {
      setMessage({
        text: '必須項目をすべて入力してください。',
        type: 'error'
      });
      return;
    }
    
    try {
      setSubmitting(true);
      
      // ダウンロードリクエストを送信
      await pdfApi.downloadPdfs(formData, groupId);
      
      // 成功したらサンキューページを表示
      setShowThankYou(true);
      
    } catch (error) {
      console.error('ダウンロードエラー:', error);
      setMessage({
        text: 'ダウンロード処理中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ZIPファイルをダウンロードする
  const handleDownloadZip = () => {
    const downloadUrl = pdfApi.downloadZip(groupId);
    window.open(downloadUrl, '_blank');
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <p className="text-gray-500">読み込み中...</p>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="max-w-2xl mx-auto">
        <div className="bg-red-100 text-red-700 p-4 rounded mb-6">
          指定されたグループが見つかりませんでした。
        </div>
      </div>
    );
  }

  if (showThankYou) {
    return (
      <div className="max-w-2xl mx-auto text-center">
        <div className="bg-white rounded-lg shadow-md p-8 border border-gray-200">
          <h1 className="text-3xl font-bold mb-6">ダウンロードありがとうございます</h1>
          
          <p className="text-lg mb-8">
            入力していただいた情報は正常に送信されました。<br />
            以下のボタンをクリックして、PDFファイルをダウンロードしてください。
          </p>
          
          <button
            onClick={handleDownloadZip}
            className="bg-blue-600 hover:bg-blue-700 text-white py-3 px-6 rounded-md font-medium text-lg"
          >
            PDFをダウンロード
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-2">{group.group_name}</h1>
      
      {group.tags && group.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-6">
          {group.tags.map((tag, index) => (
            <span key={index} className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm">
              {tag}
            </span>
          ))}
        </div>
      )}
      
      {message.text && (
        <div 
          className={`p-4 mb-6 rounded ${
            message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* PDFファイル一覧 */}
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-xl font-semibold mb-4">利用可能なファイル</h2>
          
          {pdfs.length === 0 ? (
            <p className="text-gray-500">このグループにはファイルがありません。</p>
          ) : (
            <ul className="space-y-3">
              {pdfs.map((pdf) => (
                <li key={pdf.id} className="flex items-center gap-3">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-red-500" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4zm2 6a1 1 0 011-1h6a1 1 0 110 2H7a1 1 0 01-1-1zm1 3a1 1 0 100 2h6a1 1 0 100-2H7z" clipRule="evenodd" />
                  </svg>
                  <span className="text-gray-700">{pdf.file_name}</span>
                  <span className="text-sm text-gray-500">({pdf.company})</span>
                </li>
              ))}
            </ul>
          )}
          
          <div className="mt-6">
            <p className="text-sm text-gray-500">
              一括ダウンロードにはユーザー情報の入力が必要です。
              右側のフォームにご記入ください。
            </p>
          </div>
        </div>
        
        {/* ダウンロードフォーム */}
        <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
          <h2 className="text-xl font-semibold mb-4">ダウンロード申請</h2>
          
          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="company" className="block text-sm font-medium text-gray-700 mb-1">
                会社名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="company"
                name="company"
                value={formData.company}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            
            <div className="mb-4">
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                氏名 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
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
                name="email"
                value={formData.email}
                onChange={handleInputChange}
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
                name="phone"
                value={formData.phone}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                required
              />
            </div>
            
            <div className="mb-6">
              <label htmlFor="position" className="block text-sm font-medium text-gray-700 mb-1">
                役職
              </label>
              <input
                type="text"
                id="position"
                name="position"
                value={formData.position || ''}
                onChange={handleInputChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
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
              {submitting ? '処理中...' : 'ダウンロード'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
} 