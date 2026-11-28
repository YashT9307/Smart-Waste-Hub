// Moved server-side from the frontend's src/data/mockData.js (aiKnowledgeBase)
// so the chat logic is authoritative and can be extended without a frontend rebuild.
const aiKnowledgeBase = [
  { keys: ["battery", "batteries"], reply: "Old batteries should never be thrown in regular bins.\n\n1. Collect used batteries in a dry container.\n2. Take them to the nearest e-waste collection center.\n3. Many electronic stores also accept old batteries.\n\nProper disposal helps prevent soil and water pollution." },
  { keys: ["plastic"], reply: "Plastic waste should be rinsed and dried, then placed in the Blue (Dry Waste) bin.\n\nTip: Flatten bottles to save bin space, and avoid mixing plastic with wet/organic waste." },
  { keys: ["compost", "composting"], reply: "To start composting at home:\n\n1. Collect fruit/vegetable peels, tea leaves, and dry leaves.\n2. Layer wet and dry organic waste in a bin.\n3. Turn the pile every few days for airflow.\n4. In 4-6 weeks you'll have nutrient-rich compost!" },
  { keys: ["e-waste", "electronic"], reply: "E-waste (old phones, chargers, appliances) should never go in regular bins.\n\nDrop them at a certified e-waste collection center — check the 'Nearby Bins' tab for the closest E-Waste point." },
  { keys: ["wet waste", "organic"], reply: "Wet waste includes kitchen scraps, food leftovers, and garden waste. It goes in the Green Bin and can be composted at home to reduce landfill load." },
  { keys: ["medical"], reply: "Medical waste (used syringes, expired medicines) should be sealed separately and handed to a pharmacy take-back program or hazardous waste collection point — never mixed with regular household waste." },
  { keys: ["glass", "bottle", "jar"], reply: "Glass bottles and jars are 100% recyclable.\n\n1. Empty and rinse them.\n2. Remove metal caps (recycle separately).\n3. Put them in the Blue (Dry Waste) bin - wrap broken glass in newspaper first and mark it.\n\nGlass can be recycled again and again without losing quality." },
  { keys: ["paper", "cardboard", "newspaper", "carton", "tetra"], reply: "Paper and cardboard go in the Blue (Dry Waste) bin.\n\n• Keep them dry and clean.\n• Flatten boxes to save space.\n• Greasy/food-soiled paper (like a pizza-box base) should go in the Green bin or be composted.\n• Tetra Pak cartons: rinse, flatten and give with dry waste." },
  { keys: ["metal", "aluminium", "aluminum", "tin can", "soda can", "steel"], reply: "Metal cans and tins are highly recyclable.\n\n1. Empty and rinse the can.\n2. Crush it to save space.\n3. Put it in the Blue (Dry Waste) bin or sell it to a local scrap dealer.\n\nRecycling aluminium uses about 95% less energy than making new aluminium." },
  { keys: ["cloth", "textile", "garment", "shoe", "fabric"], reply: "Old clothes and shoes:\n\n1. Donate wearable items to an NGO or clothing bank.\n2. Reuse torn cotton cloth as cleaning rags.\n3. Give the rest as dry waste - never burn textiles, the smoke is toxic." },
  { keys: ["oil", "paint", "chemical", "pesticide", "hazardous", "bulb", "cfl", "tube light"], reply: "Hazardous items (paint, chemicals, pesticide, CFL bulbs, tube lights, used cooking oil in bulk) must NOT go in regular bins.\n\n• Keep them in a sealed, labelled container.\n• Hand them to the municipal hazardous-waste collection point or a registered recycler.\n• Small amounts of used cooking oil can be given to authorised biodiesel collectors." },
  { keys: ["sanitary", "diaper", "napkin", "pad"], reply: "Sanitary waste (diapers, pads) should be wrapped in newspaper or a paper bag, marked with a red dot/cross, and given separately to the waste collector. Do not flush it and do not mix it with wet waste." },
  { keys: ["garden", "leaves", "yard waste", "grass"], reply: "Garden waste (leaves, grass clippings, twigs) is excellent for composting.\n\n• Mix dry leaves with kitchen scraps (brown + green layers).\n• Chop twigs small so they break down faster.\n• Never burn leaves - it causes air pollution." },
  { keys: ["construction", "debris", "rubble", "brick", "cement"], reply: "Construction and demolition debris should not be dumped on roads or in regular bins. Contact your municipal office for a debris pickup / designated C&D dumping site, and report illegal dumping through the Register Complaint page." },
  { keys: ["reduce", "reuse", "3r", "zero waste", "minimi"], reply: "The 3Rs - Reduce, Reuse, Recycle:\n\n1. Reduce: refuse single-use plastic, carry a cloth bag and a bottle.\n2. Reuse: use jars, boxes and old clothes again.\n3. Recycle: segregate dry waste properly so it can be recycled.\n\nReducing comes first - the cleanest waste is the waste never created." },
  { keys: ["point", "coin", "reward", "earn"], reply: "You earn Green Coins in the Smart Waste Hub by:\n\n• Scanning waste with Ask AI (5-15 coins by environmental impact)\n• Registering a valid complaint\n• Taking part in eco activities\n\nOpen the Rewards page to redeem them or spin the wheel." },
  { keys: ["complaint", "report", "overflow"], reply: "To report a waste problem, open Register Complaint, choose the complaint type and category, add a description, photos and your location. You can then track its status in the Complaint System page." },
  { keys: ["segregate", "segregation"], reply: "Segregate waste into 3 simple bins:\n\n\ud83d\udfe2 Green - Wet/Organic waste\n\ud83d\udd35 Blue - Dry/Recyclable waste (plastic, paper, metal)\n\ud83d\udd34 Red - Hazardous waste (batteries, medical, chemicals)\n\nSegregating at source makes recycling far more effective." },
];

function getAIReply(text) {
  const lower = (text || "").toLowerCase();
  const match = aiKnowledgeBase.find((k) => k.keys.some((key) => lower.includes(key)));
  if (match) return match.reply;
  return "I can help with waste segregation, recycling, composting, e-waste, hazardous or medical waste, reducing plastic and more. Could you tell me which item or topic you mean - for example \"how to dispose of old paint\"? You can also upload a photo and I'll identify the waste for you.";
}

module.exports = { getAIReply, aiKnowledgeBase };
