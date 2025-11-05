'use client';

import React, { useState } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';
import { SignUpForm } from '@/components/auth/SignUpForm';
import { ConfirmSignUpForm } from '@/components/auth/ConfirmSignUpForm';

type AuthMode = 'login' | 'signup' | 'confirm';

export default function AuthPage() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');

  const handleSignUpSuccess = (newUsername: string) => {
    setUsername(newUsername);
    setMode('confirm');
  };

  const handleBackToSignUp = () => {
    setMode('signup');
  };

  const handleBackToLogin = () => {
    setMode('login');
  };

  return (
    <div>
      {mode === 'login' && (
        <LoginForm onSwitchToSignUp={() => setMode('signup')} />
      )}
      
      {mode === 'signup' && (
        <SignUpForm 
          onSwitchToLogin={handleBackToLogin}
          onSignUpSuccess={handleSignUpSuccess}
        />
      )}
      
      {mode === 'confirm' && (
        <ConfirmSignUpForm 
          username={username}
          onBack={handleBackToSignUp}
        />
      )}
    </div>
  );
}

