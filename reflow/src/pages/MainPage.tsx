import React, { useState } from 'react';
import { ScenarioDto } from '@shared/types';
import { useScenarios } from '../hooks/useScenarios';
import { useScenarioPreview } from '../hooks/useScenarioPreview';
import { useReflow } from '../hooks/useReflow';
import { ScenarioSelector } from '../components/ScenarioSelector';
import { ScenarioInfoCard } from '../components/ScenarioInfoCard';
import { TradeOrdersPanel } from '../components/TradeOrdersPanel';
import { ChannelInfoPanel } from '../components/ChannelInfoPanel';
import { TasksOverview } from '../components/TasksOverview';
import { GanttChart } from '../components/GanttChart';
import { ChangesPanel } from '../components/ChangesPanel';
import { MetricsBadges } from '../components/MetricsBadges';
import { ErrorBanner } from '../components/ErrorBanner';

export function MainPage() {
  const { scenarios, loading: scenariosLoading, error: scenariosError } = useScenarios();
  const [selectedScenario, setSelectedScenario] = useState<ScenarioDto | null>(null);
  const { preview, loading: previewLoading, error: previewError } = useScenarioPreview(selectedScenario);
  const { result, loading: reflowLoading, error: reflowError, run, reset } = useReflow();
  const [activeTab, setActiveTab] = useState<'gantt' | 'changes'>('gantt');

  const error = scenariosError ?? previewError ?? reflowError;

  const channelNames: Record<string, string> = {};
  if (preview) {
    for (const ch of preview.channels) channelNames[ch.docId] = ch.data.name;
  }

  function handleScenarioSelect(scenarioId: string) {
    const s = scenarios.find((sc) => sc.id === scenarioId) ?? null;
    setSelectedScenario(s);
    reset();
    setActiveTab('gantt');
  }

  function handleRun(scenarioId: string) {
    run(scenarioId);
    setActiveTab('gantt');
  }

  const ganttTasks   = result ? result.updatedTasks : (preview?.tasks ?? []);
  const ganttChannels = preview?.channels ?? [];
  const ganttChanges = result ? result.changes : [];

  const ready = preview && !previewLoading && !reflowLoading;

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', background: '#f9fafb' }}>
      {/* ── Header ── */}
      <header style={{
        background: '#1e40af', color: '#fff',
        padding: '14px 32px', display: 'flex', alignItems: 'center', gap: 16,
      }}>
        <span style={{ fontSize: 20, fontWeight: 700 }}>Reflow</span>
        <span style={{ opacity: 0.7, fontSize: 13 }}>Settlement Schedule Optimizer</span>
        {result && (
          <span style={{
            marginLeft: 'auto', background: '#1d4ed8',
            border: '1px solid #3b82f6', borderRadius: 6,
            padding: '3px 10px', fontSize: 12, fontWeight: 600,
          }}>
            Showing post-reflow schedule
          </span>
        )}
      </header>

      <main style={{ padding: '24px 32px', maxWidth: 1400, margin: '0 auto' }}>

        {/* ── Scenario selector ── */}
        <section style={{
          background: '#fff', border: '1px solid #e5e7eb',
          borderRadius: 8, padding: '16px 20px', marginBottom: 20,
        }}>
          {scenariosLoading
            ? <span style={{ color: '#6b7280' }}>Loading scenarios…</span>
            : <ScenarioSelector
                scenarios={scenarios}
                loading={scenariosLoading}
                running={reflowLoading}
                onSelect={handleScenarioSelect}
                onRun={handleRun}
              />
          }
        </section>

        {error && <div style={{ marginBottom: 20 }}><ErrorBanner message={error} /></div>}

        {(previewLoading || reflowLoading) && (
          <div style={{ textAlign: 'center', padding: 40, color: '#6b7280' }}>
            {previewLoading ? 'Loading scenario…' : 'Running reflow…'}
          </div>
        )}

        {/* ══════════════════════════════════════════
            CONTEXT PANEL — visible as soon as a
            scenario is selected (before + after reflow)
        ══════════════════════════════════════════ */}
        {ready && selectedScenario && (
          <>
            {/* 1 — Scenario description */}
            <ScenarioInfoCard scenario={selectedScenario} />

            {/* 2 — Trade orders + Channel constraints side by side */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <TradeOrdersPanel tradeOrders={preview.tradeOrders} />
              <ChannelInfoPanel channels={preview.channels} />
            </div>

            {/* 3 — Task pipeline table */}
            <TasksOverview tasks={preview.tasks} channels={preview.channels} />

            {/* 4 — Metrics (only after reflow) */}
            {result && (
              <section style={{ marginBottom: 16 }}>
                <MetricsBadges metrics={result.metrics} channelNames={channelNames} />
              </section>
            )}

            {/* ── Gantt / Changes tabs ── */}
            {ganttTasks.length > 0 && (
              <>
                <div style={{ borderBottom: '2px solid #e5e7eb', display: 'flex' }}>
                  <button onClick={() => setActiveTab('gantt')} style={tabStyle(activeTab === 'gantt')}>
                    {result ? 'Post-reflow Gantt' : 'Schedule (pre-reflow)'}
                  </button>
                  {result && (
                    <button onClick={() => setActiveTab('changes')} style={tabStyle(activeTab === 'changes')}>
                      Changes ({result.changes.length})
                    </button>
                  )}
                </div>
                <section style={{
                  background: '#fff', border: '1px solid #e5e7eb',
                  borderTop: 'none', borderRadius: '0 0 8px 8px', padding: '16px',
                }}>
                  {activeTab === 'gantt' ? (
                    <>
                      {result && (
                        <p style={{ margin: '0 0 10px', fontSize: 13, color: '#6b7280' }}>
                          Amber bars = rescheduled tasks
                        </p>
                      )}
                      <GanttChart tasks={ganttTasks} channels={ganttChannels} changes={ganttChanges} />
                    </>
                  ) : (
                    <ChangesPanel changes={result!.changes} />
                  )}
                </section>
              </>
            )}
          </>
        )}

        {/* ── Empty state ── */}
        {!selectedScenario && !scenariosLoading && (
          <div style={{ textAlign: 'center', padding: 60, color: '#9ca3af' }}>
            Select a scenario above to see its schedule
          </div>
        )}
      </main>
    </div>
  );
}

function tabStyle(active: boolean): React.CSSProperties {
  return {
    padding: '8px 20px', border: 'none', background: 'none',
    fontWeight: active ? 700 : 400,
    borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
    color: active ? '#2563eb' : '#6b7280',
    cursor: 'pointer', marginBottom: -2,
  };
}
