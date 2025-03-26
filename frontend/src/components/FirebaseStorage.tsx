import { storage } from '@/lib/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { useCallback } from 'react';

/**
 * Firebase Storageユーティリティフック
 */
export const useFirebaseStorage = () => {
  /**
   * Firebase Storageにファイルを直接アップロードする
   * 
   * @param file アップロードするファイル
   * @param path 保存先のパス（例: 'uploads/pdfs'）
   * @returns ダウンロードURL
   */
  const uploadFile = useCallback(async (file: File, path = 'uploads'): Promise<string> => {
    try {
      // ファイル名にUUIDを付与してユニーク化
      const filename = `${crypto.randomUUID()}_${file.name}`;
      const fullPath = `${path}/${filename}`;
      
      // Firebase Storageへの参照を作成
      const storageRef = ref(storage, fullPath);
      
      // ファイルアップロード
      const uploadResult = await uploadBytes(storageRef, file);
      console.log('ファイルアップロード成功:', uploadResult);
      
      // ダウンロードURLを取得
      const downloadUrl = await getDownloadURL(uploadResult.ref);
      console.log('ダウンロードURL:', downloadUrl);
      
      return downloadUrl;
    } catch (error) {
      console.error('Firebase Storageアップロードエラー:', error);
      throw error;
    }
  }, []);

  /**
   * ファイルのURLからファイル名を抽出
   * 
   * @param url ファイルのURL
   * @returns ファイル名
   */
  const getFileNameFromUrl = useCallback((url: string): string => {
    try {
      if (url.includes('firebasestorage.googleapis.com')) {
        // Firebase Storage URLからファイル名を抽出（通常はURLの最後のセグメント）
        const segments = url.split('%2F');
        const lastSegment = segments[segments.length - 1];
        // '?'より前の部分を取得
        const fileName = lastSegment.split('?')[0];
        // UUIDの部分を削除して元のファイル名を抽出
        const originalName = fileName.split('_').slice(1).join('_');
        return decodeURIComponent(originalName);
      } else if (url.includes('/uploads/')) {
        // ローカルURLからファイル名を抽出
        const segments = url.split('/uploads/');
        return decodeURIComponent(segments[segments.length - 1]);
      }
      
      // その他のURLの場合は最後のセグメントを返す
      const segments = url.split('/');
      return decodeURIComponent(segments[segments.length - 1]);
    } catch (error) {
      console.error('ファイル名抽出エラー:', error);
      return 'unknown_file';
    }
  }, []);

  return {
    uploadFile,
    getFileNameFromUrl
  };
};

export default useFirebaseStorage; 