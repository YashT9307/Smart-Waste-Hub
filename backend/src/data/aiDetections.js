// Real waste-image classification.
//
// The uploaded photo is sent to a vision model (see utils/llm.js). The model must answer with a
// strict JSON object; everything else (bin colour, points, recycle weight) is derived on the
// server from that answer, so the result page, the reward points and the dashboard all agree.
//
// Rules enforced here:
//   * the photo must actually show waste / a discardable item
//   * the waste must cover MORE THAN 15% of the picture (MIN_COVERAGE) — otherwise the scan is
//     rejected and no points are given
const { generate, extractJson, LlmError } = require("../utils/llm");

const MIN_COVERAGE = 15; // percent of the photo the waste must fill (strictly greater than)

// category (as the model must name it) -> display category, point-table category, bin, default action
const CATEGORY_META = {
  Plastic: { display: "Plastic", bin: "Blue Bin", action: "Rinse and Recycle" },
  Paper: { display: "Paper", bin: "Blue Bin", action: "Keep dry and Recycle" },
  Metal: { display: "Metal", bin: "Blue Bin", action: "Clean and Recycle" },
  Glass: { display: "Glass", bin: "Blue Bin", action: "Rinse and Recycle" },
  Organic: { display: "Organic", bin: "Green Bin", action: "Compost at home" },
  "E-Waste": { display: "E-Waste", bin: "E-Waste Bin", action: "Hand over at an e-waste collection point" },
  Hazardous: { display: "Hazardous", bin: "Red Bin", action: "Drop at a hazardous waste point" },
  Medical: { display: "Medical Waste", bin: "Red Bin", action: "Seal it and hand over to a pharmacy / biomedical collection" },
  Textile: { display: "Dry Waste", bin: "Blue Bin", action: "Donate if usable, otherwise give as dry waste" },
  Mixed: { display: "Mixed Waste", bin: "Grey Bin", action: "Segregate first, then dispose each part correctly" },
};

const ICON_KEY = {
  Plastic: "cat-plastic", Paper: "cat-paper", Metal: "cat-metal", Glass: "cat-glass", Organic: "cat-organic",
  "E-Waste": "cat-ewaste", Hazardous: "cat-hazardous", Medical: "cat-hazardous", Textile: "cat-textile", Mixed: "cat-mixed",
};

const SYSTEM = `You are the waste-identification engine of "Smart Waste Hub", a municipal waste-management app in India.
You look at ONE photo and answer with ONE JSON object and nothing else.`;

const PROMPT = `Analyse the photo and return JSON with exactly these keys:
{
  "is_waste": true | false,              // false if the photo shows no waste / discardable item (a person, pet, scenery, room, food on a plate, blank image, screenshot...)
  "item": "short specific name, e.g. 'Plastic Bottle (PET)', 'Banana Peel', 'Used Battery', 'Cardboard Box'",
  "category": one of ["Plastic","Paper","Metal","Glass","Organic","E-Waste","Hazardous","Medical","Textile","Mixed"],
  "material": "main material, e.g. 'PET plastic', 'Aluminium', 'Corrugated cardboard'",
  "recyclable": true | false,            // true if it can be recycled, composted or sent to an e-waste/recycling centre instead of landfill
  "recyclable_label": "Yes" | "No" | "Compostable" | "Special disposal",
  "waste_coverage_percent": number 0-100, // HOW MUCH OF THE PHOTO'S AREA the waste item(s) occupy. Be honest and conservative: a tiny item far away in a big scene is under 15.
  "confidence": number 0-100,            // how sure you are about item + category
  "estimated_weight_kg": number,         // realistic weight of the visible waste in kg (e.g. 0.03 for a small bottle, 0.5 for a cardboard box)
  "action": "one short sentence on what the person should do with it",
  "tip": "one short, true environmental fact or tip related to this waste (max 25 words)"
}
If several different waste items are visible, describe the main/largest one (use category "Mixed" only if no single item dominates).
Return ONLY the JSON.`;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const article = (word) => (/^[aeiou]/i.test(word) ? "an" : "a");

/**
 * @returns {Promise<{ok:true, detection:object} | {ok:false, status:number, error:string}>}
 */
async function classifyImage(imageDataUrl) {
  let raw;
  try {
    raw = extractJson(await generate({ system: SYSTEM, prompt: PROMPT, imageDataUrl, json: true, maxTokens: 600 }));
  } catch (err) {
    if (err instanceof LlmError) return { ok: false, status: err.status, error: err.message };
    throw err;
  }

  if (raw.is_waste === false || raw.is_waste === "false") {
    return { ok: false, status: 422, error: "No waste was found in this photo. Please take a clear picture of the waste item and try again." };
  }

  const coverage = clamp(Math.round(Number(raw.waste_coverage_percent)), 0, 100);
  if (!Number.isFinite(coverage) || coverage <= MIN_COVERAGE) {
    const shown = Number.isFinite(coverage) ? coverage : 0;
    return {
      ok: false,
      status: 422,
      error: `The waste fills only about ${shown}% of the photo. It must cover more than ${MIN_COVERAGE}% — please move closer so the waste fills more of the frame, then scan again.`,
    };
  }

  const confidence = clamp(Math.round(Number(raw.confidence)) || 0, 0, 99);
  if (confidence < 50) {
    return { ok: false, status: 422, error: "I couldn't identify this waste clearly. Please retake the photo in good light, with the item in the centre." };
  }

  const catKey = CATEGORY_META[raw.category] ? raw.category : "Mixed";
  const meta = CATEGORY_META[catKey];
  const item = String(raw.item || "Waste item").trim().slice(0, 80);
  const material = String(raw.material || "Mixed materials").trim().slice(0, 100);
  const recyclable = raw.recyclable === true || raw.recyclable === "true";
  const label = ["Yes", "No", "Compostable", "Special disposal"].includes(raw.recyclable_label)
    ? raw.recyclable_label
    : recyclable ? "Yes" : "No";
  const phrase = label === "Compostable" ? "It is compostable" : label === "Yes" ? "It is recyclable" : label === "Special disposal" ? "It needs special disposal" : "It is not recyclable";
  const weight = clamp(Number(raw.estimated_weight_kg) || 0.1, 0.01, 5);

  return {
    ok: true,
    detection: {
      key: ICON_KEY[catKey],
      type: item,
      category: meta.display,
      pointCategory: meta.display, // looked up in waste_point_config ("Medical Waste", "Dry Waste", ...)
      recyclable: label,
      isRecycled: recyclable,
      material,
      bin: meta.bin,
      action: String(raw.action || meta.action).trim().slice(0, 140),
      summary: `This is ${article(item)} ${item} made of ${material}. ${phrase} and should be disposed in the`,
      tip: String(raw.tip || "Segregating waste at source makes recycling far more effective.").trim().slice(0, 200),
      coverage,
      weightKg: Math.round(weight * 100) / 100,
      confidence,
    },
  };
}

module.exports = { classifyImage, MIN_COVERAGE };
