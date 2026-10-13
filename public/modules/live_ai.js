/**
 * ORGINTEL - Live GenAI Engine & Real-Time Alert Center
 * Supports Bring-Your-Own-Key (BYOK) live LLM queries (Google Gemini / OpenAI)
 * with graceful deterministic fallback, and manages in-app anomaly notifications.
 */

import { saveStorage, loadStorage, STORAGE_KEYS } from './storage.js';
import { getActiveTenant } from './data.js';
import { askAIGovernanceAssistant, generateAIExecutiveSummary } from './ai_rag.js';
import { getComparativeAnalysis } from './analytics.js';

// Default AI Settings
const DEFAULT_AI_SETTINGS = {
  provider: "deterministic", // "deterministic", "gemini", "openai"
  geminiApiKey: "",
  geminiModel: "gemini-1.5-flash",
  openaiApiKey: "",
  openaiModel: "gpt-4o",
  temperature: 0.2
};

let aiSettings = loadStorage(STORAGE_KEYS.SETTINGS, DEFAULT_AI_SETTINGS);

// Initial In-App Notifications
const DEFAULT_NOTIFICATIONS = [
  {
    tenantId: "org-cloudscale",
    id: "NOTIF-01",
    timestamp: "10 mins ago",
    title: "Critical Anomaly Detected",
    message: "Annualized attrition reached 13.4%, 5.4 points above its average of the previous quarters.",
    severity: "CRITICAL",
    isRead: false,
    linkTab: "ml-risk"
  },
  {
    tenantId: "org-cloudscale",
    id: "NOTIF-02",
    timestamp: "45 mins ago",
    title: "Delivery measures slipping",
    message: "7 projects are behind schedule and on-time milestone delivery has dropped into the at-risk band.",
    severity: "WARNING",
    isRead: false,
    linkTab: "ml-risk"
  },
  {
    tenantId: "org-cloudscale",
    id: "NOTIF-03",
    timestamp: "2 hours ago",
    title: "GenAI Recommendations Available",
    message: "3 evidence-based policy interventions generated and ready for 1-click action conversion.",
    severity: "INFO",
    isRead: false,
    linkTab: "ai-rag"
  },
  {
    tenantId: "org-cloudscale",
    id: "NOTIF-04",
    timestamp: "Yesterday",
    title: "Closed-Loop Intervention Verified",
    message: "Q2 management interventions verified in Q3: the overall score recovered to 86.0 in Q3.",
    severity: "SUCCESS",
    isRead: true,
    linkTab: "action-board"
  }
];

let notifications = loadStorage(STORAGE_KEYS.NOTIFICATIONS, DEFAULT_NOTIFICATIONS);

/**
 * Returns active AI settings
 */
export function getAISettings() {
  return aiSettings;
}

/**
 * Updates AI settings
 */
export function updateAISettings(newSettings) {
  aiSettings = { ...aiSettings, ...newSettings };
  saveStorage(STORAGE_KEYS.SETTINGS, aiSettings);
  return aiSettings;
}

/**
 * Executes GenAI Query: calls live API if configured or defaults to local deterministic RAG
 */
/**
 * The facts a live model is allowed to use: this organisation's reported figures for the quarter.
 */
function buildGroundingContext(tenant, quarterId, summary) {
  const analysis = getComparativeAnalysis(quarterId).current;
  const lines = Object.values(analysis.dimensions).filter(d => d.hasData).map(d =>
    `- ${d.name}: ${d.score}/100. ` + d.kpis.map(k => `${k.name} = ${k.rawVal}${k.unit} (target ${k.target}${k.unit})`).join('; ')
  );
  return [
    'You are ORGINTEL, a governance advisor. Use only the figures below. If something is not in them, say it has not been reported.',
    `Organisation: ${tenant.name} (${tenant.sectorName}). Quarter: ${quarterId}. Overall score (OGPI): ${summary.ogpi}/100.`,
    summary.executiveVerdict,
    'Reported measures by area:',
    ...lines
  ].join('\n');
}

export async function executeGovernanceAIQuery(question, quarterId) {
  const tenant = getActiveTenant();
  const summary = generateAIExecutiveSummary(quarterId);
  const grounding = askAIGovernanceAssistant(question, quarterId);

  // With no figures there is nothing to ground a live model on
  if (!summary.hasData) {
    return { ...grounding, source: "ORGINTEL built-in engine" };
  }

  // If Gemini API Key is configured
  if (aiSettings.provider === "gemini" && aiSettings.geminiApiKey) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${aiSettings.geminiModel}:generateContent?key=${aiSettings.geminiApiKey}`;
      const systemInstruction = buildGroundingContext(tenant, quarterId, summary);

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: `${systemInstruction}${grounding.citedDocument ? `\n\nRelevant policy on file (${grounding.citedDocument.title}): ${grounding.citedDocument.fullText}` : ''}\n\nUser question: ${question}` }]
            }
          ],
          generationConfig: {
            temperature: aiSettings.temperature !== undefined ? aiSettings.temperature : 0.2,
            maxOutputTokens: 1024
          }
        })
      });

      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) {
          return {
            question,
            answer: text,
            source: "Live Google Gemini Model",
            citedDocument: grounding.citedDocument,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
        }
      } else if (response.status === 401 || response.status === 403) {
        console.warn("[ORGINTEL Live AI] Gemini API key invalid or unauthorized — falling back to local RAG.");
      } else if (response.status === 429) {
        console.warn("[ORGINTEL Live AI] Gemini API quota exceeded — falling back to local RAG.");
      }
    } catch (err) {
      console.warn("[ORGINTEL Live AI] Fallback to deterministic engine:", err);
    }
  }

  // If OpenAI API Key is configured
  if (aiSettings.provider === "openai" && aiSettings.openaiApiKey) {
    try {
      const response = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${aiSettings.openaiApiKey}`
        },
        body: JSON.stringify({
          model: aiSettings.openaiModel || "gpt-4o",
          messages: [
            {
              role: "system",
              content: buildGroundingContext(tenant, quarterId, summary) + (grounding.citedDocument ? `

Relevant policy on file (${grounding.citedDocument.title}): ${grounding.citedDocument.fullText}` : '')
            },
            { role: "user", content: question }
          ],
          temperature: aiSettings.temperature || 0.2
        })
      });

      if (response.ok) {
        const data = await response.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) {
          return {
            question,
            answer: text,
            source: "Live OpenAI GPT-4o Model",
            citedDocument: grounding.citedDocument,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          };
        }
      } else if (response.status === 401 || response.status === 403) {
        console.warn("[ORGINTEL Live AI] OpenAI API key invalid or unauthorized — falling back to local RAG.");
      } else if (response.status === 429) {
        console.warn("[ORGINTEL Live AI] OpenAI API quota exceeded — falling back to local RAG.");
      }
    } catch (err) {
      console.warn("[ORGINTEL Live AI] Fallback to deterministic engine:", err);
    }
  }

  // Graceful deterministic zero-hallucination RAG fallback
  return {
    ...grounding,
    source: "ORGINTEL built-in engine"
  };
}

/**
 * Returns all notifications
 */
const activeTenantId = () => { const t = getActiveTenant(); return t ? t.id : null; };
const mine = () => notifications.filter(n => n.tenantId === activeTenantId());

export function getNotifications() {
  return mine();
}

/**
 * Marks notification as read
 */
export function markNotificationAsRead(notifId) {
  const notif = notifications.find(n => n.id === notifId);
  if (notif) {
    notif.isRead = true;
    saveStorage(STORAGE_KEYS.NOTIFICATIONS, notifications);
  }
}

/**
 * Marks all notifications as read
 */
export function markAllNotificationsAsRead() {
  mine().forEach(n => n.isRead = true);
  saveStorage(STORAGE_KEYS.NOTIFICATIONS, notifications);
}

/**
 * Returns unread count
 */
export function getUnreadNotificationCount() {
  return mine().filter(n => !n.isRead).length;
}

/**
 * Dispatches a new notification
 */
export function dispatchNotification(title, message, severity = "INFO", linkTab = "dashboard") {
  const tenantId = activeTenantId();
  if (!tenantId) return null;
  const duplicate = notifications.find(n => n.tenantId === tenantId && !n.isRead && n.title === title && n.message === message);
  if (duplicate) return duplicate;
  const newNotif = {
    tenantId,
    id: `NOTIF-${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`,
    timestamp: "Just now",
    title,
    message,
    severity,
    isRead: false,
    linkTab
  };
  notifications.unshift(newNotif);
  if (notifications.length > 200) notifications.pop();
  saveStorage(STORAGE_KEYS.NOTIFICATIONS, notifications);
  return newNotif;
}
