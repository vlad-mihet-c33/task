import React, { useState } from 'react';
import { ScenarioDto } from '@shared/types';

interface Props {
  scenarios: ScenarioDto[];
  loading: boolean;
  running: boolean;
  onSelect: (scenarioId: string) => void;
  onRun: (scenarioId: string) => void;
}

export function ScenarioSelector({ scenarios, loading, running, onSelect, onRun }: Props) {
  const [selected, setSelected] = useState<string>('');

  function handleChange(id: string) {
    setSelected(id);
    if (id) onSelect(id);
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <label style={{ fontWeight: 600 }} htmlFor="scenario-select">Scenario</label>
      <select
        id="scenario-select"
        value={selected}
        onChange={(e) => handleChange(e.target.value)}
        disabled={loading}
        style={{ padding: '6px 10px', borderRadius: 4, border: '1px solid #d1d5db', minWidth: 280 }}
      >
        <option value="">— select a scenario —</option>
        {scenarios.map((s) => (
          <option key={s.id} value={s.id}>{s.name}</option>
        ))}
      </select>
      <button
        onClick={() => selected && onRun(selected)}
        disabled={!selected || running}
        style={{
          padding: '6px 18px',
          borderRadius: 4,
          border: 'none',
          background: selected && !running ? '#2563eb' : '#93c5fd',
          color: '#fff',
          fontWeight: 600,
          cursor: selected && !running ? 'pointer' : 'not-allowed',
        }}
      >
        {running ? 'Running…' : 'Run Reflow'}
      </button>
    </div>
  );
}
