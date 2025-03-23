import AdminProtectedRoute from '../../components/AdminProtectedRoute';

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminProtectedRoute>
      <div className="w-full">
        <h1 className="text-2xl font-bold mb-6">管理パネル</h1>
        {children}
      </div>
    </AdminProtectedRoute>
  );
} 