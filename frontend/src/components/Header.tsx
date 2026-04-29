import { Server, Activity } from 'lucide-react';

interface HeaderProps {
  connected: boolean;
}

export default function Header({ connected }: HeaderProps) {
  return (
    <header className="flex items-center justify-between p-5 border-b border-[#FF00FF]/30 bg-[#050505]/90 backdrop-blur-md sticky top-0 z-10 shadow-[0_4px_30px_rgba(255,0,255,0.05)]">
      
      {/* APP TITLE */}
      <div className="flex items-center space-x-3">
        <Activity className="w-7 h-7 text-[#FF00FF]" />
        <h1 className="text-3xl font-bold italic tracking-wider" style={{ fontFamily: "'Rajdhani', sans-serif" }}>
          <span className="text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]">COPYA</span>
          <span className="text-[#FF00FF] drop-shadow-[0_0_8px_rgba(255,0,255,0.8)]">662</span>
        </h1>
      </div>
      
      {/* SYSTEM STATUS */}
      <div className="flex items-center space-x-6 text-sm font-mono">
        <div className="hidden md:flex items-center space-x-2 bg-[#050505] px-3 py-1.5 border border-white/10">
           <span className="text-slate-400 font-bold text-xs uppercase tracking-widest">NINJATRADER BRIDGE</span>
        </div>

        <div className="flex items-center space-x-2 md:border-l border-white/10 md:pl-4">
          {connected ? (
            <span className="flex items-center text-[#00FFFF] font-bold tracking-widest text-xs drop-shadow-[0_0_5px_#00FFFF]">
              <span className="w-2 h-2 rounded-full bg-[#00FFFF] mr-2 animate-pulse shadow-[0_0_8px_#00FFFF]"></span>
              SYSTEM ONLINE
            </span>
          ) : (
            <span className="flex items-center text-[#FF00FF] font-bold tracking-widest text-xs drop-shadow-[0_0_5px_#FF00FF]">
              <span className="w-2 h-2 rounded-full bg-[#FF00FF] mr-2 shadow-[0_0_8px_#FF00FF]"></span>
              SYSTEM OFFLINE
            </span>
          )}
        </div>
      </div>
      
    </header>
  );
}
