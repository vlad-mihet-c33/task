import React from 'react';

interface Props {
  message: string;
}

export function ErrorBanner({ message }: Props) {
  return (
    <div style={{
      background: '#fee2e2',
      border: '1px solid #f87171',
      borderRadius: 6,
      padding: '12px 16px',
      color: '#b91c1c',
      fontWeight: 500,
    }}>
      Error: {message}
    </div>
  );
}
