import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Trade, TradeStatus, ConnectionStatus } from './types';
import TradeForm from './components/TradeForm';
import TradeList from './components/TradeList';
import { analyzeTradeStrategy, fetchLivePriceEstimate } from './services/geminiService';
import { Activity, Wifi, WifiOff, BarChart3, X, BrainCircuit, RefreshCw, Key, ShieldCheck, Loader2 } from 'lucide-react';

const App: React.FC = () => {
  // API Key State
  const [hasKey, setHasKey] = useState<boolean>(false);
  const [isCheckingKey, setIsCheckingKey] = useState<boolean>(true);

  const [trades, setTrades] = useState<Trade[]>([]);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>(ConnectionStatus.CONNECTED);
  const [analyzing, setAnalyzing] = useState<boolean>(false);
  const [analysisResult, setAnalysisResult] = useState<{stock: string, text: string} | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Sound effects refs
  const audioContextRef = useRef<AudioContext | null>(null);
  
  // Ref to access current trades inside the interval closure
  const tradesRef = useRef(trades);
  useEffect(() => {
    tradesRef.current = trades;
  }, [trades]);

  // Check for API Key on mount
  useEffect(() => {
    const checkKey = async () => {
      try {
        if (window.aistudio) {
          const hasSelected = await window.aistudio.hasSelectedApiKey();
          setHasKey(hasSelected);
        } else {
          // Fallback if not running in AI Studio (e.g., local dev), assume true if logic allows or handle gracefully
          // For this specific environment, we assume true if window.aistudio is missing to avoid blocking local dev
          setHasKey(true); 
        }
      } catch (e) {
        console.error("Error checking API key status:", e);
        setHasKey(false);
      } finally {
        setIsCheckingKey(false);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    if (window.aistudio) {
      try {
        await window.aistudio.openSelectKey();
        // Race condition mitigation: assume success after the dialog closes/returns
        setHasKey(true);
      } catch (e) {
        console.error("Error selecting key:", e);
      }
    }
  };

  const playSound = (type: 'profit' | 'loss') => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      const ctx = audioContextRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      if (type === 'profit') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(500, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1000, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      } else {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(200, ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(100, ctx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      }
      
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {
      console.error("Audio play failed", e);
    }
  };

  const handleAddTrade = (tradeData: { stockName: string; buyPrice: number; stopLoss: number; target: number }) => {
    const newTrade: Trade = {
      id: Date.now().toString(),
      stockName: tradeData.stockName,
      buyPrice: tradeData.buyPrice,
      currentPrice: tradeData.buyPrice, // Start at buy price
      stopLoss: tradeData.stopLoss,
      target: tradeData.target,
      status: TradeStatus.OPEN,
      entryTime: Date.now(),
    };
    setTrades((prev) => [newTrade, ...prev]);
  };

  const handleRemoveTrade = (id: string) => {
    setTrades((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAnalyze = async (trade: Trade) => {
    setAnalyzing(true);
    setAnalysisResult(null);
    const result = await analyzeTradeStrategy(trade);
    setAnalysisResult({ stock: trade.stockName, text: result });
    setAnalyzing(false);
  };

  // Live Price Polling Logic
  const fetchPrices = useCallback(async () => {
    if (connectionStatus === ConnectionStatus.DISCONNECTED) return;
    if (!hasKey) return; // Don't fetch if no key

    const currentTrades = tradesRef.current;
    const openTrades = currentTrades.filter(t => t.status === TradeStatus.OPEN);
    
    if (openTrades.length === 0) {
      setLastUpdated(new Date());
      return;
    }

    // Identify unique stocks to fetch
    const uniqueSymbols = Array.from(new Set(openTrades.map(t => t.stockName)));

    // Fetch prices in parallel
    const priceUpdates = await Promise.all(
      uniqueSymbols.map(async (symbol) => {
        const s = symbol as string;
        const price = await fetchLivePriceEstimate(s);
        return { symbol: s, price };
      })
    );

    // Update State
    setTrades((prevTrades) => {
      return prevTrades.map((trade) => {
        if (trade.status !== TradeStatus.OPEN) return trade;

        const update = priceUpdates.find(u => u.symbol === trade.stockName);
        
        // If fetch failed (null) or no update found, keep old price
        if (!update || update.price === null || update.price === undefined) return trade;

        const newPrice = update.price;
        let newStatus = TradeStatus.OPEN;
        
        // STOP LOSS Logic (Long Position: Price drops below SL)
        if (newPrice <= trade.stopLoss) {
          newStatus = TradeStatus.SL_HIT;
          playSound('loss');
        }
        // TARGET Logic (Long Position: Price rises above Target)
        else if (newPrice >= trade.target) {
          newStatus = TradeStatus.TARGET_HIT;
          playSound('profit');
        }

        return {
          ...trade,
          currentPrice: newPrice,
          status: newStatus,
          exitTime: newStatus !== TradeStatus.OPEN ? Date.now() : undefined
        };
      });
    });
    setLastUpdated(new Date());
  }, [connectionStatus, hasKey]);

  // Set up polling interval
  useEffect(() => {
    let intervalId: ReturnType<typeof setInterval>;

    if (connectionStatus === ConnectionStatus.CONNECTED && hasKey) {
      // Initial fetch
      fetchPrices();
      // Poll every 10 seconds to respect API limits while feeling "live"
      intervalId = setInterval(fetchPrices, 10000);
    }

    return () => {
      if (intervalId) clearInterval(intervalId);
    };
  }, [connectionStatus, fetchPrices, hasKey]);

  if (isCheckingKey) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <Loader2 className="animate-spin text-blue-500" size={32} />
      </div>
    );
  }

  if (!hasKey) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 shadow-2xl text-center relative overflow-hidden">
          {/* Background decoration */}
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 to-purple-500"></div>
          
          <div className="bg-slate-800 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-black/20">
            <Key className="text-blue-400" size={36} />
          </div>
          
          <h1 className="text-2xl font-bold text-white mb-2 tracking-tight">Setup API Key</h1>
          <p className="text-slate-400 mb-8 leading-relaxed text-sm">
            To simulate live market data via Google Search and analyze strategies with Gemini AI, TradeMaster India requires a valid API key.
          </p>
          
          <button 
            onClick={handleSelectKey}
            className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3.5 px-6 rounded-xl transition-all flex items-center justify-center gap-2 mb-6 group shadow-lg shadow-blue-900/20"
          >
            <ShieldCheck size={20} className="group-hover:scale-110 transition-transform" />
            <span>Select Google Cloud API Key</span>
          </button>

          <div className="text-xs text-slate-500 border-t border-slate-800 pt-6">
            <p className="mb-1">This uses your own Google Cloud Project.</p>
            <a 
              href="https://ai.google.dev/gemini-api/docs/billing" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300 underline transition-colors"
            >
              View Billing Documentation
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-slate-900/80 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <div className="bg-blue-600 p-2 rounded-lg shadow-lg shadow-blue-900/20">
              <Activity className="text-white" size={24} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">TradeMaster India</h1>
              <p className="text-xs text-slate-400">Live Market Strategy Tester</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
             <div className="hidden md:flex flex-col items-end mr-2">
               <span className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Data Feed</span>
               <span className="text-xs text-slate-400 flex items-center gap-1">
                 {lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString()}` : 'Waiting for update...'}
                 {connectionStatus === ConnectionStatus.CONNECTED && <RefreshCw size={10} className="animate-spin" />}
               </span>
             </div>
             <div className="bg-slate-800 p-1 rounded-lg border border-slate-700 flex items-center">
                <button 
                  onClick={() => setConnectionStatus(prev => prev === ConnectionStatus.CONNECTED ? ConnectionStatus.DISCONNECTED : ConnectionStatus.CONNECTED)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md transition-all ${
                    connectionStatus === ConnectionStatus.CONNECTED 
                      ? 'bg-green-500/10 text-green-400 border border-green-500/20' 
                      : 'bg-red-500/10 text-red-400 border border-red-500/20'
                  }`}
                >
                  {connectionStatus === ConnectionStatus.CONNECTED ? <Wifi size={16} /> : <WifiOff size={16} />}
                  <span className="text-xs font-bold">{connectionStatus === ConnectionStatus.CONNECTED ? 'LIVE' : 'OFFLINE'}</span>
                </button>
             </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        
        {/* Intro / Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg">
             <div className="text-slate-400 text-sm font-medium mb-1">Active Positions</div>
             <div className="text-2xl font-bold text-white">
                {trades.filter(t => t.status === TradeStatus.OPEN).length}
             </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl shadow-lg">
             <div className="text-slate-400 text-sm font-medium mb-1">Win Rate</div>
             <div className="text-2xl font-bold text-green-400">
                {(() => {
                  const closed = trades.filter(t => t.status !== TradeStatus.OPEN);
                  if (closed.length === 0) return '0%';
                  const wins = closed.filter(t => t.status === TradeStatus.TARGET_HIT).length;
                  return Math.round((wins / closed.length) * 100) + '%';
                })()}
             </div>
          </div>
          <div className="bg-slate-900 border border-slate-800 p-5 rounded-xl flex items-center justify-between shadow-lg">
              <div>
                 <div className="text-slate-400 text-sm font-medium mb-1">Market Connection</div>
                 <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${connectionStatus === ConnectionStatus.CONNECTED ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></span>
                    <span className="text-white font-medium">{connectionStatus === ConnectionStatus.CONNECTED ? 'Fetching Prices' : 'Paused'}</span>
                 </div>
              </div>
              <BarChart3 className="text-slate-700" size={32} />
          </div>
        </div>

        <TradeForm onAddTrade={handleAddTrade} />
        
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">Live Positions</h2>
        </div>
        
        <TradeList 
          trades={trades} 
          onRemoveTrade={handleRemoveTrade} 
          onAnalyze={handleAnalyze} 
        />
      </main>

      {/* Analysis Modal */}
      {(analyzing || analysisResult) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
            <div className="p-6">
              <div className="flex justify-between items-start mb-4">
                <div className="flex items-center gap-2 text-purple-400">
                   <BrainCircuit size={24} />
                   <h3 className="text-xl font-bold text-white">Gemini Analysis</h3>
                </div>
                {!analyzing && (
                  <button onClick={() => setAnalysisResult(null)} className="text-slate-500 hover:text-white transition-colors">
                    <X size={24} />
                  </button>
                )}
              </div>
              
              {analyzing ? (
                <div className="py-8 flex flex-col items-center justify-center text-center">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-500 mb-4"></div>
                  <p className="text-slate-300">Analyzing market structure...</p>
                </div>
              ) : (
                <div>
                   <div className="text-sm text-slate-400 mb-2 font-semibold uppercase tracking-wider">{analysisResult?.stock} Strategy</div>
                   <div className="text-slate-200 leading-relaxed bg-slate-800/50 p-4 rounded-lg border border-slate-800">
                     {analysisResult?.text}
                   </div>
                   <div className="mt-6 flex justify-end">
                      <button 
                        onClick={() => setAnalysisResult(null)}
                        className="bg-slate-800 hover:bg-slate-700 text-white px-4 py-2 rounded-lg font-medium transition-colors"
                      >
                        Close
                      </button>
                   </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;