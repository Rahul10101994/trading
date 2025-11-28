import React, { useState } from 'react';
import { Plus, Search, Loader2 } from 'lucide-react';
import { fetchLivePriceEstimate } from '../services/geminiService';

interface TradeFormProps {
  onAddTrade: (tradeData: { stockName: string; buyPrice: number; stopLoss: number; target: number }) => void;
}

const TradeForm: React.FC<TradeFormProps> = ({ onAddTrade }) => {
  const [stockName, setStockName] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [target, setTarget] = useState('');
  const [loadingPrice, setLoadingPrice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockName || !buyPrice || !stopLoss || !target) return;

    onAddTrade({
      stockName: stockName.toUpperCase(),
      buyPrice: parseFloat(buyPrice),
      stopLoss: parseFloat(stopLoss),
      target: parseFloat(target),
    });

    setStockName('');
    setBuyPrice('');
    setStopLoss('');
    setTarget('');
  };

  const handleFetchPrice = async () => {
    if (!stockName) return;
    setLoadingPrice(true);
    const price = await fetchLivePriceEstimate(stockName);
    if (price) {
      setBuyPrice(price.toString());
    }
    setLoadingPrice(false);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-slate-800 p-6 rounded-xl shadow-lg border border-slate-700 mb-8">
      <div className="flex flex-col md:flex-row gap-4 items-end">
        <div className="flex-1 w-full">
          <label className="block text-xs font-medium text-slate-400 mb-1">Stock Name</label>
          <div className="relative">
            <input
              type="text"
              value={stockName}
              onChange={(e) => setStockName(e.target.value)}
              placeholder="e.g. RELIANCE"
              className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none uppercase"
            />
          </div>
        </div>

        <div className="flex-1 w-full">
           <label className="block text-xs font-medium text-slate-400 mb-1">Buy Price (₹)</label>
           <div className="relative flex">
             <input
              type="number"
              step="0.05"
              value={buyPrice}
              onChange={(e) => setBuyPrice(e.target.value)}
              placeholder="0.00"
              className="w-full bg-slate-900 border border-slate-700 rounded-l-lg py-2 px-3 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
             <button
              type="button"
              onClick={handleFetchPrice}
              disabled={loadingPrice || !stockName}
              className="bg-slate-700 hover:bg-slate-600 border-l border-slate-600 px-3 rounded-r-lg flex items-center justify-center transition-colors disabled:opacity-50"
              title="Fetch estimated current price from Google"
             >
                {loadingPrice ? <Loader2 size={16} className="animate-spin text-blue-400" /> : <Search size={16} className="text-blue-400" />}
             </button>
           </div>
        </div>

        <div className="flex-1 w-full">
          <label className="block text-xs font-medium text-slate-400 mb-1">Stop Loss (₹)</label>
          <input
            type="number"
            step="0.05"
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
            placeholder="0.00"
            className="w-full bg-slate-900 border border-red-900/30 border-slate-700 focus:border-red-500 rounded-lg py-2 px-3 text-white focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none"
          />
        </div>

        <div className="flex-1 w-full">
          <label className="block text-xs font-medium text-slate-400 mb-1">Target (₹)</label>
          <input
            type="number"
            step="0.05"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="0.00"
            className="w-full bg-slate-900 border border-green-900/30 border-slate-700 focus:border-green-500 rounded-lg py-2 px-3 text-white focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
          />
        </div>

        <button
          type="submit"
          className="w-full md:w-auto bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 px-6 rounded-lg transition-all flex items-center justify-center gap-2 shadow-lg shadow-blue-900/20"
        >
          <Plus size={18} />
          <span>Add Trade</span>
        </button>
      </div>
    </form>
  );
};

export default TradeForm;