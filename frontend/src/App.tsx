import { useEffect, useState, useRef } from 'react';
import Header from './components/Header';
import AccountCard from './components/AccountCard';
import type { AppState, AccountSettings, Account, Squadron } from './types';

type FilterType = 'ACTIVE' | 'INACTIVE' | 'ALL' | 'ARCHIVED';
type SortType = 'alphabetical' | 'balance_desc' | 'balance_asc' | 'company';

export default function Dashboard() {
  const [state, setState] = useState<AppState | null>(null);
  const [connected, setConnected] = useState(false);
  const [filter, setFilter] = useState<FilterType>('ACTIVE');
  const [sortOrder, setSortOrder] = useState<SortType>('alphabetical');
  const [hiddenAccounts, setHiddenAccounts] = useState<string[]>(() => {
    try { 
      const parsed = JSON.parse(localStorage.getItem('copyA662_hiddenAccounts') || '[]'); 
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });
  const [squadrons, setSquadrons] = useState<Squadron[]>(() => {
    try { 
      const parsed = JSON.parse(localStorage.getItem('copyA662_squadrons') || '[]'); 
      return Array.isArray(parsed) ? parsed : [];
    } catch { return []; }
  });
  const [pnlOffset, setPnlOffset] = useState(() => Number(localStorage.getItem('copyA662_pnlOffset')) || 0);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(() => {
    return localStorage.getItem('copyA662_lastSyncTime');
  });
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    localStorage.setItem('copyA662_hiddenAccounts', JSON.stringify(hiddenAccounts));
  }, [hiddenAccounts]);

  useEffect(() => {
    localStorage.setItem('copyA662_squadrons', JSON.stringify(squadrons));
  }, [squadrons]);



  useEffect(() => {
    if (lastSyncTime) localStorage.setItem('copyA662_lastSyncTime', lastSyncTime);
  }, [lastSyncTime]);

  useEffect(() => {
    const connect = () => {
      const ws = new WebSocket('ws://localhost:3000');
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      
      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'STATE_UPDATE') {
            setState(message.payload);
          }
        } catch (err) {
          console.error("Error parsing WS data", err);
        }
      };

      ws.onclose = () => {
        setConnected(false);
        setTimeout(connect, 3000);
      };
      
      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const handleUpdateSettings = (accountId: string, settings: Partial<AccountSettings>) => {
    const acc = state?.accounts.find(a => a.id === accountId);
    if (!acc) return;
    
    const mergedSettings = { ...acc.settings, ...settings };

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'UI_COMMAND',
        payload: { 
          action: 'UPDATE_CONFIG', 
          account: accountId, 
          isActive: mergedSettings.isActive,
          riskOption: mergedSettings.riskOption,
          ratio: mergedSettings.ratio
        }
      }));
    } else {
      console.error('Cannot send settings: WS offline');
    }
  };

  const handleToggleHide = (accountId: string) => {
    setHiddenAccounts(prev => 
      prev.includes(accountId) ? prev.filter(id => id !== accountId) : [...prev, accountId]
    );
  };

  const handleFlattenAccount = (accountId: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        type: 'UI_COMMAND',
        payload: { action: 'FLATTEN_ACCOUNT', accountName: accountId }
      }));
    } else {
      console.error('Cannot send flatten command: WS offline');
    }
  };

  const handleCreateSquadron = () => {
    const name = prompt("Enter Squadron Name:");
    if (name && name.trim() !== '') {
      setSquadrons(prev => [...prev, { id: Date.now().toString(), name, accounts: [] }]);
    }
  };

  const handleSyncSession = () => {
    const allAccounts = state?.accounts || [];
    const activeAccounts = allAccounts.filter(acc => acc.settings?.isActive && acc.status === 'CONNECTED');
    const rawGlobalRealized = activeAccounts.reduce((sum, acc) => sum + (acc.dailyPnL || 0), 0);
    
    setPnlOffset(rawGlobalRealized);
    localStorage.setItem('copyA662_pnlOffset', rawGlobalRealized.toString());
    setLastSyncTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  };

  const handleAssignSquadron = (accountId: string, squadronId: string) => {
    setSquadrons(prev => prev.map(sq => {
      const accountsWithout = sq.accounts.filter(id => id !== accountId);
      if (sq.id === squadronId) {
        return { ...sq, accounts: [...accountsWithout, accountId] };
      }
      return { ...sq, accounts: accountsWithout };
    }));
  };

  const handleToggleSquadron = (squadronId: string, turnOn: boolean) => {
    const squad = squadrons.find(sq => sq.id === squadronId);
    if (!squad) return;

    squad.accounts.forEach(accId => {
       const acc = state?.accounts.find(a => a.id === accId);
       if (acc) {
           handleUpdateSettings(accId, { isActive: turnOn });
       }
    });
  };

  const sortAccounts = (accounts: Account[], type: SortType): Account[] => {
    return [...accounts].sort((a, b) => {
      const aActive = a.settings?.isActive || false;
      const bActive = b.settings?.isActive || false;
      
      if (aActive && !bActive) return -1;
      if (!aActive && bActive) return 1;

      switch (type) {
        case 'alphabetical':
          return a.name.localeCompare(b.name);
        case 'balance_desc':
          return b.balance - a.balance;
        case 'balance_asc':
          return a.balance - b.balance;
        case 'company': {
          const getPrefix = (name: string) => {
            const upper = name.toUpperCase();
            if (upper.includes('APEX')) return 'APEX';
            if (upper.includes('TOPSTEP')) return 'TOPSTEP';
            if (upper.includes('SIM')) return 'SIM';
            return 'Z_PROP';
          };
          const prefixA = getPrefix(a.name);
          const prefixB = getPrefix(b.name);
          if (prefixA !== prefixB) return prefixA.localeCompare(prefixB);
          return a.name.localeCompare(b.name);
        }
        default:
          return 0;
      }
    });
  };

  const rawFiltered = state?.accounts.filter(acc => {
    // Filtro Anti-Cero: Ocultar automáticamente si el balance es <= 0
    const isHidden = hiddenAccounts.includes(acc.id) || acc.balance <= 0;
    
    if (filter === 'ARCHIVED') return isHidden;
    if (isHidden) return false;

    if (filter === 'ACTIVE') return acc.settings?.isActive && acc.status === 'CONNECTED';
    if (filter === 'INACTIVE') return !acc.settings?.isActive || acc.status !== 'CONNECTED';
    
    return true;
  }) || [];

  const displayedAccounts = sortAccounts(rawFiltered, sortOrder);

  // Fleet Radar Calculations
  const allAccounts = state?.accounts || [];
  const activeAccounts = allAccounts.filter(acc => acc.settings?.isActive && acc.status === 'CONNECTED');
  const rawGlobalRealized = activeAccounts.reduce((sum, acc) => sum + (acc.dailyPnL || 0), 0);
  const displayPnL = rawGlobalRealized - pnlOffset;
  
  const accountsInCombat = activeAccounts.filter(a => (a.positionSize || 0) > 0).length;
  const totalExposure = activeAccounts.reduce((sum, a) => sum + (a.positionSize || 0), 0);
  const totalAccountsCount = allAccounts.length;

  return (
    <div className="min-h-screen bg-background flex flex-col pb-32">
      <Header connected={connected} />
      
      <main className="flex-1 p-6 max-w-[1400px] mx-auto w-full flex flex-col space-y-6">

        {/* SQUADRON COMMAND CENTER */}
        <div className="bg-[#0B0F19]/80 border border-[#00FFFF]/20 p-4 flex flex-col md:flex-row items-center justify-between shadow-[0_0_15px_rgba(0,255,255,0.05)] [clip-path:polygon(0_0,calc(100%-15px)_0,100%_15px,100%_100%,15px_100%,0_calc(100%-15px))]">
           <div className="flex items-center space-x-4 w-full md:w-auto">
             <h2 className="text-[#00FFFF] font-mono tracking-widest font-bold text-sm">SQUADRONS:</h2>
             <div className="flex space-x-4 overflow-x-auto pb-2 md:pb-0">
                {squadrons.length === 0 && <span className="text-slate-500 text-xs italic font-mono">No squadrons deployed.</span>}
                {squadrons.map(sq => (
                   <div key={sq.id} className="flex items-center space-x-2 bg-black/50 border border-white/10 px-3 py-1 hover:border-[#00FFFF]/30 transition-colors">
                      <span className="text-white text-xs font-bold uppercase tracking-wider">{sq.name} ({sq.accounts.length})</span>
                      <button onClick={() => handleToggleSquadron(sq.id, true)} className="text-[10px] text-[#00FFFF] hover:text-white hover:drop-shadow-[0_0_5px_#00FFFF] font-bold ml-2 transition-all">ON</button>
                      <button onClick={() => handleToggleSquadron(sq.id, false)} className="text-[10px] text-slate-500 hover:text-white font-bold ml-1 transition-all">OFF</button>
                      <button onClick={() => setSquadrons(prev => prev.filter(s => s.id !== sq.id))} className="text-[10px] text-[#FF00FF] hover:text-white font-bold ml-2 transition-all" title="Delete Squadron">X</button>
                   </div>
                ))}
             </div>
           </div>
           <button onClick={handleCreateSquadron} className="mt-4 md:mt-0 text-[10px] uppercase font-bold tracking-widest bg-white/5 hover:bg-[#00FFFF]/20 border border-white/20 text-[#00FFFF] px-4 py-2 transition-colors">
              + NEW SQUADRON
           </button>
        </div>
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center space-y-4 md:space-y-0 border-b border-[#FF00FF]/20 pb-4">
          <div className="flex flex-wrap gap-4 md:space-x-6 md:gap-0">
            <button 
              onClick={() => setFilter('ALL')}
              className={`pb-2 text-sm uppercase tracking-widest font-bold transition-colors ${filter === 'ALL' ? 'text-white border-b-2 border-white' : 'text-slate-500 hover:text-slate-300'}`}
            >
              Todas
            </button>
            <button 
              onClick={() => setFilter('ACTIVE')}
              className={`pb-2 text-sm uppercase tracking-widest font-bold transition-colors ${filter === 'ACTIVE' ? 'text-[#00FFFF] border-b-2 border-[#00FFFF]' : 'text-slate-500 hover:text-slate-300'}`}
            >
              Activas
            </button>
            <button 
              onClick={() => setFilter('INACTIVE')}
              className={`pb-2 text-sm uppercase tracking-widest font-bold transition-colors ${filter === 'INACTIVE' ? 'text-slate-300 border-b-2 border-slate-300' : 'text-slate-500 hover:text-slate-300'}`}
            >
              Inactivas
            </button>
            <button 
              onClick={() => setFilter('ARCHIVED')}
              className={`pb-2 text-sm uppercase tracking-widest font-bold transition-colors ${filter === 'ARCHIVED' ? 'text-[#FF00FF] border-b-2 border-[#FF00FF]' : 'text-slate-500 hover:text-slate-300'}`}
            >
              Archivo/Ocultas
            </button>
          </div>
          
          <div className="flex items-center space-x-3 font-mono">
            <span className="text-[10px] tracking-widest uppercase font-bold text-slate-500">SORT BY:</span>
            <select 
              className="bg-black/50 border border-white/10 text-xs font-bold p-2 text-slate-200 focus:outline-none focus:border-[#FF00FF] cursor-pointer hover:border-[#00FFFF]/50 transition-colors appearance-none"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortType)}
            >
              <option value="alphabetical">ALPHABETICAL (A-Z)</option>
              <option value="balance_desc">BALANCE: MAX TO MIN</option>
              <option value="balance_asc">BALANCE: MIN TO MAX</option>
              <option value="company">COMPANY GROUPS</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
          {displayedAccounts.map(account => (
            <AccountCard 
              key={account.id} 
              account={account} 
              onUpdateSettings={handleUpdateSettings}
              onToggleHide={handleToggleHide}
              isHidden={hiddenAccounts.includes(account.id) || account.balance <= 0}
              squadrons={squadrons}
              onAssignSquadron={handleAssignSquadron}
              onFlattenAccount={handleFlattenAccount}
            />
          ))}
          {displayedAccounts.length === 0 && (
             <div className="col-span-full p-12 border border-dashed border-[#FF00FF]/30 flex flex-col items-center justify-center text-slate-500 bg-[#050505]/50 backdrop-blur [clip-path:polygon(20px_0,100%_0,100%_calc(100%-20px),calc(100%-20px)_100%,0_100%,0_20px)]">
               <p className="text-sm font-bold tracking-widest uppercase mb-2 font-mono text-[#FF00FF]">NO TARGETS FOUND</p>
               <p className="text-xs font-mono">{state?.accounts && state.accounts.length > 0 ? "Adjust filters to scan." : "Waiting for NinjaTrader 8 uplink..."}</p>
             </div>
          )}
        </div>
        
        {/* FLEET COMMAND RADAR (STICKY FOOTER - NEON REDESIGN) */}
        <div className="fixed bottom-0 left-0 w-full border-t border-[#00FFFF]/30 bg-[#050505]/95 backdrop-blur-2xl p-4 md:px-8 flex flex-col md:flex-row justify-between items-center shadow-[0_-10px_30px_rgba(0,255,255,0.05)] z-50">
           <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.02)_1px,transparent_1px)] bg-[size:100%_4px] pointer-events-none"></div>
           
           {/* LEFT: STATUS & ENTRIES */}
           <div className="z-10 flex flex-col w-full md:w-1/3 mb-4 md:mb-0">
             <div className="flex items-center space-x-4 mb-2">
               <h3 className="text-white font-bold tracking-widest text-sm uppercase leading-none" style={{ fontFamily: "'Rajdhani', sans-serif" }}>Fleet Radar</h3>
               <p className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-sm ${connected ? 'bg-[#00FFFF]/20 text-[#00FFFF] border border-[#00FFFF]/50' : 'bg-red-500/20 text-red-500 border border-red-500/50 animate-pulse'}`}>
                 {connected ? 'SECURE' : 'OFFLINE'}
               </p>
             </div>
             
             {/* SESSION SYNC */}
             <div className="w-full flex flex-col justify-center">
                <button 
                  onClick={handleSyncSession}
                  className="bg-black border-2 border-orange-500 text-orange-500 font-mono font-bold px-4 py-2 hover:bg-orange-500 hover:text-black transition-colors"
                >
                  RECALIBRAR SESIÓN
                </button>
                {lastSyncTime && <span className="text-[9px] text-slate-500 mt-2 font-mono tracking-widest uppercase">LAST SYNC: {lastSyncTime}</span>}
             </div>
           </div>

           {/* CENTER: ONLINE UNITS */}
           <div className="z-10 flex flex-col items-center justify-center w-full md:w-1/3 mb-4 md:mb-0 border-y md:border-y-0 md:border-x border-white/10 py-2 md:py-0">
             <span className="text-[10px] text-slate-400 font-bold tracking-widest uppercase mb-1 font-mono">Active Online Units</span>
             <span className="text-xl font-mono font-bold text-white leading-none">
                <span className="text-[#00FFFF] drop-shadow-[0_0_5px_#00FFFF]">{activeAccounts.length}</span> <span className="text-slate-600 text-sm mx-1">/</span> <span className="text-slate-500">{totalAccountsCount}</span>
             </span>
           </div>

           {/* RIGHT: KING OF THE RADAR (GLOBAL PNL) */}
           <div className="z-10 flex flex-col items-center md:items-end justify-center w-full md:w-1/3">
             <span className="text-[11px] text-slate-400 font-bold tracking-widest uppercase mb-1 font-mono">Global Fleet PnL</span>
             <span className={`text-5xl md:text-6xl font-mono font-[900] leading-none tracking-tighter ${displayPnL === 0 ? 'text-slate-600' : displayPnL > 0 ? 'text-[#39FF14] drop-shadow-[0_0_15px_rgba(57,255,20,0.6)]' : 'text-[#FF0055] drop-shadow-[0_0_15px_rgba(255,0,85,0.6)]'}`}>
                {displayPnL === 0 ? '$0.00' : `${displayPnL > 0 ? '+' : '-'}$${Math.abs(displayPnL).toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
             </span>
           </div>
        </div>
        
      </main>
    </div>
  );
}
