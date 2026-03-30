import React from 'react';
import { SettlementTaskDto, SettlementChannelDto, TaskType } from '@shared/types';

interface Props {
  tasks: SettlementTaskDto[];
  channels: SettlementChannelDto[];
}

const TASK_TYPE_LABELS: Record<TaskType, string> = {
  [TaskType.MARGIN_CHECK]:      'Margin Check',
  [TaskType.FUND_TRANSFER]:     'Fund Transfer',
  [TaskType.DISBURSEMENT]:      'Disbursement',
  [TaskType.COMPLIANCE_SCREEN]: 'Compliance Screen',
  [TaskType.RECONCILIATION]:    'Reconciliation',
  [TaskType.REGULATORY_HOLD]:   'Regulatory Hold',
};

const TASK_TYPE_COLOR: Record<TaskType, string> = {
  [TaskType.MARGIN_CHECK]:      '#dbeafe',
  [TaskType.FUND_TRANSFER]:     '#dcfce7',
  [TaskType.DISBURSEMENT]:      '#fef9c3',
  [TaskType.COMPLIANCE_SCREEN]: '#f3e8ff',
  [TaskType.RECONCILIATION]:    '#ffedd5',
  [TaskType.REGULATORY_HOLD]:   '#fee2e2',
};

const TASK_TYPE_TEXT: Record<TaskType, string> = {
  [TaskType.MARGIN_CHECK]:      '#1d4ed8',
  [TaskType.FUND_TRANSFER]:     '#15803d',
  [TaskType.DISBURSEMENT]:      '#854d0e',
  [TaskType.COMPLIANCE_SCREEN]: '#7e22ce',
  [TaskType.RECONCILIATION]:    '#c2410c',
  [TaskType.REGULATORY_HOLD]:   '#b91c1c',
};

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  });
}

export function TasksOverview({ tasks, channels }: Props) {
  const channelById = new Map(channels.map((c) => [c.docId, c.data.name]));
  const taskRefById = new Map(tasks.map((t) => [t.docId, t.data.taskReference]));

  // Build dependency display: show task references, not raw IDs
  function depLabel(ids: string[]) {
    if (ids.length === 0) return <span style={{ color: '#d1d5db' }}>—</span>;
    return ids.map((id) => (
      <span key={id} style={{
        display: 'inline-block',
        fontSize: 11,
        background: '#f3f4f6',
        borderRadius: 4,
        padding: '1px 6px',
        marginRight: 4,
        fontFamily: 'monospace',
        color: '#374151',
      }}>
        {taskRefById.get(id) ?? id.slice(0, 8)}
      </span>
    ));
  }

  return (
    <div style={{
      background: '#fff',
      border: '1px solid #e5e7eb',
      borderRadius: 8,
      padding: '14px 16px',
      marginBottom: 16,
      overflowX: 'auto',
    }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
        Task Pipeline — {tasks.length} task{tasks.length !== 1 ? 's' : ''}
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr style={{ borderBottom: '2px solid #f3f4f6' }}>
            {['Reference', 'Type', 'Channel', 'Start (UTC)', 'End (UTC)', 'Prep', 'Duration', 'Depends on', 'Reg. Hold'].map((h) => (
              <th key={h} style={{
                textAlign: 'left', padding: '5px 10px',
                color: '#9ca3af', fontWeight: 600, fontSize: 11, whiteSpace: 'nowrap',
              }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tasks.map((t, i) => {
            const type = t.data.taskType as TaskType;
            return (
              <tr key={t.docId} style={{ background: i % 2 === 0 ? '#fff' : '#fafafa', borderBottom: '1px solid #f3f4f6' }}>
                <td style={{ padding: '7px 10px', fontFamily: 'monospace', fontSize: 11, color: '#374151', whiteSpace: 'nowrap' }}>
                  {t.data.taskReference}
                </td>
                <td style={{ padding: '7px 10px', whiteSpace: 'nowrap' }}>
                  <span style={{
                    background: TASK_TYPE_COLOR[type] ?? '#f3f4f6',
                    color: TASK_TYPE_TEXT[type] ?? '#374151',
                    borderRadius: 4, padding: '2px 7px', fontWeight: 600, fontSize: 11,
                  }}>
                    {TASK_TYPE_LABELS[type] ?? type}
                  </span>
                </td>
                <td style={{ padding: '7px 10px', fontWeight: 600, color: '#1e40af', whiteSpace: 'nowrap' }}>
                  {channelById.get(t.data.settlementChannelId) ?? t.data.settlementChannelId}
                </td>
                <td style={{ padding: '7px 10px', color: '#374151', whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: 11 }}>
                  {formatDateTime(t.data.startDate)}
                </td>
                <td style={{ padding: '7px 10px', color: '#374151', whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: 11 }}>
                  {formatDateTime(t.data.endDate)}
                </td>
                <td style={{ padding: '7px 10px', color: '#6b7280', textAlign: 'center' }}>
                  {t.data.prepTimeMinutes > 0 ? `${t.data.prepTimeMinutes} min` : <span style={{ color: '#d1d5db' }}>—</span>}
                </td>
                <td style={{ padding: '7px 10px', color: '#374151', textAlign: 'center' }}>
                  {t.data.durationMinutes} min
                </td>
                <td style={{ padding: '7px 10px' }}>
                  {depLabel(t.data.dependsOnTaskIds)}
                </td>
                <td style={{ padding: '7px 10px', textAlign: 'center' }}>
                  {t.data.isRegulatoryHold
                    ? <span style={{ color: '#b91c1c', fontWeight: 700, fontSize: 13 }}>⚑</span>
                    : <span style={{ color: '#d1d5db' }}>—</span>
                  }
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
