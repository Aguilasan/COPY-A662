import { useState, useEffect } from 'react';
import type { Account, AccountSettings, Squadron } from '../types';
import { EyeOff, Eye } from 'lucide-react';

interface Props {
  account: Account;
  onUpdateSettings: (accountId: string, settings: Partial<AccountSettings>) => void;
  onToggleHide: (accountId: string) => void;
  isHidden: boolean;
  squadrons: Squadron[];
  onAssignSquadron: (accountId: string, squadronId: string) => void;
  onFlattenAccount: (accountId: string) => void;
}

export default function AccountCard({ account, onUpdateSettings, onToggleHide, isHidden, squadrons, onAssignSquadron, onFlattenAccount }: Props) {
  const [balanceHistory, setBalanceHistory] = useState<number[]>([]);

  useEffect(() => {
    setBalanceHistory(prev => {
      if (prev.length === 0 || prev[prev.length - 1] !== account.balance) {
        return [...prev, account.balance].slice(-20);
      }
      return prev;
    });
  }, [account.balance]);

  const getCompanyInfo = (name: string) => {
    const upper = name.toUpperCase();
    if (upper.includes('APEX')) return { name: 'APEX', badgeClass: 'bg-[#FFD700] text-black' };
    if (upper.includes('TOPSTEP')) return { name: 'TOPSTEP', badgeClass: 'bg-[#00FFFF] text-black' };
    if (upper.includes('SIM')) return { name: 'SIM', badgeClass: 'bg-slate-300 text-black' };
    return { name: 'PROP', badgeClass: 'bg-[#FF00FF] text-black' };
  };

  const company = getCompanyInfo(account.name);
  const isActive = account.settings?.isActive || false;
  
  // Power Gauge Calculation
  let activeBlocks = 0;
  let blockColor = 'bg-[#00FFFF] shadow-[0_0_5px_#00FFFF]';
  
  if (account.settings?.riskOption === 'CLONE') {
    activeBlocks = 2;
    blockColor = 'bg-slate-400';
  } else {
    const r = account.settings?.ratio || 1;
    if (r <= 0.5) { activeBlocks = 2; }
    else if (r === 1) { activeBlocks = 4; }
    else if (r > 1) { activeBlocks = 4; blockColor = 'bg-[#FF00FF] shadow-[0_0_5px_#FF00FF]'; }
  }

  // Sparkline Calculation
  const maxBalance = Math.max(...balanceHistory, account.balance + 1);
  const minBalance = Math.min(...balanceHistory, account.balance - 1);
  const range = maxBalance - minBalance;
  const sparklinePoints = balanceHistory.map((bal, i) => {
    const x = (i / Math.max(1, balanceHistory.length - 1)) * 100;
    const y = 100 - ((bal - minBalance) / range) * 100;
    return `${x},${y}`;
  }).join(' ');
  
  const isCombatMode = (account.positionSize || 0) > 0;
  
  return (
    <div className={`relative h-[260px] transition-all duration-300 group ${isHidden ? 'opacity-40 grayscale hover:opacity-100 hover:grayscale-0' : 'hover:scale-[1.01]'}`}>
      
      {/* GLOW EFFECT & CLIP-PATH BORDER WRAPPER (NERV AESTHETIC) */}
      <div 
        className={`absolute inset-0 [clip-path:polygon(16px_0,100%_0,100%_calc(100%-16px),calc(100%-16px)_100%,0_100%,0_16px)] transition-all duration-300
        ${isActive ? 
          (isCombatMode 
            ? 'bg-[#FF3300] shadow-[0_0_20px_rgba(255,51,0,0.8)] z-0' 
            : 'bg-[#FF00FF] shadow-[0_0_15px_rgba(255,0,255,0.4)] z-0') 
          : 'bg-white/20 group-hover:bg-[#00FFFF]/50 z-0'}
        p-[1px]
        `}
      >
        {/* INNER CONTENT CONTAINER */}
        <div className={`h-full w-full bg-[#0B0F19]/90 backdrop-blur-md flex flex-col justify-between p-5 relative [clip-path:polygon(15px_0,100%_0,100%_calc(100%-15px),calc(100%-15px)_100%,0_100%,0_15px)] ${isActive && isCombatMode ? 'shadow-[inset_0_0_20px_rgba(255,0,0,0.3)] animate-pulse' : ''}`}>
          
          {/* HEADER SECTION */}
          <div className="flex justify-between items-start z-10 relative">
            <div className="flex flex-col max-w-[60%]">
              <div className="flex items-center space-x-2">
                <h2 className="text-sm font-bold text-slate-200 truncate font-mono uppercase tracking-widest z-10 relative drop-shadow-md" title={account.name}>
                  {account.name}
                </h2>
              </div>
            </div>
            
            {/* TACTICAL BADGE */}
            <div className="absolute top-0 right-0 flex flex-col items-end space-y-1.5 z-20">
              <div className={`px-3 py-1 font-bold text-[10px] tracking-widest uppercase ${company.badgeClass} [clip-path:polygon(0_0,100%_0,100%_100%,10px_100%)]`}>
                {company.name}
              </div>
            </div>

            <div className="flex items-center space-x-3 mt-1">
              {account.status === 'CONNECTED' ? (
                <span className="flex items-center text-[9px] text-[#00FFFF] font-bold tracking-widest uppercase">
                   <span className="w-1.5 h-1.5 rounded-none bg-[#00FFFF] mr-1.5 shadow-[0_0_8px_#00FFFF]"></span> ONLINE
                </span>
              ) : (
                <span className="flex items-center text-[9px] text-danger font-bold tracking-widest uppercase">
                   <span className="w-1.5 h-1.5 rounded-none bg-danger mr-1.5"></span> OFFLINE
                </span>
              )}
              <button 
                onClick={() => onToggleHide(account.id)} 
                className="text-slate-500 hover:text-white transition-colors" 
                title={isHidden ? 'Restaurar Cuenta' : 'Ocultar Cuenta'}
              >
                {isHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          </div>
          
          {/* BODY SECTION (Balance & Sparkline) */}
          <div className="flex flex-col justify-center items-center flex-1 relative mt-2">
            
            {/* SPARKLINE SVG BACKGROUND */}
            <div className="absolute inset-0 flex items-center justify-center opacity-30 group-hover:opacity-50 transition-opacity duration-300 pointer-events-none">
               <svg viewBox="0 -10 100 120" preserveAspectRatio="none" className="w-full h-[60px]">
                  <polyline 
                    fill="none" 
                    stroke={isActive ? "#FF00FF" : "#555"} 
                    className="transition-all duration-300 group-hover:stroke-[3px]"
                    strokeWidth="1.5" 
                    points={sparklinePoints} 
                    strokeLinejoin="miter"
                    strokeLinecap="square"
                  />
               </svg>
            </div>

            <div className="z-10 flex flex-col items-center">
              <p className="text-[2.4rem] leading-none font-mono font-[800] tracking-tighter text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.2)]">
                ${account.balance.toLocaleString('en-US', { minimumFractionDigits: 2 })}
              </p>
              
              {/* REALIZED PnL */}
              <div className="flex flex-col items-center mt-2">
                <p className={`text-xs font-mono font-bold tracking-wider ${!account.realizedPnL ? 'text-slate-500' : account.realizedPnL >= 0 ? 'text-[#39FF14]' : 'text-[#FF0055]'}`}>
                    REALIZED: {account.realizedPnL === 0 || !account.realizedPnL ? '$0.00' : `${account.realizedPnL > 0 ? '+' : '-'}$${Math.abs(account.realizedPnL).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
                </p>
              </div>
            </div>
          </div>

          {/* COMBAT ZONE (Inserted Dynamically - NERV Override) */}
          {isCombatMode && account.averagePrice && account.averagePrice > 0 && (
            <div className="w-full bg-[#050505]/90 border-y border-[#FF3300]/50 py-1.5 px-2 flex justify-between items-center z-10 mt-2 mb-1 shadow-[0_0_10px_rgba(255,51,0,0.2)]">
               <div className="flex items-center space-x-1.5 overflow-hidden">
                 <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 text-black [clip-path:polygon(3px_0,100%_0,calc(100%-3px)_100%,0_100%)] ${account.marketPos === 'LONG' ? 'bg-[#00FFFF] shadow-[0_0_5px_#00FFFF]' : 'bg-[#FF3300] shadow-[0_0_5px_#FF3300]'}`}>
                   {account.marketPos}
                 </span>
                 <span className="text-[10px] font-mono font-bold text-[#00FFFF] tracking-widest whitespace-nowrap">
                   ENTRY: {account.averagePrice.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                 </span>
                 <span className="text-[8px] px-1 py-0.5 bg-[#FF3300] text-white font-bold tracking-widest uppercase shadow-[0_0_5px_#FF3300] whitespace-nowrap [clip-path:polygon(3px_0,100%_0,calc(100%-3px)_100%,0_100%)] hidden md:inline-block">
                    ⚠️ POS: {account.positionSize}
                 </span>
               </div>
               
               {/* EJECT BUTTON */}
               <button 
                 onClick={() => {
                    onFlattenAccount(account.id);
                    onUpdateSettings(account.id, { isActive: false });
                 }}
                 className="bg-[#FF0033] hover:bg-[#FF3300] text-white text-[10px] font-mono font-bold tracking-widest px-3 py-1 border border-[#FF9900] shadow-[0_0_10px_rgba(255,0,51,0.6)] hover:shadow-[0_0_20px_rgba(255,51,0,1)] transition-all [clip-path:polygon(6px_0,100%_0,calc(100%-6px)_100%,0_100%)] relative overflow-hidden group/eject flex items-center"
               >
                 <div className="absolute inset-0 bg-[linear-gradient(45deg,transparent_25%,rgba(255,255,255,0.2)_50%,transparent_75%)] bg-[length:250%_250%,100%_100%] animate-[bg-pan_2s_linear_infinite] pointer-events-none"></div>
                 <span className="relative z-10 text-white drop-shadow-md">EJECT</span>
               </button>
            </div>
          )}

          {/* FOOTER SECTION (Mecha Controls) */}
          <div className="pt-2 flex justify-between gap-1 w-full mt-auto z-10 border-t border-white/5 items-end">
            
            {/* CYBERPUNK SWITCH */}
            <label className={`relative flex items-center justify-center cursor-pointer w-[32%] h-8 transition-all duration-150 ease-out border rounded-sm ${isActive ? 'bg-black border-[#FF00FF]/50 text-[#FF00FF]' : 'bg-gray-800 border-white/10 hover:bg-gray-700 text-slate-500'}`}>
              <input 
                type="checkbox" 
                className="sr-only peer" 
                checked={isActive}
                onChange={(e) => onUpdateSettings(account.id, { isActive: e.target.checked })}
                disabled={isHidden}
              />
              <div className="relative w-6 h-3 bg-gray-600 rounded-sm mr-1.5 peer-checked:bg-gray-900 border border-gray-500 peer-checked:border-[#FF00FF]/50 transition-all duration-150 ease-out overflow-hidden">
                 <div className={`absolute top-[1px] left-[1px] w-2 h-2 bg-gray-400 rounded-sm transition-all duration-150 ease-out ${isActive ? 'translate-x-[12px] bg-[#FF00FF] shadow-[0_0_10px_#FF00FF]' : ''}`}></div>
              </div>
              <span className="text-[9px] font-bold tracking-widest uppercase font-mono">
                {isActive ? 'ON' : 'OFF'}
              </span>
            </label>
            
            {/* TACTICAL SELECTOR */}
            <div className="w-[32%] flex flex-col items-center">
              <div className="flex space-x-[2px] mb-1">
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className={`w-2 h-[3px] ${i < activeBlocks ? blockColor : 'bg-white/10'}`}></div>
                ))}
              </div>
              <div className="relative w-full">
                <select 
                  className={`w-full h-8 px-1 border text-[9px] font-bold tracking-widest outline-none cursor-pointer transition-all duration-150 appearance-none font-mono rounded-sm text-center ${isActive ? 'bg-black/50 border-[#FF00FF]/30 text-white hover:border-[#FF00FF]/80 focus:border-[#FF00FF]' : 'bg-black/50 border-white/10 text-slate-400 hover:border-[#00FFFF]/50 focus:border-[#00FFFF]/80'}`}
                  value={account.settings?.riskOption === 'CLONE' ? 'CLONE' : account.settings?.ratio || 1}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === 'CLONE') {
                      onUpdateSettings(account.id, { riskOption: 'CLONE' });
                    } else {
                      onUpdateSettings(account.id, { riskOption: 'AUTO', ratio: Number(val) });
                    }
                  }}
                  disabled={!isActive || isHidden}
                >
                  <option value="CLONE">CLONE</option>
                  <option value="0.5">1:2</option>
                  <option value="1">1:1</option>
                  <option value="2">2:1</option>
                  <option value="3">3:1</option>
                </select>
              </div>
            </div>

            {/* SQUADRON SELECTOR */}
            <div className="w-[32%] flex flex-col items-center">
              <div className="h-[3px] mb-1"></div> {/* Spacer for alignment */}
              <select 
                className="w-full h-8 px-1 border border-white/10 text-[9px] font-mono text-slate-400 bg-black/80 focus:outline-none focus:border-[#00FFFF] hover:border-white/30 cursor-pointer appearance-none rounded-sm text-center"
                value={squadrons.find(sq => sq.accounts.includes(account.id))?.id || ""}
                onChange={(e) => onAssignSquadron(account.id, e.target.value)}
              >
                <option value="">NO SQUAD</option>
                {squadrons.map(sq => (
                  <option key={sq.id} value={sq.id}>{sq.name}</option>
                ))}
              </select>
            </div>
            
          </div>
        </div>
      </div>
    </div>
  );
}
