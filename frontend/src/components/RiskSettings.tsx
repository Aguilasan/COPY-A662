import type { Account } from '../types';

interface Props {
  accounts: Account[];
  onUpdateSettings: (accountId: string, settings: any) => void;
}

export default function RiskSettings({ accounts, onUpdateSettings }: Props) {
  return (
    <div className="bg-panel border border-slate-700/50 rounded-xl p-5 shadow-lg shadow-black/20">
      <h2 className="text-sm font-semibold text-slate-300 mb-5 tracking-wider uppercase border-b border-slate-700/50 pb-3">Risk Management</h2>
      
      <div className="space-y-4">
        {accounts.map(acc => (
          <div key={acc.id} className={`flex flex-col space-y-3 p-4 border rounded-xl transition-colors duration-200 ${acc.settings?.isActive ? 'border-primary/30 bg-primary/5' : 'border-slate-700/50 bg-slate-800/30'}`}>
            <div className="flex justify-between items-center border-b border-slate-700/30 pb-3">
              <div className="flex items-center space-x-3">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input 
                    type="checkbox" 
                    className="sr-only peer" 
                    checked={acc.settings?.isActive || false}
                    onChange={(e) => onUpdateSettings(acc.id, { isActive: e.target.checked })}
                  />
                  <div className="w-14 h-7 bg-slate-700/80 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary shadow-inner"></div>
                </label>
                <span className={`font-semibold text-sm ${acc.settings?.isActive ? 'text-slate-200' : 'text-slate-500'}`}>{acc.name}</span>
              </div>
              
              <select 
                className="bg-slate-900 border border-slate-700 text-xs p-1.5 rounded-lg text-slate-300 focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 transition-colors cursor-pointer"
                value={acc.settings?.riskOption || 'CLONE'}
                onChange={(e) => onUpdateSettings(acc.id, { riskOption: e.target.value as any })}
                disabled={!acc.settings?.isActive}
              >
                <option value="CLONE">A: CLONE LOT</option>
                <option value="AUTO">B: AUTO CALCULATE</option>
              </select>
            </div>
            
            {acc.settings.riskOption === 'AUTO' && (
              <div className="flex items-center justify-between text-sm pl-4 border-l-2 border-slate-700/50 pt-1 pb-1">
                <span className="text-slate-400">Ratio (Esclava : Maestra):</span>
                <div className="flex items-center">
                  <select 
                    className="bg-slate-900 border border-slate-700 w-24 p-1.5 rounded-lg text-right text-slate-300 focus:outline-none focus:ring-1 focus:ring-primary transition-colors cursor-pointer"
                    value={acc.settings.ratio || 1}
                    onChange={(e) => onUpdateSettings(acc.id, { ratio: Number(e.target.value) })}
                  >
                    <option value={0.5}>1:2 (0.5x)</option>
                    <option value={1}>1:1 (1.0x)</option>
                    <option value={2}>2:1 (2.0x)</option>
                    <option value={3}>3:1 (3.0x)</option>
                    <option value={4}>4:1 (4.0x)</option>
                    <option value={5}>5:1 (5.0x)</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
