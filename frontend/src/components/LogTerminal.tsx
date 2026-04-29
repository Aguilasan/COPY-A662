import type { LogEntry } from '../types';
import { Terminal } from 'lucide-react';

interface Props {
  logs: LogEntry[];
}

export default function LogTerminal({ logs }: Props) {
  return (
    <div className="bg-panel border border-slate-700/50 rounded-xl p-5 flex flex-col h-[300px] shadow-lg shadow-black/20">
      <div className="flex items-center space-x-2 border-b border-slate-700/50 pb-3 mb-3">
        <Terminal className="w-5 h-5 text-slate-400" />
        <h2 className="text-sm font-semibold text-slate-300 tracking-wider uppercase">Execution Log</h2>
      </div>
      
      <div className="flex-1 overflow-y-auto space-y-1 text-xs font-mono">
        {logs.map(log => {
          const time = new Date(log.timestamp).toLocaleTimeString('en-US', { hour12: false, fractionalSecondDigits: 3 });
          let color = 'text-slate-300';
          if (log.type === 'EXECUTION') color = 'text-primary';
          if (log.type === 'ERROR') color = 'text-danger';
          if (log.type === 'INFO') color = 'text-blue-400';

          return (
            <div key={log.id} className="flex space-x-3 hover:bg-slate-800/50 px-2 py-0.5 rounded transition-colors">
              <span className="text-slate-500 shrink-0">[{time}]</span>
              <span className={color}>{log.message}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
