'use client';

import { useState, useRef, ChangeEvent, FormEvent, useEffect } from 'react';
import { pdfApi, userApi } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useRouter } from 'next/navigation';
import { Customer, PDF, PDFGroup } from '@/types';
import Link from 'next/link';
import DisplayID from '@/components/DisplayID';
import { useFirebaseStorage } from '@/components/FirebaseStorage';

export default function UploadPage() {
  const { currentUser } = useAuth();
  const router = useRouter();
  const [customerId, setCustomerId] = useState('');
  const [groupId, setGroupId] = useState(''); // タグIDからグループIDに変更
  const [file, setFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [pdfFiles, setPdfFiles] = useState<PDF[]>([]);
  const [groups, setGroups] = useState<PDFGroup[]>([]); // グループリストを追加
  const [loading, setLoading] = useState(true);
  const [loadingPdfs, setLoadingPdfs] = useState(true);
  const [loadingGroups, setLoadingGroups] = useState(true); // グループロード状態を追加
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { uploadFile } = useFirebaseStorage();
  
  // URL入力関連の状態
  const [activeTab, setActiveTab] = useState<'file' | 'url'>('file');
  const [sourceUrl, setSourceUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  // 顧客一覧を取得
  useEffect(() => {
    const fetchCustomers = async () => {
      try {
        setLoading(true);
        const customersData = await userApi.listCustomers();
        setCustomers(customersData);
        // デフォルトで最初の顧客を選択
        if (customersData.length > 0) {
          setCustomerId(customersData[0].id);
        }
      } catch (error) {
        console.error('顧客データ取得エラー:', error);
        setMessage({
          text: '顧客データの取得中にエラーが発生しました。',
          type: 'error'
        });
      } finally {
        setLoading(false);
      }
    };

    fetchCustomers();
  }, []);

  // グループ一覧を取得
  useEffect(() => {
    const fetchGroups = async () => {
      try {
        setLoadingGroups(true);
        const groupsData = await pdfApi.listGroups();
        setGroups(groupsData);
      } catch (error) {
        console.error('グループデータ取得エラー:', error);
        // エラーメッセージは表示しない（UI上の邪魔になるため）
      } finally {
        setLoadingGroups(false);
      }
    };

    fetchGroups();
  }, []);

  // PDFファイル一覧を取得
  const fetchPdfFiles = async () => {
    try {
      setLoadingPdfs(true);
      const files = await pdfApi.list();
      setPdfFiles(files);
    } catch (error) {
      console.error('PDFファイル取得エラー:', error);
      // エラーメッセージは表示しない（UI上の邪魔になるため）
    } finally {
      setLoadingPdfs(false);
    }
  };

  // 初回ロード時とアップロード成功時にPDFファイル一覧を取得
  useEffect(() => {
    fetchPdfFiles();
  }, []);

  // 管理者権限チェック
  useEffect(() => {
    if (currentUser) {
      // Firestoreから現在のユーザー情報を取得して管理者かどうかを確認
      const checkAdminStatus = async () => {
        try {
          const userDoc = await import('@/lib/api').then(api => api.userApi.get(currentUser.uid));
          if (userDoc.role !== 'admin') {
            // 管理者でない場合はホームページにリダイレクト
            router.push('/');
          }
        } catch (error) {
          console.error('ユーザー権限の確認中にエラーが発生しました:', error);
          router.push('/');
        }
      };
      
      checkAdminStatus();
    }
  }, [currentUser, router]);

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

  // URLが変更された時の処理
  const handleUrlChange = (e: ChangeEvent<HTMLInputElement>) => {
    const url = e.target.value;
    setSourceUrl(url);
    
    // URLからファイル名を抽出して自動設定
    if (url) {
      try {
        // URLからパス部分を抽出
        const urlObj = new URL(url);
        let path = urlObj.pathname;
        // パスの最後の部分をファイル名として抽出
        const pathParts = path.split('/');
        let extractedName = pathParts[pathParts.length - 1];
        
        // クエリパラメータがあれば削除
        if (extractedName.includes('?')) {
          extractedName = extractedName.split('?')[0];
        }
        
        // 有効なファイル名で、拡張子がある場合のみ設定
        if (extractedName && extractedName.includes('.')) {
          setFileName(decodeURIComponent(extractedName));
        }
      } catch (error) {
        // URLのパース中にエラーが発生した場合は何もしない
        console.log('URLのパース中にエラーが発生しました:', error);
      }
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    
    if (activeTab === 'file') {
      // ファイルアップロードの場合
      if (!file) {
        setMessage({
          text: 'ファイルを選択してください。',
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
        setIsUploading(true);
        setMessage({
          text: 'アップロード中...',
          type: 'info'
        });
        
        // アップロード処理（バックエンドAPIを使用）
        const response = await pdfApi.upload(
          file, 
          customerId,
          groupId || undefined,
          currentUser?.uid
        );
        
        const successMessage = groupId 
          ? `${file.name} がアップロードされ、グループに関連付けられました`
          : `${file.name} がアップロードされました`;
        
        setMessage({
          text: successMessage,
          type: 'success'
        });
        
        setFile(null);
        setGroupId('');
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        
        // PDFファイル一覧を再取得
        fetchPdfFiles();
      } catch (error: any) {
        console.error('アップロードエラー:', error);
        let errorMessage = 'アップロード中にエラーが発生しました。';
        
        // Axiosエラーからバックエンドのエラーメッセージがあれば表示
        if (error.response?.data?.detail) {
          errorMessage += ` ${error.response.data.detail}`;
        }
        
        setMessage({
          text: errorMessage,
          type: 'error'
        });
      } finally {
        setIsUploading(false);
      }
    } else {
      // URLインポートの場合
      if (!sourceUrl) {
        setMessage({
          text: 'URLを入力してください。',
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
        setIsImporting(true);
        setMessage({
          text: 'URLからインポート中...',
          type: 'info'
        });
        
        // URLインポート処理
        const response = await pdfApi.importFromUrl(
          sourceUrl,
          customerId,
          fileName || undefined,
          groupId || undefined,
          currentUser?.uid
        );
        
        const displayName = fileName || response.file_name;
        const successMessage = groupId 
          ? `${displayName} がインポートされ、グループに関連付けられました`
          : `${displayName} がインポートされました`;
        
        setMessage({
          text: successMessage,
          type: 'success'
        });
        
        setSourceUrl('');
        setFileName('');
        setGroupId('');
        
        // PDFファイル一覧を再取得
        fetchPdfFiles();
      } catch (error: any) {
        console.error('インポートエラー:', error);
        let errorMessage = 'インポート中にエラーが発生しました。';
        
        // Axiosエラーからバックエンドのエラーメッセージがあれば表示
        if (error.response?.data?.detail) {
          errorMessage += ` ${error.response.data.detail}`;
        }
        
        setMessage({
          text: errorMessage,
          type: 'error'
        });
      } finally {
        setIsImporting(false);
      }
    }
  };

  // 顧客名を取得するヘルパー関数
  const getCustomerName = (customerId: string) => {
    const customer = customers.find(c => c.id === customerId);
    return customer ? customer.company : '不明';
  };

  return (
    <ProtectedRoute>
      <div className="max-w-5xl mx-auto">
        <h1 className="text-3xl font-bold mb-6">PDFアップロード</h1>
        
        {message.text && (
          <div 
            className={`p-4 mb-6 rounded ${
              message.type === 'success' ? 'bg-green-100 text-green-700' : 
              message.type === 'info' ? 'bg-blue-100 text-blue-700' : 
              'bg-red-100 text-red-700'
            }`}
          >
            {message.text}
          </div>
        )}
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* アップロードフォーム */}
          <div>
            <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
              {/* タブ切り替え */}
              <div className="flex border-b border-gray-200 mb-6">
                <button
                  className={`py-2 px-4 font-medium ${
                    activeTab === 'file' 
                      ? 'text-blue-600 border-b-2 border-blue-600' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  onClick={() => setActiveTab('file')}
                >
                  ファイルをアップロード
                </button>
                <button
                  className={`py-2 px-4 font-medium ${
                    activeTab === 'url' 
                      ? 'text-blue-600 border-b-2 border-blue-600' 
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                  onClick={() => setActiveTab('url')}
                >
                  URLからインポート
                </button>
              </div>
              
              <form onSubmit={handleSubmit}>
                <div className="mb-4">
                  <label htmlFor="customerId" className="block text-sm font-medium text-gray-700 mb-1">
                    顧客
                  </label>
                  {loading ? (
                    <p className="text-sm text-gray-500">顧客データを読み込み中...</p>
                  ) : customers.length === 0 ? (
                    <p className="text-sm text-red-500">顧客データがありません。先に顧客を登録してください。</p>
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
                
                <div className="mb-4">
                  <label htmlFor="groupId" className="block text-sm font-medium text-gray-700 mb-1">
                    グループ（オプション）
                  </label>
                  {loadingGroups ? (
                    <p className="text-sm text-gray-500">グループデータを読み込み中...</p>
                  ) : (
                    <select
                      id="groupId"
                      value={groupId}
                      onChange={(e) => setGroupId(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="">グループを選択してください</option>
                      {groups.map((group) => (
                        <option key={group.group_id} value={group.group_id}>
                          {group.group_name}
                        </option>
                      ))}
                    </select>
                  )}
                  <p className="mt-1 text-sm text-gray-500">
                    PDFファイルをグループに関連付ける場合に選択してください。後からでも関連付けできます。
                  </p>
                </div>
                
                {activeTab === 'file' ? (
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
                      required={activeTab === 'file'}
                    />
                    {file && (
                      <p className="mt-2 text-sm text-gray-600">
                        選択されたファイル: {file.name} ({(file.size / 1024).toFixed(2)} KB)
                      </p>
                    )}
                  </div>
                ) : (
                  <div>
                    <div className="mb-4">
                      <label htmlFor="sourceUrl" className="block text-sm font-medium text-gray-700 mb-1">
                        PDF URL
                      </label>
                      <input
                        type="url"
                        id="sourceUrl"
                        value={sourceUrl}
                        onChange={handleUrlChange}
                        placeholder="https://example.com/document.pdf"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        required={activeTab === 'url'}
                      />
                      <p className="mt-1 text-sm text-gray-500">
                        インポートするPDFファイルのURLを入力してください
                      </p>
                    </div>
                    
                    <div className="mb-6">
                      <label htmlFor="fileName" className="block text-sm font-medium text-gray-700 mb-1">
                        ファイル名（オプション）
                      </label>
                      <input
                        type="text"
                        id="fileName"
                        value={fileName}
                        onChange={(e) => setFileName(e.target.value)}
                        placeholder="example.pdf"
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                      <p className="mt-1 text-sm text-gray-500">
                        ファイル名を指定しない場合、URLから自動的に抽出されます
                      </p>
                    </div>
                  </div>
                )}
                
                <button
                  type="submit"
                  disabled={isUploading || isImporting || loading || customers.length === 0}
                  className={`w-full py-2 px-4 rounded-md text-white font-medium ${
                    isUploading || isImporting || loading || customers.length === 0
                      ? 'bg-blue-400 cursor-not-allowed'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  {activeTab === 'file' 
                    ? (isUploading ? 'アップロード中...' : 'アップロード') 
                    : (isImporting ? 'インポート中...' : 'URLからインポート')}
                </button>
              </form>
            </div>
          </div>
          
          {/* PDFファイル一覧 */}
          <div className="bg-white rounded-lg shadow-md p-6 border border-gray-200">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-semibold">PDFファイル一覧</h2>
              <button 
                onClick={fetchPdfFiles}
                className="text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 py-1 px-3 rounded"
                disabled={loadingPdfs}
              >
                {loadingPdfs ? '読み込み中...' : '更新'}
              </button>
            </div>
            
            {loadingPdfs ? (
              <p className="text-center py-8 text-gray-500">読み込み中...</p>
            ) : pdfFiles.length === 0 ? (
              <p className="text-center py-8 text-gray-500">PDFファイルがまだアップロードされていません。</p>
            ) : (
              <div className="overflow-y-auto max-h-[500px]">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ファイル名</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">顧客</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">アップロード日</th>
                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">ID</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {pdfFiles.map((pdf) => (
                      <tr key={pdf.id} className="hover:bg-gray-50">
                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-900 truncate max-w-[150px]">
                          {decodeURIComponent(pdf.file_name)}
                        </td>
                        <td className="px-4 py-2 whitespace-nowrap text-sm text-gray-500">
                          {getCustomerName(pdf.customer_id)}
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
      </div>
    </ProtectedRoute>
  );
} 