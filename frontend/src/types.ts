export type RiskOption = 'CLONE' | 'AUTO';

export interface Squadron {
    id: string;
    name: string;
    accounts: string[];
}

export interface AccountSettings {
    accountId: string;
    isActive: boolean;
    riskOption: RiskOption;
    ratio: number;
}

export interface Position {
    symbol: string;
    qty: number;
    avgPrice: number;
}

export interface Account {
    id: string;
    name: string;
    balance: number;
    dailyPnL: number;
    realizedPnL?: number;
    unrealizedPnL: number;
    positionSize?: number;
    averagePrice?: number;
    marketPos?: 'LONG' | 'SHORT' | 'FLAT';
    positions: Position[];
    status: 'CONNECTED' | 'DISCONNECTED';
    settings: AccountSettings;
}

export interface LogEntry {
    id: string;
    timestamp: number;
    message: string;
    type: 'INFO' | 'EXECUTION' | 'ERROR';
}

export interface AppState {
    accounts: Account[];
    logs: LogEntry[];
}
