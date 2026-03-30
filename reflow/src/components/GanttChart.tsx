import React, { useState } from 'react';
import { Gantt, Task, ViewMode } from 'gantt-task-react';
import 'gantt-task-react/dist/index.css';
import { SettlementTaskDto, SettlementChannelDto, TaskChangeDto } from '@shared/types';

interface Props {
  tasks: SettlementTaskDto[];
  channels: SettlementChannelDto[];
  changes: TaskChangeDto[];
}

const CHANNEL_COLORS = [
  '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4',
];

export function GanttChart({ tasks, channels, changes }: Props) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const changedIds = new Set(changes.map((c) => c.taskId));

  // Build channel → colour map
  const channelColor = new Map<string, string>(
    channels.map((ch, i) => [ch.docId, CHANNEL_COLORS[i % CHANNEL_COLORS.length]]),
  );

  const ganttTasks: Task[] = [];

  for (const channel of channels) {
    const channelTasks = tasks.filter((t) => t.data.settlementChannelId === channel.docId);
    if (channelTasks.length === 0) continue;

    const starts = channelTasks.map((t) => new Date(t.data.startDate).getTime());
    const ends   = channelTasks.map((t) => new Date(t.data.endDate).getTime());
    const color  = channelColor.get(channel.docId) ?? '#6b7280';

    // Project row (channel header)
    ganttTasks.push({
      id: channel.docId,
      type: 'project',
      name: channel.data.name,
      start: new Date(Math.min(...starts)),
      end:   new Date(Math.max(...ends)),
      progress: 100,
      hideChildren: collapsed.has(channel.docId),
      styles: { backgroundColor: color, progressColor: color },
    });

    // Task rows
    for (const t of channelTasks) {
      const isChanged = changedIds.has(t.docId);
      ganttTasks.push({
        id: t.docId,
        type: 'task',
        name: t.data.taskReference,
        start: new Date(t.data.startDate),
        end:   new Date(t.data.endDate),
        progress: 100,
        project: channel.docId,
        dependencies: t.data.dependsOnTaskIds,
        styles: {
          backgroundColor: isChanged ? '#fbbf24' : color,
          backgroundSelectedColor: isChanged ? '#f59e0b' : color,
          progressColor: isChanged ? '#fbbf24' : color,
        },
      });
    }
  }

  if (ganttTasks.length === 0) {
    return <p style={{ color: '#6b7280' }}>No tasks to display.</p>;
  }

  function handleExpanderClick(task: Task) {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(task.id)) next.delete(task.id);
      else next.add(task.id);
      return next;
    });
  }

  return (
    <div style={{ overflowX: 'auto' }}>
      <Gantt
        tasks={ganttTasks}
        viewMode={ViewMode.Hour}
        listCellWidth="180px"
        columnWidth={40}
        ganttHeight={Math.min(480, ganttTasks.length * 40 + 60)}
        onExpanderClick={handleExpanderClick}
      />
    </div>
  );
}
