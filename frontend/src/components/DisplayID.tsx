'use client';

import React from 'react';

interface DisplayIDProps {
  id: string;
  label?: string;
}

export const DisplayID: React.FC<DisplayIDProps> = ({ id, label }) => {
  const copyToClipboard = () => {
    navigator.clipboard.writeText(id);
    // コピー成功を示す小さな通知などの追加も可能
  };
  
  return (
    <div className="flex items-center">
      <span className="text-xs text-gray-600">{id.substring(0, 8)}...</span>
      <button 
        onClick={copyToClipboard}
        className="ml-1 text-blue-500 hover:text-blue-700"
        title="IDをコピー"
      >
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
        </svg>
      </button>
    </div>
  );
};

export default DisplayID; 