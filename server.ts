import dotenv from "dotenv";
dotenv.config();

import express from "express";
import { GoogleGenAI, Type } from "@google/genai";
import { fileURLToPath } from "url";
import path from "path";
import { createServer as createViteServer } from "vite";

const __dirname = process.cwd();

let aiInstance: GoogleGenAI | null = null;
const getGoogleGenAI = (): GoogleGenAI => {
  if (aiInstance) return aiInstance;

  const apiKey = (process.env.GOOGLE_API_KEY || 
                  process.env.GEMINI_API_KEY || 
                  process.env.VITE_GOOGLE_API_KEY ||
                  (global as any).GOOGLE_API_KEY ||
                  (global as any).GEMINI_API_KEY || 
                  "").trim();

  aiInstance = new GoogleGenAI({
    apiKey: apiKey || "UNCONFIGURED_GOOG_API_KEY_FALLBACK",
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' }
    }
  });

  return aiInstance;
};


const RULE_BOOK = `
COMPANY FOOD DELIVERY SUPPORT RULE BOOK

1. Cold food
- Apologize.
- Offer replacement or partial refund.
- Image is not needed.

2. Wrong item
- Apologize.
- Offer replacement or full refund.
- Raise complaint ticket.
- Image is not needed.

3. Missing item
- Apologize.
- Offer refund for missing item or replacement.
- Raise complaint ticket.
- Image is not needed.

4. Food quality / foul / spoiled food
If customer says food is foul, spoiled, stale, smells bad, rotten, has fungus, leaking, damaged, unsafe, contaminated, or looks bad:
- Apologize.
- Tell customer not to consume it.
- Image review can help.
- If image visibly supports complaint, offer refund or replacement.
- Raise high-priority complaint ticket.
- Do not say food is definitely safe.

5. Late delivery
- Apologize.
- Raise complaint ticket.
- If food quality is affected, treat as food quality issue.

General rules
- Use only this rule book.
- Keep reply short.
- Do not invent policy.
`;

const policy_document = RULE_BOOK;

function format_history(history: string[]): string {
  const last_6_messages = (history || []).slice(-6);
  return last_6_messages.join("\n");
}

const support_prompt_template = `
You are FoodFix's customer support assistant.

Use these inputs:

Chat history:
{history}

FoodFix policy document:
{policy_document}

Customer's latest message:
{user_input}

Important rules:
1. Identify the issue type (e.g., Cold food, Wrong item, Missing item, Food quality / foul / spoiled food, Late delivery).
2. Ask yourself if image review is needed. According to policy, image review is only needed for "Food quality / foul / spoiled food" checks before offering a refund or replacement.
3. If an image is needed and has not been provided, flag "image_needed" as true.
4. Keep the customer reply simple, helpful, polite, and short.
5. Under no circumstances should you invent policy.

Return in this exact JSON format:
{
  "issue_type": "<issue type>",
  "severity": "<Low / Medium / High>",
  "image_needed": <true / false>,
  "customer_reply": "<message to customer>"
}
`;

const image_complaint_prompt_template = `
You are FoodFix's food quality support assistant.

Your job:
Look at the uploaded food image and help the human support agent decide the next step.

Use these inputs:

Chat history:
{history}

FoodFix policy document:
{policy_document}

Customer's latest message:
{user_input}

Important rules:
1. You are not the final refund approver.
2. Do not directly say "refund approved".
3. If the image clearly shows spilled food, damaged packaging, unsafe-looking food, leakage, broken seal, or visibly wrong food condition, recommend refund review.
4. If the image is unclear, say that the case should go to a human agent.
5. If the issue cannot be verified visually, say that a human agent should review it.
6. Be supportive to the customer.
7. Create a short internal summary for the support agent.
8. Keep the customer reply simple and polite.
9. Do not expose technical reasoning.
10. Do not reject the customer's complaint harshly.

Return in this exact format:

Customer Reply:
<message to customer>

Agent Note:
<short internal note for human support agent>

Recommended Action:
<Refund review / Human review / Ask for clearer image>
`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get("/api/supabase-config", (req, res) => {
    res.json({
      supabaseUrl: process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || (global as any).SUPABASE_URL || "",
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || (global as any).SUPABASE_ANON_KEY || ""
    });
  });

  app.post("/api/text-query", async (req, res) => {
    try {
      const { customer_query, chat_history } = req.body;
      const history_text = format_history(chat_history || []);

      const prompt = support_prompt_template
        .replace("{history}", history_text)
        .replace("{policy_document}", policy_document)
        .replace("{user_input}", customer_query);

      const response = await getGoogleGenAI().models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              issue_type: { type: Type.STRING },
              severity: { type: Type.STRING },
              image_needed: { type: Type.BOOLEAN },
              customer_reply: { type: Type.STRING }
            },
            required: ["issue_type", "severity", "image_needed", "customer_reply"]
          }
        }
      });

      const responseText = response.text || "";
      const parsed = JSON.parse(responseText || "{}");
      res.json(parsed);

    } catch (error: any) {
      console.error("Error in /api/text-query:", error);
      res.status(500).json({
        issue_type: "Unknown",
        severity: "Low",
        image_needed: false,
        customer_reply: "I'm having trouble connecting to support right now. Please try again soon!"
      });
    }
  });

  app.post("/api/image-query", async (req, res) => {
    try {
      const { customer_query, chat_history, image_base64, mime_type } = req.body;
      const history_text = format_history(chat_history || []);

      const prompt = image_complaint_prompt_template
        .replace("{history}", history_text)
        .replace("{policy_document}", policy_document)
        .replace("{user_input}", customer_query);

      const response = await getGoogleGenAI().models.generateContent({
        model: "gemini-3.5-flash",
        contents: [
          { text: prompt },
          { inlineData: { data: image_base64, mimeType: mime_type } }
        ]
      });

      const responseText = response.text || "";

      const customerReplyMatch = responseText.match(/Customer Reply:\s*([\s\S]*?)(?=Agent Note:|$)/i);
      const agentNoteMatch = responseText.match(/Agent Note:\s*([\s\S]*?)(?=Recommended Action:|$)/i);
      const recommendedActionMatch = responseText.match(/Recommended Action:\s*([\s\S]*?)$/i);

      const customer_reply = customerReplyMatch ? customerReplyMatch[1].trim() : responseText;
      const agent_note = agentNoteMatch ? agentNoteMatch[1].trim() : "Analysis finished.";
      const recommended_action = recommendedActionMatch ? recommendedActionMatch[1].trim() : "Human review";

      res.json({
        customer_reply,
        agent_note,
        recommended_action
      });

    } catch (error: any) {
      console.error("Error in /api/image-query:", error);
      res.status(500).json({
        customer_reply: "I encountered an error analyzing the image. A human agent will look into it shortly.",
        agent_note: `Failed to analyze image: ${error.message}`,
        recommended_action: "Human review"
      });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist/index.html'));
    });
  }

  app.listen(3000, "0.0.0.0", () => {
    console.log("Server running on http://localhost:3000");
  });
}

startServer();
