// Central mock/demo data. Replace with real API calls when you connect a backend.

// Local tutorial video + poster. Add the mp4 and jpg files to src/assets/videos/
import wasteSegregationVideo from "../assets/videos/waste-segregation-basics.mp4";
import wasteSegregationPoster from "../assets/videos/waste-segregation-basics-poster.jpg";
import reducePlasticVideo from "../assets/videos/reduce-plastic-waste.mp4";
import reducePlasticPoster from "../assets/videos/reduce-plastic-waste-poster.jpg";
import compostingVideo from "../assets/videos/composting.mp4";
import compostingPoster from "../assets/videos/composting-poster.jpg";
import ewasteVideo from "../assets/videos/e-waste.mp4";
import ewastePoster from "../assets/videos/ewaste-poster.jpg";

export const initialUser = {
  name: "Arjun Sharma",
  email: "arjun.sharma@example.com",
  phone: "+91 98765 43210",
  dob: "15 May 1995",
  gender: "Male",
  address: "Green Park, Block A, Ward 12, Nagpur, Maharashtra - 440022",
  bio: "Passionate about making our city cleaner and greener.",
  location: "Green Park, Block A",
  avatar: "https://i.pravatar.cc/150?img=12",
  level: "Green Champion",
  levelXP: 850,
  levelMaxXP: 1200,
  greenCoins: 850,
  ecoPoints: 500,
  wasteRecycledKg: 25.4,
  cityRank: 42,
  cityTotalUsers: 2350,
};

export const initialBins = [
  { id: "SWB-0001", name: "Bin A - Green Park", type: "Wet Waste", distance: "0.3 km", fill: 25, status: "Available", lat: 21.1466, lng: 79.0882 },
  { id: "SWB-0002", name: "Bin B - Market Road", type: "Dry Waste", distance: "0.6 km", fill: 60, status: "Available", lat: 21.1490, lng: 79.0900 },
  { id: "SWB-0003", name: "Bin C - Community Center", type: "Plastic Waste", distance: "0.8 km", fill: 95, status: "Almost Full", lat: 21.1440, lng: 79.0860 },
  { id: "SWB-0004", name: "Bin D - Tech Park", type: "E-Waste", distance: "1.1 km", fill: 40, status: "Available", lat: 21.1510, lng: 79.0930 },
  { id: "SWB-0005", name: "Bin E - Central Avenue", type: "Mixed Waste", distance: "1.3 km", fill: 100, status: "Full", lat: 21.1420, lng: 79.0845 },
];

export const initialComplaints = [
  {
    id: "CMP123456",
    type: "Overflowing Bin",
    category: "Waste Collection Issue",
    location: "Green Park, Block A, Ward 12, Nagpur, Maharashtra - 440022",
    description: "The dustbin near Green Park main gate has been overflowing for 2 days. Kindly take action.",
    submittedOn: "28 May 2024, 10:30 AM",
    status: "In Progress",
    priority: "Medium",
    office: "NMC - Zone 2 Office, Sadar",
    steps: [
      { label: "Submitted", done: true, time: "28 May 2024, 10:30 AM" },
      { label: "Accepted", done: true, time: "28 May 2024, 11:05 AM" },
      { label: "In Progress", done: true, time: "28 May 2024, 11:20 AM" },
      { label: "Resolved", done: false, time: "Pending" },
    ],
  },
];

export const tutorials = [
  { title: "Waste Segregation Starts at Home", level: "Beginner", duration: "1:21", desc: "The 4-bin waste segregation system helps improve recycling.", videoUrl: wasteSegregationVideo, poster: wasteSegregationPoster },
  { title: "How to Reduce Plastic Waste at Home", level: "Beginner", duration: "4:23", desc: "Simple everyday ways to cut down on plastic waste at home.", videoUrl: reducePlasticVideo, poster: reducePlasticPoster },
  { title: "Kitchen Waste to Compost", level: "Beginner", duration: "5:54", desc: "Turn kitchen waste into compost easily, with no bad smells.", videoUrl: compostingVideo, poster: compostingPoster },
  { title: "What is E-Waste Pollution?", level: "Beginner", duration: "6:53", desc: "Learn what causes electronic waste and how to dispose of it responsibly.", videoUrl: ewasteVideo, poster: ewastePoster },
];

export const leaderboard = [
  { name: "Neha Verma", points: 1250, avatar: "https://i.pravatar.cc/100?img=32" },
  { name: "Rohan Mehta", points: 980, avatar: "https://i.pravatar.cc/100?img=51" },
  { name: "Priya Singh", points: 875, avatar: "https://i.pravatar.cc/100?img=45" },
  { name: "Arjun Sharma (You)", points: 500, avatar: "https://i.pravatar.cc/100?img=12", isYou: true },
];

export const initialNotifications = [
  { id: 1, type: "Complaint", title: "Complaint #SW12345 Updated", desc: "Your complaint about 'Overflowing bin near Park Gate' has been assigned to the nearest municipality office.", time: "Today, 10:30 AM", read: false },
  { id: 2, type: "Pickup", title: "Pickup Reminder", desc: "Dry Waste pickup is scheduled tomorrow between 8:00 AM - 10:00 AM.", time: "Yesterday, 09:15 AM", read: false },
  { id: 3, type: "Rewards", title: "500 Points Milestone Reached!", desc: "Congratulations! You've reached 500 points. Claim your reward now.", time: "Yesterday, 06:45 PM", read: false },
  { id: 4, type: "Rewards", title: "Reward Claim Successful", desc: "You have claimed 500 points! Your reward will be credited within 48hrs.", time: "26 May 2025, 04:20 PM", read: true },
  { id: 5, type: "AI & Tips", title: "AI Tip for You!", desc: "Composting kitchen waste can reduce landfill waste by up to 30%.", time: "26 May 2025, 11:10 AM", read: true },
];

export const aiFaqs = [
  "How to segregate waste at home?",
  "What goes in green bin?",
  "How to recycle plastic?",
  "How to dispose of medical waste?",
  "How to start composting?",
];

export const aiKnowledgeBase = [
  // ---------------------------------------------------------------- WET / ORGANIC
  {
    keys: ["wet waste", "organic waste", "green bin", "kitchen waste", "food waste"],
    reply:
      "**Wet waste** (also called organic or biodegradable waste) is anything that decomposes naturally — it goes in the **green bin**.\nIt includes:\n• Fruit and vegetable peels\n• Leftover or spoiled food\n• Tea leaves, coffee grounds, eggshells\n• Garden waste like leaves and flowers\nIt's collected daily since it decomposes fast and can attract pests if left out. Best of all, it can be turned into compost right at home!",
  },
  {
    keys: ["compost", "composting"],
    reply:
      "Composting turns wet waste into nutrient-rich soil. Here's how to start at home:\n1. Collect wet waste in a bin with small holes for airflow.\n2. Layer it with dry waste like dried leaves or shredded paper (roughly 1:3 wet to dry).\n3. Turn the pile every 3-4 days to add oxygen.\n4. Keep it moist but not soggy — like a wrung-out sponge.\n5. In 4-6 weeks it turns into dark, crumbly compost you can use for plants.\nAvoid adding meat, dairy, or oily food — they slow things down and cause odor.",
  },
 
  // ---------------------------------------------------------------- DRY / RECYCLABLE
  {
    keys: ["dry waste", "blue bin", "recyclable"],
    reply:
      "**Dry waste** is non-biodegradable but often recyclable — it goes in the **blue bin**.\nIt includes:\n• Paper, cardboard, newspapers\n• Plastic bottles, containers, wrappers\n• Metal cans and scrap\n• Glass bottles and jars\nMake sure items are clean and dry before disposing — food residue can contaminate an entire batch of recyclables.",
  },
  {
    keys: ["plastic", "recycle plastic"],
    reply:
      "Plastic waste comes mostly from packaging, bottles, and single-use items — it's a major pollutant because it can take 100s of years to break down.\nTo recycle plastic properly:\n1. Rinse out any food or liquid residue.\n2. Check the recycling symbol/number on the item (1-7) — most municipal programs accept types 1 and 2.\n3. Flatten bottles to save space.\n4. Keep plastic bags separate — most curbside programs don't accept them; return them to a store drop-off instead.\nWherever possible, switch to reusable alternatives to cut down plastic waste at the source.",
  },
  {
    keys: ["paper", "cardboard", "newspaper"],
    reply:
      "Paper and cardboard are highly recyclable and one of the easiest materials to divert from landfill.\n• Flatten cardboard boxes to save space.\n• Remove plastic tape, staples, or lamination where possible.\n• Keep paper dry — wet or greasy paper (like used pizza boxes) usually can't be recycled.\nRecycling 1 ton of paper saves about 17 trees and thousands of liters of water.",
  },
  {
    keys: ["glass", "bottle"],
    reply:
      "Glass is 100% recyclable and can be recycled endlessly without losing quality.\n• Rinse bottles and jars before disposal.\n• Remove metal or plastic caps and recycle them separately.\n• Broken glass should be wrapped safely and labeled before disposal to avoid injuries to waste handlers.",
  },
  {
    keys: ["metal", "scrap", "can", "aluminium", "aluminum"],
    reply:
      "Metal waste like cans, foil, and scrap is valuable to recycle — it saves a huge amount of energy compared to producing new metal.\n• Rinse food cans before disposal.\n• Crush cans to save space.\n• Larger scrap metal (old appliances, pipes) is usually best taken to a scrap dealer or e-waste/recycling center rather than a regular bin.",
  },
 
  // ---------------------------------------------------------------- E-WASTE
  {
    keys: ["e-waste", "electronic", "battery", "batteries", "phone", "laptop", "charger"],
    reply:
      "Old batteries should never be thrown in regular bins.\nYou can:\n1. Collect used batteries in a dry container.\n2. Take them to the nearest e-waste collection center.\n3. Many electronic stores also accept old batteries.\nProper disposal helps prevent soil and water pollution. 🌍",
  },
  {
    keys: ["computer", "tv", "television", "appliance", "fridge", "refrigerator"],
    reply:
      "Large electronics and appliances count as **e-waste** and contain materials (like heavy metals and refrigerants) that are hazardous if dumped.\n• Don't put them out with regular dry waste.\n• Contact a certified e-waste recycler or manufacturer take-back program.\n• Many brands offer pickup or exchange discounts when you buy a replacement.\nThis keeps toxic components out of landfills and recovers valuable materials like copper and gold.",
  },
 
  // ---------------------------------------------------------------- HAZARDOUS
  {
    keys: ["hazardous", "chemical", "paint", "pesticide", "toxic"],
    reply:
      "**Hazardous waste** includes anything corrosive, toxic, flammable, or reactive — like paints, pesticides, solvents, and cleaning chemicals.\n• Never pour it down the drain or mix it with regular trash.\n• Keep it in its original container with the label intact.\n• Take it to a designated hazardous-waste collection point (check your city's schedule for collection drives).\nEven small amounts can contaminate large volumes of soil and groundwater.",
  },
  {
    keys: ["bulb", "cfl", "tube light", "fluorescent"],
    reply:
      "CFL bulbs and fluorescent tubes contain small amounts of mercury, so they count as hazardous waste.\n• Don't break them — dispose of them whole.\n• Take them to an e-waste or hazardous-waste collection point, not the regular bin.\n• LED bulbs don't contain mercury but are still best recycled through e-waste centers since they have electronic components.",
  },
 
  // ---------------------------------------------------------------- BIOMEDICAL
  {
    keys: ["medical waste", "biomedical", "syringe", "medicine", "expired medicine", "mask"],
    reply:
      "**Biomedical/medical waste** (used masks, syringes, bandages, expired medicines) can spread infection if mixed with regular waste.\n• Seal it separately in a yellow or marked bag if your city provides one.\n• Never put sharp items like needles loose in the trash — use a puncture-proof container.\n• Return expired or unused medicines to a pharmacy take-back program where available.\nThis protects sanitation workers and prevents contamination.",
  },
 
  // ---------------------------------------------------------------- CONSTRUCTION / TEXTILE
  {
    keys: ["construction", "demolition", "debris", "rubble", "cement"],
    reply:
      "**Construction & demolition (C&D) waste** — bricks, concrete, tiles, wood — is bulky and shouldn't go in household bins.\n• Contact your municipality for a designated C&D waste collection point or skip/dumpster service.\n• Materials like bricks, metal, and wood can often be reused or sold as scrap.\n• Illegal dumping of C&D waste is a major cause of blocked drains and urban flooding.",
  },
  {
    keys: ["clothes", "textile", "fabric", "old clothes"],
    reply:
      "Textile waste (old clothes, fabric scraps) is one of the most under-recycled categories globally.\n• Donate wearable clothes to charities or thrift stores.\n• Worn-out fabric can be repurposed as cleaning rags.\n• Some brands and municipalities run textile take-back/recycling bins — check for one near you before discarding.",
  },
 
  // ---------------------------------------------------------------- GENERAL / AWARENESS
  {
    keys: ["segregate", "segregation", "sort waste", "separate waste"],
    reply:
      "Segregating waste at home is the single biggest thing you can do to help recycling actually work.\n1. Keep at least 2 bins: **wet/green** for organic waste and **dry/blue** for recyclables.\n2. Add a 3rd small bin for hazardous items (batteries, bulbs, chemicals) if your building supports it.\n3. Rinse recyclables before binning so they don't get contaminated by food waste.\n4. Keep e-waste and medical waste completely separate from both.\nProper segregation at the source means less ends up in landfills and more actually gets recycled.",
  },
  {
    keys: ["cause", "why", "landfill", "pollution", "impact", "important"],
    reply:
      "Poor waste management causes serious environmental and health problems:\n• Mixed waste in landfills produces methane, a potent greenhouse gas.\n• Plastic and chemical waste leach into soil and groundwater.\n• Open burning of waste releases toxic air pollutants.\n• Improper disposal of e-waste and batteries releases heavy metals like lead and mercury.\nSegregating and recycling at the household level directly reduces how much waste ends up burned or landfilled.",
  },
  {
    keys: ["reduce", "reuse", "tips", "sustainable", "eco friendly"],
    reply:
      "A few simple habits go a long way:\n• Carry a reusable bag and water bottle to cut single-use plastic.\n• Buy only what you need to reduce food waste.\n• Repair or donate items instead of discarding them.\n• Choose products with minimal or recyclable packaging.\nThe waste hierarchy is: **Reduce → Reuse → Recycle** — reducing consumption always has the biggest impact.",
  },
];