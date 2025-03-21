'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { 
  User, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithPopup,
  AuthError
} from 'firebase/auth';
import { auth, googleProvider, db } from '../lib/firebase';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';

type AuthContextType = {
  currentUser: User | null;
  login: (email: string, password: string) => Promise<User>;
  signup: (email: string, password: string) => Promise<User>;
  loginWithGoogle: () => Promise<User>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  loading: boolean;
  getErrorMessage: (error: AuthError) => string;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // ユーザーログイン処理
  async function login(email: string, password: string): Promise<User> {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return result.user;
  }

  // 新規ユーザー登録処理
  async function signup(email: string, password: string): Promise<User> {
    const result = await createUserWithEmailAndPassword(auth, email, password);
    
    // Firestoreにユーザー情報を保存
    const user = result.user;
    await setDoc(doc(db, 'users', user.uid), {
      email: user.email,
      displayName: user.displayName || '',
      photoURL: user.photoURL || '',
      createdAt: serverTimestamp(),
      lastLogin: serverTimestamp(),
      role: 'user', // デフォルトロール
      isActive: true
    });
    
    console.log('ユーザー情報をFirestoreに保存しました:', user.uid);
    return user;
  }

  // Googleによるログイン処理
  async function loginWithGoogle(): Promise<User> {
    const result = await signInWithPopup(auth, googleProvider);
    
    // Firestoreにユーザー情報を保存または更新
    const user = result.user;
    await setDoc(doc(db, 'users', user.uid), {
      email: user.email,
      displayName: user.displayName || '',
      photoURL: user.photoURL || '',
      lastLogin: serverTimestamp(),
      // 新規作成の場合のみ初期化するフィールド
      createdAt: serverTimestamp(),
      role: 'user',
      isActive: true
    }, { merge: true }); // mergeオプションで既存データを保持
    
    console.log('Googleログイン情報をFirestoreに保存/更新しました:', user.uid);
    return user;
  }

  // ログアウト処理
  async function logout(): Promise<void> {
    return signOut(auth);
  }

  // パスワードリセット処理
  async function resetPassword(email: string): Promise<void> {
    return sendPasswordResetEmail(auth, email);
  }

  // Firebase認証エラーメッセージを日本語に変換
  function getErrorMessage(error: AuthError): string {
    const errorCode = error.code;
    
    switch (errorCode) {
      case 'auth/email-already-in-use':
        return 'このメールアドレスは既に使用されています';
      case 'auth/invalid-email':
        return '無効なメールアドレスです';
      case 'auth/user-disabled':
        return 'このアカウントは無効になっています';
      case 'auth/user-not-found':
        return 'メールアドレスまたはパスワードが正しくありません';
      case 'auth/wrong-password':
        return 'メールアドレスまたはパスワードが正しくありません';
      case 'auth/weak-password':
        return 'パスワードは6文字以上である必要があります';
      case 'auth/popup-closed-by-user':
        return 'ログインポップアップが閉じられました。もう一度お試しください';
      case 'auth/cancelled-popup-request':
        return 'ログインリクエストがキャンセルされました';
      case 'auth/popup-blocked':
        return 'ポップアップがブロックされました。ポップアップブロッカーを無効にしてください';
      case 'auth/account-exists-with-different-credential':
        return 'このメールアドレスは別の認証方法で既に登録されています';
      case 'auth/network-request-failed':
        return 'ネットワークエラーが発生しました。インターネット接続を確認してください';
      case 'auth/timeout':
        return 'リクエストがタイムアウトしました。もう一度お試しください';
      case 'auth/too-many-requests':
        return '複数回のログイン試行によりアカウントが一時的にロックされました。しばらく時間をおいてから再度お試しください';
      default:
        return '認証中にエラーが発生しました';
    }
  }

  // 認証状態の監視
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // ユーザーがログインした場合、最終ログイン時間を更新
      if (user) {
        try {
          await setDoc(doc(db, 'users', user.uid), {
            lastLogin: serverTimestamp()
          }, { merge: true });
        } catch (error) {
          console.error('最終ログイン時間の更新に失敗しました:', error);
        }
      }
      
      setCurrentUser(user);
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const value = {
    currentUser,
    login,
    signup,
    loginWithGoogle,
    logout,
    resetPassword,
    loading,
    getErrorMessage
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
} 