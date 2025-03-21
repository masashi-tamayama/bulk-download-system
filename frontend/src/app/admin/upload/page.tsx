'use client';

import { useState, useRef, ChangeEvent, FormEvent } from 'react';
import { pdfApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

export default function UploadPage() {
  const { currentUser } = useAuth();
  const [customerId, setCustomerId] = useState('');
  const [tagId, setTagId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      // PDFファイルのみを許可
      if (selectedFile.type === 'application/pdf') {
        setFile(selectedFile);
        setMessage({ text: '', type: '' });
      } else {
        setFile(null);
        setMessage({
          text: 'PDFファイルのみアップロードできます。',
          type: 'error'
        });
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (!file) {
      setMessage({
        text: 'ファイルを選択してください。',
        type: 'error'
      });
      return;
    }
    
    if (!customerId) {
      setMessage({
        text: '顧客IDを入力してください。',
        type: 'error'
      });
      return;
    }
    
    try {
      setIsUploading(true);
      // 現在のユーザーIDをアップロード者IDとして送信
      const userId = currentUser?.uid;
      await pdfApi.upload(file, customerId, tagId || undefined, userId);
      setMessage({
        text: `${file.name} がアップロードされました`,
        type: 'success'
      });
      
      // フォームをリセット
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      console.error('アップロードエラー:', error);
      setMessage({
        text: 'アップロード中にエラーが発生しました。',
        type: 'error'
      });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold mb-6">PDFアップロード</h1>
      
      {message.text && (
        <div 
          className={`p-4 mb-6 rounded ${
            message.type === 'success' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}
        >
          {message.text}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
        <div className="mb-4">
          <label htmlFor="customerId" className="block text-sm font-medium text-gray-700 mb-1">
            顧客ID
          </label>
          <input
            type="text"
            id="customerId"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        
        <div className="mb-4">
          <label htmlFor="tagId" className="block text-sm font-medium text-gray-700 mb-1">
            タグID（オプション）
          </label>
          <input
            type="text"
            id="tagId"
            value={tagId}
            onChange={(e) => setTagId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-sm text-gray-500">
            ファイルをタグに関連付ける場合に入力してください。
          </p>
        </div>
        
        <div className="mb-6">
          <label htmlFor="file" className="block text-sm font-medium text-gray-700 mb-1">
            PDFファイル
          </label>
          <input
            ref={fileInputRef}
            type="file"
            id="file"
            accept="application/pdf"
            onChange={handleFileChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
          {file && (
            <p className="mt-2 text-sm text-gray-600">
              選択されたファイル: {file.name} ({(file.size / 1024).toFixed(2)} KB)
            </p>
          )}
        </div>
        
        <button
          type="submit"
          disabled={isUploading}
          className={`w-full py-2 px-4 rounded-md text-white font-medium ${
            isUploading
              ? 'bg-blue-400 cursor-not-allowed'
              : 'bg-blue-600 hover:bg-blue-700'
          }`}
        >
          {isUploading ? 'アップロード中...' : 'アップロード'}
        </button>
      </form>
    </div>
  );
} 