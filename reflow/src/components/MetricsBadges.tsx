import React from 'react';
import { ReflowMetricsDto } from '@shared/types';

interface Props {
  metrics: ReflowMetricsDto;
  channelNames: Record<string, string>; // channelId → human name
}

function Badge({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{
      background: color,
      border: '1px solid #e5e7eb',
      borderRadius: 8,
      padding: '10px 18px',
      minWidth: 130,
      textAlign: 'center',
    }}>
      <div style={{ fontSize: 11, color: '#6b7280', textTransform: 'uppercase', letterSpacing: 1 }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 700, color: '#1f2937', marginTop: 2 }}>{value}</div>
    </div>
  );
}

export function MetricsBadges({ metrics, channelNames }: Props) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
      <Badge label="Total Delay" value={`${metrics.totalDelayMinutes} min`} color="#eff6ff" />
      <Badge label="Tasks Affected" value={String(metrics.tasksAffected)} color="#f0fdf4" />
      <Badge
        label="SLA Breaches"
        value={String(metrics.slaBreaches.length)}
        color={metrics.slaBreaches.length > 0 ? '#fef2f2' : '#f0fdf4'}
      />
      {Object.entries(metrics.channelUtilization).map(([channelId, util]) => (
        <Badge
          key={channelId}
          label={`${channelNames[channelId] ?? channelId} utilization`}
          value={`${Math.round(util)}%`}
          color="#fafafa"
        />
      ))}
    </div>
  );
}
