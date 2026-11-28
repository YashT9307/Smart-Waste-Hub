// Thin wrapper around a hosted AI model (Google Gemini / Anthropic Claude / OpenAI).
// Used for: (1) real waste-image classification, (2) Ask-AI chat answers.
//
// Configure in .env:
//   AI_VISION_PROVIDER = gemini | anthropic | openai
//   AI_VISION_API_KEY  = <your key>
//   AI_VISION_MODEL    = (optional) override the default model name
//
// Free option: a Google AI Studio key (https://aistudio.google.com/apikey) works with "gemini".
// Uses Node's built-in fetch (Node 18+) — no extra npm package needed.

const DEFAULT_MODELS = {
  gemini: "gemini-2.0-flash",
  anthropic: "claude-sonnet-4-5",
  openai: "gpt-4o-mini",
};

function config() {
  const provider = String(process.env.AI_VISION_PROVIDER || "").trim().toLowerCase();
  const key = String(process.env.AI_VISION_API_KEY || "").trim();
  if (!provider || !key || !DEFAULT_MODELS[provider]) return null;
  return { provider, key, model: (process.env.AI_VISION_MODEL || "").trim() || DEFAULT_MODELS[provider] };
}

const aiConfigured = () => Boolean(config());

class LlmError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

async function postJson(url, headers, body) {
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(45000),
    });
  } catch (err) {
    throw new LlmError("The AI service could not be reached. Check the server's internet connection and try again.");
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON body */
  }
  if (!res.ok) {
    const detail = data?.error?.message || data?.error || `HTTP ${res.status}`;
    console.error("[llm] provider error:", typeof detail === "string" ? detail : JSON.stringify(detail));
    if (res.status === 401 || res.status === 403 || res.status === 400 && /api key/i.test(String(detail))) {
      throw new LlmError("The AI key on the server is invalid. Please check AI_VISION_API_KEY in the backend .env.", 503);
    }
    if (res.status === 429) throw new LlmError("The AI service is busy right now. Please try again in a minute.", 429);
    throw new LlmError("The AI service returned an error. Please try again.");
  }
  return data;
}

function parseDataUrl(dataUrl) {
  const m = /^data:(image\/[a-z0-9.+-]+);base64,(.+)$/is.exec(dataUrl || "");
  if (!m) throw new LlmError("Invalid image.", 400);
  return { mime: m[1].toLowerCase().replace("image/jpg", "image/jpeg"), data: m[2] };
}

// Pulls the first {...} block out of a model answer and parses it.
function extractJson(text) {
  const s = String(text || "");
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start === -1 || end <= start) throw new LlmError("The AI gave an unreadable answer. Please try again.");
  try {
    return JSON.parse(s.slice(start, end + 1));
  } catch {
    throw new LlmError("The AI gave an unreadable answer. Please try again.");
  }
}

/** Sends a prompt (+ optional image) and returns the model's text answer. */
async function generate({ system, prompt, history = [], imageDataUrl = null, json = false, maxTokens = 700 }) {
  const cfg = config();
  if (!cfg) throw new LlmError("AI is not set up on the server yet. Add AI_VISION_PROVIDER and AI_VISION_API_KEY in the backend .env and restart.", 503);
  const img = imageDataUrl ? parseDataUrl(imageDataUrl) : null;

  if (cfg.provider === "gemini") {
    const contents = [
      ...history.map((h) => ({ role: h.role === "assistant" ? "model" : "user", parts: [{ text: h.text }] })),
      { role: "user", parts: [{ text: prompt }, ...(img ? [{ inline_data: { mime_type: img.mime, data: img.data } }] : [])] },
    ];
    const data = await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.key)}`,
      {},
      {
        ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
        contents,
        generationConfig: { temperature: json ? 0.1 : 0.5, maxOutputTokens: maxTokens, ...(json ? { responseMimeType: "application/json" } : {}) },
      }
    );
    const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
    if (!text) throw new LlmError("The AI could not answer that. Please try a different question or photo.");
    return text;
  }

  if (cfg.provider === "anthropic") {
    const messages = [
      ...history.map((h) => ({ role: h.role === "assistant" ? "assistant" : "user", content: h.text })),
      {
        role: "user",
        content: [
          ...(img ? [{ type: "image", source: { type: "base64", media_type: img.mime, data: img.data } }] : []),
          { type: "text", text: prompt },
        ],
      },
    ];
    const data = await postJson(
      "https://api.anthropic.com/v1/messages",
      { "x-api-key": cfg.key, "anthropic-version": "2023-06-01" },
      { model: cfg.model, max_tokens: maxTokens, temperature: json ? 0.1 : 0.5, ...(system ? { system } : {}), messages }
    );
    const text = (data?.content || []).map((c) => c.text || "").join("");
    if (!text) throw new LlmError("The AI could not answer that. Please try a different question or photo.");
    return text;
  }

  // openai
  const messages = [
    ...(system ? [{ role: "system", content: system }] : []),
    ...history.map((h) => ({ role: h.role === "assistant" ? "assistant" : "user", content: h.text })),
    {
      role: "user",
      content: [{ type: "text", text: prompt }, ...(img ? [{ type: "image_url", image_url: { url: imageDataUrl } }] : [])],
    },
  ];
  const data = await postJson(
    "https://api.openai.com/v1/chat/completions",
    { Authorization: `Bearer ${cfg.key}` },
    { model: cfg.model, messages, max_tokens: maxTokens, temperature: json ? 0.1 : 0.5, ...(json ? { response_format: { type: "json_object" } } : {}) }
  );
  const text = data?.choices?.[0]?.message?.content || "";
  if (!text) throw new LlmError("The AI could not answer that. Please try a different question or photo.");
  return text;
}

module.exports = { generate, extractJson, aiConfigured, LlmError };
