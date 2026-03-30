import React from 'react';
import { ScenarioDto } from '@shared/types';

interface Props {
  scenario: ScenarioDto;
}

export function ScenarioInfoCard({ scenario }: Props) {
  return (
    <div style={{
      background: '#eff6ff',
      border: '1.5px solid #bfdbfe',
      borderRadius: 8,
      padding: '14px 20px',
      marginBottom: 16,
    }}>
      <div style={{ fontSize: 16, fontWeight: 700, color: '#1e40af', marginBottom: 6 }}>
        {scenario.name}
      </div>
      <div style={{ fontSize: 13, color: '#374151', lineHeight: 1.6 }}>
        {scenario.description}
      </div>
    </div>
  );
}
