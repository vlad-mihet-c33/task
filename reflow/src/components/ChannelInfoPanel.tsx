import React from 'react';
import { SettlementChannelDto, DayOfWeek } from '@shared/types';

interface Props {
  channels: SettlementChannelDto[];
}

const DAY_NAMES: Record<DayOfWeek, string> = {
  [DayOfWeek.SUNDAY]:    'Sun',
  [DayOfWeek.MONDAY]:    'Mon',
  [DayOfWeek.TUESDAY]:   'Tue',
  [DayOfWeek.WEDNESDAY]: 'Wed',
  [DayOfWeek.THURSDAY]:  'Thu',
  [DayOfWeek.FRIDAY]:    'Fri',
  [DayOfWeek.SATURDAY]:  'Sat',
};

const CHANNEL_ACCENT: Record<string, string> = {
  SWIFT:   '#1d4ed8',
  TARGET2: '#059669',
  FedWire: '#b45309',
};

function pad(n: number) {
  return String(n).padStart(2, '0');
}

function formatHour(h: number) {
  return `${pad(h)}:00`;
}

function formatDate(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

// Collapse consecutive days with same hours into a range, e.g. "Mon–Fri 08:00–18:00"
function summariseHours(channel: SettlementChannelDto): string {
  const hours = [...channel.data.operatingHours].sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  if (hours.length === 0) return 'No operating hours defined';

  const first = hours[0];
  const last  = hours[hours.length - 1];
  const sameTime = hours.every(h => h.startHour === first.startHour && h.endHour === first.endHour);

  if (sameTime) {
    const dayRange = hours.length === 1
      ? DAY_NAMES[first.dayOfWeek]
      : `${DAY_NAMES[first.dayOfWeek]}–${DAY_NAMES[last.dayOfWeek]}`;
    return `${dayRange}  ${formatHour(first.startHour)} – ${formatHour(first.endHour)} UTC`;
  }

  return hours.map(h => `${DAY_NAMES[h.dayOfWeek]} ${formatHour(h.startHour)}–${formatHour(h.endHour)}`).join(', ');
}

export function ChannelInfoPanel({ channels }: Props) {
  if (channels.length === 0) return null;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20 }}>
      {channels.map((ch) => {
        const accent = CHANNEL_ACCENT[ch.data.name] ?? '#6b7280';
        const blackouts = ch.data.blackoutWindows;

        return (
          <div key={ch.docId} style={{
            border: `1.5px solid ${accent}`,
            borderRadius: 8,
            padding: '10px 14px',
            minWidth: 220,
            background: '#fff',
            flex: '1 1 200px',
          }}>
            {/* Channel name */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <span style={{
                width: 10, height: 10, borderRadius: '50%',
                background: accent, flexShrink: 0,
              }} />
              <span style={{ fontWeight: 700, fontSize: 14, color: accent }}>{ch.data.name}</span>
            </div>

            {/* Operating hours */}
            <div style={{ fontSize: 12, color: '#374151', marginBottom: 4 }}>
              <span style={{ color: '#6b7280', marginRight: 4 }}>Hours</span>
              {summariseHours(ch)}
            </div>

            {/* Blackout windows */}
            {blackouts.length === 0 ? (
              <div style={{ fontSize: 12, color: '#9ca3af' }}>No blackout windows</div>
            ) : (
              <div>
                <div style={{ fontSize: 11, color: '#6b7280', marginBottom: 2 }}>Blackout windows</div>
                {blackouts.map((bw) => (
                  <div key={bw.id} style={{
                    fontSize: 12,
                    background: '#fef2f2',
                    border: '1px solid #fecaca',
                    borderRadius: 4,
                    padding: '3px 7px',
                    marginBottom: 3,
                    color: '#b91c1c',
                  }}>
                    {formatDate(bw.startDate)} – {formatDate(bw.endDate)}
                    {bw.reason && (
                      <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 1 }}>{bw.reason}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
