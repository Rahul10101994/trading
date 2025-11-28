export enum TradeStatus {
  OPEN = 'OPEN',
  TARGET_HIT = 'TARGET_HIT',
  SL_HIT = 'SL_HIT',
}

export interface Trade {
  id: string;
  stockName: string;
  buyPrice: number;
  currentPrice: number;
  stopLoss: number;
  target: number;
  status: TradeStatus;
  entryTime: number;
  exitTime?: number;
}

export interface MarketData {
  symbol: string;
  price: number;
  change: number;
}

export enum ConnectionStatus {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTED = 'CONNECTED',
}