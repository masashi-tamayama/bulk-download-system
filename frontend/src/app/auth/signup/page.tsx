'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuth } from '../../../contexts/AuthContext';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthError } from 'firebase/auth';

type FormData = {
  email: string;
  password: string;
  confirmPassword: string;
};

export default function SignupPage() {
  const { register, handleSubmit, watch, formState: { errors } } = useForm<FormData>();
  const { signup, getErrorMessage } = useAuth();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  
  // パスワード確認用
  const password = watch('password');

  const onSubmit = async (data: FormData) => {
    if (data.password !== data.confirmPassword) {
      return setError('パスワードが一致しません');
    }

    try {
      setError('');
      setLoading(true);

      // Firebaseでユーザーを作成（バックエンドへの登録は省略）
      const userCredential = await signup(data.email, data.password);
      
      // 成功メッセージを表示
      setError('');
      
      // 登録成功後はログインページにリダイレクト
      router.push('/auth/login?message=アカウント登録が完了しました。ログインしてください。');
      
    } catch (error) {
      console.error('登録失敗:', error);
      
      if ((error as AuthError).code === 'auth/email-already-in-use') {
        setError('このメールアドレスは既に使用されています。別のメールアドレスを使用するか、ログインしてください。');
      } else if ((error as AuthError).code) {
        setError(getErrorMessage(error as AuthError));
      } else {
        setError(`アカウント作成中にエラーが発生しました: ${(error as Error).message || '不明なエラー'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto">
      <h1 className="text-3xl font-bold text-center mb-8">新規アカウント登録</h1>
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4" role="alert">
          <span className="block sm:inline">{error}</span>
        </div>
      )}
      
      <form onSubmit={handleSubmit(onSubmit)} className="bg-white shadow-md rounded px-8 pt-6 pb-8 mb-4">
        <div className="mb-4">
          <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="email">
            メールアドレス
          </label>
          <input
            {...register('email', { 
              required: 'メールアドレスは必須です', 
              pattern: {
                value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
                message: '有効なメールアドレスを入力してください'
              }
            })}
            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
            id="email"
            type="email"
            placeholder="メールアドレス"
          />
          {errors.email && (
            <p className="text-red-500 text-xs italic">{errors.email.message}</p>
          )}
        </div>
        
        <div className="mb-4">
          <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="password">
            パスワード
          </label>
          <input
            {...register('password', { 
              required: 'パスワードは必須です', 
              minLength: {
                value: 6,
                message: 'パスワードは6文字以上である必要があります'
              }
            })}
            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
            id="password"
            type="password"
            placeholder="パスワード"
          />
          {errors.password && (
            <p className="text-red-500 text-xs italic">{errors.password.message}</p>
          )}
        </div>
        
        <div className="mb-6">
          <label className="block text-gray-700 text-sm font-bold mb-2" htmlFor="confirmPassword">
            パスワード（確認）
          </label>
          <input
            {...register('confirmPassword', { 
              required: 'パスワード確認は必須です',
              validate: value => value === password || 'パスワードが一致しません'
            })}
            className="shadow appearance-none border rounded w-full py-2 px-3 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
            id="confirmPassword"
            type="password"
            placeholder="パスワード（確認）"
          />
          {errors.confirmPassword && (
            <p className="text-red-500 text-xs italic">{errors.confirmPassword.message}</p>
          )}
        </div>
        
        <div className="mb-4 p-4 bg-yellow-50 rounded border border-yellow-200">
          <p className="text-yellow-700 text-sm">
            アカウント登録後は管理者にお問い合わせして、適切な権限を設定してもらってください。
          </p>
        </div>
        
        <div className="flex items-center justify-between">
          <button
            className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline w-full"
            type="submit"
            disabled={loading}
          >
            {loading ? '登録中...' : 'アカウント登録'}
          </button>
        </div>
      </form>
      
      <div className="text-center">
        <p>
          既にアカウントをお持ちの場合は{' '}
          <Link href="/auth/login" className="text-blue-500 hover:text-blue-800">
            ログイン
          </Link>
        </p>
      </div>
    </div>
  );
} 