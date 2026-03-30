import React from 'react';
import { TaskChangeDto, ChangeReason } from '@shared/types';

interface Props {
  changes: TaskChangeDto[];
}

const REASON_LABELS: Record<ChangeReason, string> = {
  [ChangeReason.DEPENDENCY_DELAYED]:      'Dependency delayed',
  [ChangeReason.CHANNEL_CONFLICT]:        'Channel conflict',
  [ChangeReason.OUTSIDE_OPERATING_HOURS]: 'Outside operating hours',
  [ChangeReason.BLACKOUT_WINDOW]:         'Blackout window',
  [ChangeReason.PREP_TIME]:               'Prep time',
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-GB', {
    month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'UTC',
  });
}

export function ChangesPanel({ changes }: Props) {
  if (changes.length === 0) {
    return <p style={{ color: '#6b7280' }}>No tasks were rescheduled.</p>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {changes.map((c) => (
        <div key={c.taskId} style={{
          border: '1px solid #e5e7eb',
          borderRadius: 6,
          padding: '10px 14px',
          background: '#fff',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <span style={{ fontWeight: 600, fontSize: 14 }}>{c.taskReference}</span>
            <span style={{ fontSize: 13, color: c.delayMinutes > 0 ? '#b91c1c' : '#15803d', fontWeight: 500 }}>
              {c.delayMinutes > 0 ? `+${c.delayMinutes} min` : `${c.delayMinutes} min`}
            </span>
          </div>
          <div style={{ fontSize: 12, color: '#6b7280', marginTop: 2 }}>
            {formatDate(c.originalStartDate)} → {formatDate(c.newStartDate)}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
            {c.reasons.map((r) => (
              <span key={r} style={{
                fontSize: 11,
                background: '#eff6ff',
                color: '#1d4ed8',
                borderRadius: 12,
                padding: '2px 8px',
                fontWeight: 500,
              }}>
                {REASON_LABELS[r] ?? r}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
