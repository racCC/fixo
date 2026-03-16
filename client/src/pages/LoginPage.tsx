import { SignIn, useAuth } from '@clerk/react';
import { Navigate } from 'react-router-dom';

export default function LoginPage() {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isSignedIn) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <div className="mb-8 text-center">
        <div className="flex items-center justify-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center">
             <img src='/favicon.svg' alt="Fixo logo" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Fixo</h1>
        </div>
        <p className="text-gray-500 text-sm">AI-Powered Service Desk Platform</p>
      </div>
      <SignIn
        fallbackRedirectUrl="/dashboard"
        signUpUrl="/register"
      />
    </div>
  );
}
