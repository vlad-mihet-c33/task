import React from 'react';
import { TradeOrderDto } from '@shared/types';

interface Props {
  tradeOrders: TradeOrderDto[];
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC',
  });
}

export function TradeOrdersPanel({ tradeOrders }: Props) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e5e7eb',
      borderRadius: 8,
      padding: '14px 16px',
    }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
        Trade Orders
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #f3f4f6' }}>
            {['Order #', 'Instrument', 'Qty', 'Settlement Deadline'].map((h) => (
              <th key={h} style={{ textAlign: 'left', padding: '4px 8px', color: '#9ca3af', fontWeight: 600, fontSize: 11 }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tradeOrders.map((o) => (
            <tr key={o.docId} style={{ borderBottom: '1px solid #f9fafb' }}>
              <td style={{ padding: '6px 8px', fontFamily: 'monospace', fontSize: 12, color: '#374151' }}>
                {o.data.tradeOrderNumber}
              </td>
              <td style={{ padding: '6px 8px', fontWeight: 600, color: '#111827' }}>
                {o.data.instrumentId}
              </td>
              <td style={{ padding: '6px 8px', color: '#374151' }}>
                {o.data.quantity.toLocaleString()}
              </td>
              <td style={{ padding: '6px 8px', color: '#b91c1c', fontWeight: 500 }}>
                {formatDate(o.data.settlementDate)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
