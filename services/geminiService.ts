import { GoogleGenAI, Type } from "@google/genai";
import { Trade } from '../types';

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found");
  }
  return new GoogleGenAI({ apiKey });
};

export const analyzeTradeStrategy = async (trade: Trade): Promise<string> => {
  try {
    const ai = getAiClient();
    
    const prompt = `
      Analyze this trading setup for the Indian Stock Market:
      Stock: ${trade.stockName}
      Entry Price: ₹${trade.buyPrice}
      Stop Loss: ₹${trade.stopLoss}
      Target: ₹${trade.target}

      Please calculate the Risk:Reward ratio.
      Assess if the Stop Loss is too tight or appropriate for a typical Indian volatility (assume intraday or swing based on the gap).
      Provide a brief, concise recommendation in 3 sentences maximum.
      Do not include markdown formatting like bolding or headers, just plain text.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: "You are a professional trader specializing in the NSE/BSE markets. Be concise and direct.",
        temperature: 0.7,
      }
    });

    return response.text || "Could not generate analysis.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "Unable to analyze strategy at this moment. Please check API key.";
  }
};

export const fetchLivePriceEstimate = async (stockName: string): Promise<number | null> => {
  try {
    const ai = getAiClient();
    // Using Search Grounding to find the latest price
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `What is the exact current live trading price of ${stockName} on NSE India in INR? Return ONLY the raw number (e.g., 2450.50). Do not write INR or Rs.`,
      config: {
        tools: [{ googleSearch: {} }],
      }
    });

    const text = response.text;
    if (!text) return null;

    // Remove any currency symbols or commas and find the first valid float number
    // This regex looks for a number that might have commas and decimals, but we strip commas first
    const cleanText = text.replace(/,/g, '').replace(/[^\d.]/g, ' '); 
    const matches = cleanText.match(/(\d+\.?\d*)/g);
    
    if (matches && matches.length > 0) {
      // Sometimes it might return year 2024 or 2025 first if the text is like "As of 2025...". 
      // However, usually the price is the most prominent number in a short answer. 
      // We'll take the first number that looks like a plausible price (not too small, not an integer year like 2024/2025 if possible, though stock prices can be anything).
      // For now, trusting the first match after prompt engineering "Return ONLY the raw number".
      const price = parseFloat(matches[0]);
      return isNaN(price) ? null : price;
    }
    return null;
  } catch (error) {
    console.error("Gemini Price Fetch Error:", error);
    return null;
  }
};