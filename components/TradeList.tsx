import React from 'react';
import { Trade, TradeStatus } from '../types';
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle2, BrainCircuit, Activity, X } from 'lucide-react';

interface TradeListProps {
  trades: Trade[];
  onRemoveTrade: (id: string) => void;
  onAnalyze: (trade: Trade) => void;
}

const TradeList: React.FC<TradeListProps> = ({ trades, onRemoveTrade, onAnalyze }) => {
  if (trades.length === 0) {
    return (
      <div className="text-center py-20 bg-slate-800/50 rounded-xl border border-dashed border-slate-700">
        <Activity className="mx-auto h-12 w-12 text-slate-600 mb-4" />
        <h3 className="text-lg font-medium text-slate-300">No active trades</h3>
        <p className="text-slate-500 mt-2">Add a stock above to start tracking live.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-700 shadow-xl bg-slate-800">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-slate-900 text-slate-400 text-xs uppercase tracking-wider">
            <th className="p-4 font-semibold border-b border-slate-700">Stock</th>
            <th className="p-4 font-semibold border-b border-slate-700 text-right">Entry (₹)</th>
            <th className="p-4 font-semibold border-b border-slate-700 text-right">CMP (₹)</th>
            <th className="p-4 font-semibold border-b border-slate-700 text-right">P&L (%)</th>
            <th className="p-4 font-semibold border-b border-slate-700 text-center">Stop Loss</th>
            <th className="p-4 font-semibold border-b border-slate-700 text-center">Target</th>
            <th className="p-4 font-semibold border-b border-slate-700 text-center">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-700/50">
          {trades.map((trade) => {
            const pnl = ((trade.currentPrice - trade.buyPrice) / trade.buyPrice) * 100;
            const isProfit = pnl >= 0;
            
            // SL Hit Calculation
            const slLoss = ((trade.stopLoss - trade.buyPrice) / trade.buyPrice) * 100;
            const isSlHit = trade.status === TradeStatus.SL_HIT;

            // Target Hit Calculation
            const targetProfit = ((trade.target - trade.buyPrice) / trade.buyPrice) * 100;
            const isTargetHit = trade.status === TradeStatus.TARGET_HIT;

            return (
              <tr key={trade.id} className="hover:bg-slate-700/30 transition-colors">
                <td className="p-4">
                  <div className="font-bold text-white text-lg">{trade.stockName}</div>
                  <div className={`text-xs inline-flex items-center gap-1 font-medium px-2 py-0.5 rounded-full ${trade.status === TradeStatus.OPEN ? 'bg-blue-900/30 text-blue-400' : 'bg-slate-700 text-slate-400'}`}>
                    {trade.status === TradeStatus.OPEN ? 'LIVE' : 'CLOSED'}
                  </div>
                </td>
                
                <td className="p-4 text-right font-mono text-slate-300">
                  {trade.buyPrice.toFixed(2)}
                </td>
                
                <td className="p-4 text-right font-mono text-white relative">
                  <span className={trade.status === TradeStatus.OPEN ? "animate-pulse" : ""}>
                    {trade.currentPrice.toFixed(2)}
                  </span>
                </td>

                <td className={`p-4 text-right font-mono font-bold text-lg ${isProfit ? 'text-green-400' : 'text-red-400'}`}>
                  {pnl > 0 ? '+' : ''}{pnl.toFixed(2)}%
                </td>

                {/* Stop Loss Column */}
                <td className={`p-4 text-center border-l border-slate-700/50 ${isSlHit ? 'bg-red-900/20' : ''}`}>
                  {isSlHit ? (
                    <div className="flex flex-col items-center animate-bounce-short">
                       <span className="flex items-center gap-1 text-red-500 font-bold text-sm bg-red-950/50 px-2 py-1 rounded">
                          <AlertCircle size={14} /> SL HIT
                       </span>
                       <span className="text-sm text-red-400 font-mono mt-1 font-bold">
                          {slLoss.toFixed(2)}% Loss
                       </span>
                    </div>
                  ) : (
                    <span className="text-slate-500 font-mono text-base group hover:text-white transition-colors">
                       {trade.stopLoss.toFixed(2)}
                    </span>
                  )}
                </td>

                {/* Target Column */}
                <td className={`p-4 text-center border-l border-slate-700/50 ${isTargetHit ? 'bg-green-900/20' : ''}`}>
                   {isTargetHit ? (
                    <div className="flex flex-col items-center animate-bounce-short">
                       <span className="flex items-center gap-1 text-green-500 font-bold text-sm bg-green-950/50 px-2 py-1 rounded">
                          <CheckCircle2 size={14} /> TARGET HIT
                       </span>
                       <span className="text-sm text-green-400 font-mono mt-1 font-bold">
                          +{targetProfit.toFixed(2)}% Profit
                       </span>
                    </div>
                  ) : (
                    <span className="text-slate-500 font-mono text-base group hover:text-white transition-colors">
                       {trade.target.toFixed(2)}
                    </span>
                  )}
                </td>

                <td className="p-4 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <button
                      onClick={() => onAnalyze(trade)}
                      className="p-2 text-purple-400 hover:text-purple-300 hover:bg-purple-900/30 rounded-full transition-colors"
                      title="Analyze with AI"
                    >
                      <BrainCircuit size={18} />
                    </button>
                    <button
                      onClick={() => onRemoveTrade(trade.id)}
                      className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-900/20 rounded-full transition-colors"
                      title="Remove Trade"
                    >
                      <X size={18} />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default TradeList;