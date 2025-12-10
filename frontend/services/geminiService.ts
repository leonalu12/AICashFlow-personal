import { GoogleGenerativeAI } from "@google/generative-ai";
import { MOCK_CUSTOMERS, MOCK_CONTRACTS, CASH_FLOW_DATA } from "../constants";

// In a real app, these would be fetched from the DB.
// We inject this data into the system prompt so Gemini "knows" the business context.
const SYSTEM_CONTEXT = `
You are the AI financial assistant for 'CashFlowAI', an SME finance platform.
You have access to the following live business data:

CUSTOMERS:
${JSON.stringify(MOCK_CUSTOMERS.map(c => ({ name: c.name, risk: c.riskLevel, score: c.riskScore, outstanding: c.outstandingAmount })))}

CONTRACTS/INVOICES:
${JSON.stringify(MOCK_CONTRACTS.map(c => ({ client: c.clientName, amount: c.amount, due: c.dueDate, status: c.status })))}

CASH FLOW FORECAST:
${JSON.stringify(CASH_FLOW_DATA)}

Your role:
1. Answer questions about financial health, overdue payments, and risk.
2. Be concise, professional, and helpful.
3. If asked to perform an action (like sending an email), confirm the details before "executing" (simulated).
4. Interpret the "Risk Score" (0-100): <40 is High Risk, 40-70 Medium, >70 Low Risk.
`;

let aiClient: GoogleGenerativeAI | null = null;

export const initializeGemini = () => {
  const apiKey = process.env.API_KEY;
  if (apiKey) {
    aiClient = new GoogleGenerativeAI(apiKey);
  }
};

export const sendMessageToGemini = async (message: string): Promise<string> => {
  if (!aiClient) {
      // Fallback if no key is present, though in this environment we expect one.
      initializeGemini();
      if (!aiClient) return "Error: API Key not configured.";
  }

  try {
    const model = aiClient.getGenerativeModel({
      model: 'gemini-pro',
      systemInstruction: SYSTEM_CONTEXT
    });

    const result = await model.generateContent(message);
    const response = await result.response;
    return response.text() || "I couldn't generate a response.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Sorry, I'm having trouble connecting to the AI service right now.";
  }
};