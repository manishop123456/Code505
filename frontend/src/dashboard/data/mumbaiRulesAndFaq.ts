import {
  DisposalRule,
  HistoryItem,
  PredictResponse,
  UserStationProfile,
} from '../types';

export const MODEL_INTELLIGENCE_DATA = {
  architecture: 'MobileNetV3-Large',
  overallTestAccuracy: 90.6,
  testMacroF1: 0.831,
  testImages: 2617,
  clarificationRoutedCount: 172,
  clarificationRoutedPercent: 6.6,
  autoClassifiedCount: 2445,
  autoClassifiedSubsetAccuracy: 0.937,
  nonRecyclablePrecisionBefore: 0.539,
  nonRecyclablePrecisionAfter: 0.792,
  classes: [
    {
      name: 'ORGANIC' as const,
      precision: 0.919,
      recall: 0.975,
      f1: 0.946,
      note: 'Strong recall on kitchen peels, coffee grounds, and loose biomass with distinct organic texture cues.',
    },
    {
      name: 'RECYCLABLE' as const,
      precision: 0.951,
      recall: 0.824,
      f1: 0.883,
      note: 'High precision on rigid PET, aluminum cans, glass bottles, and corrugated board when clean and uncrushed.',
    },
    {
      name: 'NON-RECYCLABLE' as const,
      precision: 0.539,
      recall: 0.865,
      f1: 0.664,
      note: 'Smallest training set (sourced from the trash class of the Kaggle Garbage Classification dataset); routing low-confidence cases to chat raised auto-classified precision to 0.792.',
    },
  ],
};

/**
 * 29 Mumbai disposal rules matching the backend inventory:
 * 4 report-aligned rules (needs_verification: false) and
 * 25 rules flagged needs_verification: true ("UNVERIFIED — GENERAL GUIDANCE").
 * Zero invented official BMC locations, bin colours, schedules, or phone numbers.
 */
export const MUMBAI_DISPOSAL_RULES: DisposalRule[] = [
  // --- 4 REPORT-ALIGNED RULES ---
  {
    id: 'rule-01',
    material: 'Kitchen Vegetable Peels & Food Scraps',
    stream: 'WET',
    category: 'ORGANIC',
    prep_steps: [
      'Drain excess liquid or gravy before setting aside.',
      'Remove rubber bands, plastic clips, and foil ties.',
    ],
    dos: [
      'Keep strictly separate from dry packaging.',
      'Route to society Organic Waste Converter (OWC) or home composter if available.',
    ],
    donts: [
      'Do not bag inside non-compostable plastic pouches before composting.',
      'Do not mix with sanitary or dry paper waste.',
    ],
    disposal_instructions:
      'Place in the Wet / Organic biodegradable household stream for daily collection or on-site composting.',
    source: 'SWM Rules 2026 & Code505 Project Report',
    needs_verification: false,
  },
  {
    id: 'rule-02',
    material: 'Spent Coffee Grounds & Loose Tea Leaves',
    stream: 'WET',
    category: 'ORGANIC',
    prep_steps: [
      'Allow grounds or leaves to cool completely.',
      'Remove metal staples or plastic-sealed tea bags before composting.',
    ],
    dos: [
      'Compost directly with carbon-rich dry leaves or shredded unbleached paper.',
      'Drain excess brewed liquid.',
    ],
    donts: [
      'Do not compost nylon or polypropylene pyramid tea sachets.',
      'Do not toss wet grounds into dry recyclable paper.',
    ],
    disposal_instructions:
      'Dispose into the Wet biodegradable stream or home compost bin.',
    source: 'SWM Rules 2026 & Code505 Project Report',
    needs_verification: false,
  },
  {
    id: 'rule-03',
    material: 'Clean PET Bottles & Aluminum Beverage Cans',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: [
      'Empty all remaining beverage completely.',
      'Rinse lightly and let air-dry to prevent contaminating dry paper.',
      'Flatten gently to save storage volume.',
    ],
    dos: [
      'Keep completely dry and free of food residue.',
      'Store with clean dry recyclables for dry waste collection or kabadiwala recovery.',
    ],
    donts: [
      'Do not leave sweet liquids inside bottles.',
      'Do not mix with soiled food containers.',
    ],
    disposal_instructions:
      'Place in the Dry recyclable stream once emptied and dried.',
    source: 'SWM Rules 2026 & Code505 Project Report',
    needs_verification: false,
  },
  {
    id: 'rule-04',
    material: 'Multi-Layer Foil Snack Pouches & PE-Lined Cups',
    stream: 'DRY',
    category: 'NON-RECYCLABLE',
    prep_steps: [
      'Shake out loose crumbs or liquid residue.',
      'Keep dry to prevent odor or leachate.',
    ],
    dos: [
      'Verify whether the pouch has a shiny metallic inner liner.',
      'Segregate away from clean mono-material paper and PET recyclables.',
    ],
    donts: [
      'Do not place PE-lined paper cups in clean paper recycling.',
      'Do not place foil-laminated wrappers in organic compost.',
    ],
    disposal_instructions:
      'Place in the Non-Recyclable / Reject residual stream; bonded polymer-foil layers cannot be separated by standard paper or plastic mills.',
    source: 'SWM Rules 2026 & Code505 Project Report',
    needs_verification: false,
  },

  // --- 25 UNVERIFIED — GENERAL GUIDANCE RULES ---
  {
    id: 'rule-05',
    material: 'Fruit Rinds & Citrus Peels',
    stream: 'WET',
    category: 'ORGANIC',
    prep_steps: ['Chop thick rinds if using a small home composter.', 'Remove fruit stickers.'],
    dos: ['Place with daily wet kitchen waste.', 'Balance citrus acidity with dry browns when home composting.'],
    donts: ['Do not leave plastic produce stickers attached.'],
    disposal_instructions: 'Dispose in the Wet biodegradable stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-06',
    material: 'Garden Trimmings, Fallen Leaves & Flowers',
    stream: 'WET',
    category: 'ORGANIC',
    prep_steps: ['Remove synthetic ribbon, floral foam, and wire.', 'Break bulky stems into shorter lengths.'],
    dos: ['Use dry fallen leaves as brown mulch for composting.', 'Keep natural temple flowers plastic-free.'],
    donts: ['Do not include plastic garlands or cellophane wraps.'],
    disposal_instructions: 'Route to Wet organic waste or society leaf-compost pit.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-07',
    material: 'Eggshells & Nut Shells',
    stream: 'WET',
    category: 'ORGANIC',
    prep_steps: ['Rinse eggshells briefly if storing before collection.', 'Crush shells to accelerate breakdown.'],
    dos: ['Include in wet organic stream or aerobic compost.'],
    donts: ['Do not mix with dry recyclables.'],
    disposal_instructions: 'Place in the Wet biodegradable stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-08',
    material: 'Coconut Shells & Husks',
    stream: 'WET',
    category: 'ORGANIC',
    prep_steps: ['Drain water completely.', 'Set aside bulky shells separately if society OWC shredder cannot process hard shells.'],
    dos: ['Confirm with building housekeeping whether hard coconut shells go separately from soft kitchen wet waste.'],
    donts: ['Do not force hard shells into light-duty kitchen composters.'],
    disposal_instructions: 'Handle via Wet/Garden biomass stream; check local housing-society guidance for bulky shells.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-09',
    material: 'Cooked Food Leftovers & Dairy',
    stream: 'WET',
    category: 'ORGANIC',
    prep_steps: ['Drain excess oils and liquid gravies.', 'Empty out of takeaway containers first.'],
    dos: ['Keep tightly lidded to prevent pests before collection.'],
    donts: ['Do not dispose still sealed inside plastic or foil containers.'],
    disposal_instructions: 'Place unpacked leftovers in the Wet organic stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-10',
    material: 'Clean Corrugated Cardboard Boxes',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Remove shipping labels with heavy plastic sleeves and excess tape.', 'Flatten boxes completely.'],
    dos: ['Keep dry and bundle flat for dry collection or scrap recyclers.'],
    donts: ['Do not recycle cardboard soaked with cooking oil or wet food.'],
    disposal_instructions: 'Place flattened clean cardboard in the Dry recyclable stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-11',
    material: 'Newspapers, Notebooks & Office Paper',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Remove spiral bindings or plastic covers.', 'Stack flat and keep dry.'],
    dos: ['Bundle clean paper separately to maximize fibre value.'],
    donts: ['Do not mix with thermal receipts or wax-coated paper.'],
    disposal_instructions: 'Place in the Dry recyclable stream or hand to local paper recyclers.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-12',
    material: 'HDPE Bottles (Shampoo, Detergent & Milk Jugs)',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Rinse out soap or milk residue thoroughly.', 'Drain and dry before storing.'],
    dos: ['Keep rigid HDPE #2 plastics clean and dry.'],
    donts: ['Do not include bottles containing hazardous chemical concentrates.'],
    disposal_instructions: 'Place clean, dry HDPE containers in the Dry recyclable stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-13',
    material: 'Clean Glass Bottles & Food Jars',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Empty and rinse jars.', 'Remove metal lids and keep both dry.'],
    dos: ['Keep unbroken glass intact for safe handling by waste workers.'],
    donts: ['Do not mix heat-resistant cookware, mirrors, or bulbs with bottle glass.'],
    disposal_instructions: 'Place clean, intact glass containers in the Dry recyclable stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-14',
    material: 'Tin & Steel Food Cans',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Rinse out food residue.', 'Tuck sharp lids safely inside the can before drying.'],
    dos: ['Keep clean metal cans dry for scrap metal recovery.'],
    donts: ['Do not leave jagged edges exposed where handlers can be cut.'],
    disposal_instructions: 'Place rinsed, dry metal cans in the Dry recyclable stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-15',
    material: 'Aseptic Beverage Cartons (Tetra-style)',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Empty liquid fully and rinse once.', 'Flatten corners and push straw back inside if attached.'],
    dos: ['Keep dry for specialized carton recovery channels where available.'],
    donts: ['Do not leave spoilt milk or juice sealed inside.'],
    disposal_instructions: 'Place emptied, dried cartons in the Dry stream or dedicated carton drop-offs.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-16',
    material: 'Clean Rigid PP Takeaway Tubs (#5)',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Scrape food completely.', 'Wash off grease and air-dry.'],
    dos: ['Reuse sturdy tubs before recycling.', 'Ensure zero oil film remains before adding to dry recyclables.'],
    donts: ['Do not add greasy, unwashed containers to dry paper recyclables.'],
    disposal_instructions: 'Wash and dry before placing in the Dry recyclable stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-17',
    material: 'Clean LDPE Milk Pouches & Thick Polybags',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Snip corner cleanly without detaching a tiny plastic triangle.', 'Rinse thoroughly and hang dry.'],
    dos: ['Keep clean, dry LDPE film separate from wet kitchen refuse.'],
    donts: ['Do not leave milk residue inside pouches (causes odour and rejection).'],
    disposal_instructions: 'Include washed, completely dry milk pouches in the Dry stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-18',
    material: 'Clean Aluminum Foil & Foil Trays',
    stream: 'DRY',
    category: 'RECYCLABLE',
    prep_steps: ['Wipe off food particles.', 'Scrunch clean foil into a compact ball so sorters can recover it.'],
    dos: ['Only recycle foil that is genuinely clean.'],
    donts: ['Do not include heavily baked-on or oil-soaked foil in recyclables.'],
    disposal_instructions: 'Clean aluminum goes to Dry recyclables; heavily soiled foil goes to Non-Recyclable residual.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-19',
    material: 'Greasy Pizza Boxes & Oil-Soaked Paper',
    stream: 'DRY',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Tear off the clean lid if unsoiled (can go to dry paper).', 'Keep the grease-soaked base separate.'],
    dos: ['Salvage clean cardboard portions when practical.'],
    donts: ['Do not contaminate clean paper bundles with oil-saturated board.'],
    disposal_instructions: 'Place oil-soaked sections in Non-Recyclable residual (or small pieces in aerobic compost if unbleached and lightly soiled).',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-20',
    material: 'Thermocol / Expanded Polystyrene (EPS)',
    stream: 'DRY',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Keep intact so beads do not crumble into micro-litter.', 'Bag cleanly if brittle.'],
    dos: ['Check if appliance retailers accept EPS packaging back.'],
    donts: ['Do not burn or crumble thermocol outdoors.'],
    disposal_instructions: 'Place in Dry Non-Recyclable stream unless a dedicated EPS take-back channel is available.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-21',
    material: 'Thermal Billing Receipts & Carbon Paper',
    stream: 'DRY',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Keep out of clean office paper stacks.'],
    dos: ['Opt for digital receipts whenever offered.'],
    donts: ['Do not mix glossy thermal paper into clean paper recycling or compost.'],
    disposal_instructions: 'Dispose in the Non-Recyclable residual stream.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-22',
    material: 'Broken Ceramic Mugs, Plates & Porcelain',
    stream: 'DRY',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Wrap sharp shards securely in thick newspaper.', 'Label the wrapped packet clearly as sharp/broken.'],
    dos: ['Protect waste collectors from accidental cuts.'],
    donts: ['Do not mix ceramic with recyclable bottle glass (different melting points).'],
    disposal_instructions: 'Wrap safely and place in Non-Recyclable inert/reject waste.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-23',
    material: 'Soiled Tissues, Paper Napkins & Paper Towels',
    stream: 'DRY',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Keep separate from clean dry paper recyclables.'],
    dos: ['Minimize single-use tissue use with washable cloth napkins.'],
    donts: ['Do not place used tissues in clean paper recycling.'],
    disposal_instructions: 'Place heavily soiled tissues in residual/sanitary stream depending on contamination.',
    source: 'General SWM Segregation Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-24',
    material: 'Used Diapers & Sanitary Pads',
    stream: 'SANITARY',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Wrap securely in newspaper or biodegradable disposal pouch.', 'Mark clearly as sanitary waste.'],
    dos: ['Keep strictly separated from both wet organic and dry recyclable streams.'],
    donts: ['Never flush sanitary pads or diapers down drains.', 'Never leave unwrapped.'],
    disposal_instructions: 'Wrap securely and place in the dedicated Sanitary waste stream.',
    source: 'SWM Rules 2026 General Sanitary Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-25',
    material: 'Used Face Masks, Bandages & Cotton Swabs',
    stream: 'SANITARY',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Snip mask ear-loops to prevent wildlife entanglement.', 'Wrap inside paper bag or newspaper.'],
    dos: ['Segregate into household sanitary waste.'],
    donts: ['Do not drop into dry recyclable plastics or wet waste.'],
    disposal_instructions: 'Wrap securely and dispose in the Sanitary stream.',
    source: 'SWM Rules 2026 General Sanitary Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-26',
    material: 'Household Batteries (AA, AAA, Lithium-Ion)',
    stream: 'SPECIAL CARE',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Tape battery terminals with non-conductive tape to prevent short circuits.', 'Store in a cool, dry container.'],
    dos: ['Hand over only to authorized e-waste / battery take-back collection drives.'],
    donts: ['Never crush, puncture, or discard batteries in regular wet or dry bins.'],
    disposal_instructions: 'Isolate under Special Care / Domestic Hazardous waste for authorized e-waste collection.',
    source: 'SWM Rules 2026 Special Care Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-27',
    material: 'Small E-Waste (Cables, Chargers, Earphones)',
    stream: 'SPECIAL CARE',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Wipe personal data from smart devices.', 'Coil cables neatly and store dry.'],
    dos: ['Accumulate and hand over to authorized e-waste recyclers or brand take-back programs.'],
    donts: ['Do not discard with regular municipal dry waste.'],
    disposal_instructions: 'Segregate as Special Care / E-Waste for authorized collection.',
    source: 'SWM Rules 2026 Special Care Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-28',
    material: 'Expired Medicines & Blister Strips',
    stream: 'SPECIAL CARE',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Keep medicines in original blister packs.', 'Store out of reach of children and pets until handover.'],
    dos: ['Use pharmacy or municipal domestic-hazardous take-back drives where available.'],
    donts: ['Do not flush tablets or syrups down toilets or sinks.'],
    disposal_instructions: 'Keep isolated in the Special Care / Domestic Hazardous stream.',
    source: 'SWM Rules 2026 Special Care Guidance',
    needs_verification: true,
  },
  {
    id: 'rule-29',
    material: 'CFL Bulbs, Tube Lights & Paint / Aerosol Cans',
    stream: 'SPECIAL CARE',
    category: 'NON-RECYCLABLE',
    prep_steps: ['Keep bulbs unbroken in cardboard sleeves.', 'Ensure paint or aerosol containers are tightly capped and not punctured.'],
    dos: ['Store safely separate from household bins until domestic hazardous handover.'],
    donts: ['Never break mercury-containing CFLs or puncture pressurized cans.'],
    disposal_instructions: 'Segregate strictly under Special Care / Domestic Hazardous waste.',
    source: 'SWM Rules 2026 Special Care Guidance',
    needs_verification: true,
  },
];

export interface FaqEntry {
  id: string;
  number: number;
  question: string;
  category: 'Platform' | 'Machine Learning' | 'Segregation & Rules' | 'Privacy & Metrics';
  answer: string;
}

export const FAQ_ITEMS: FaqEntry[] = [
  {
    id: 'faq-01',
    number: 1,
    question: 'What is ReChakra AI?',
    category: 'Platform',
    answer:
      'ReChakra AI (Problem Code505, Team Doctor Doom — TEAM11, TRIGON 2.0) is an environmental intelligence platform combining computer-vision waste classification, explainable AI heatmaps, a scan-aware sustainability assistant, and circular-economy analytics.',
  },
  {
    id: 'faq-02',
    number: 2,
    question: 'What problem does our project solve?',
    category: 'Platform',
    answer:
      'Household waste contamination happens at the moment of disposal when people guess whether multi-layer wrappers, lined cups, or soiled containers are recyclable. ReChakra AI intervenes at the bin with instant visual classification, uncertainty checks, and preparation steps before contamination ruins recoverable streams.',
  },
  {
    id: 'faq-03',
    number: 3,
    question: 'How does image classification work?',
    category: 'Machine Learning',
    answer:
      'Your photograph is validated and downscaled in the browser, then sent to our MobileNetV3-Large classifier via POST /predict. The model returns class probabilities across Organic, Recyclable, and Non-Recyclable, along with a confidence score and uncertainty flag.',
  },
  {
    id: 'faq-04',
    number: 4,
    question: 'What are the three waste categories?',
    category: 'Segregation & Rules',
    answer:
      'The ML classifier outputs three primary categories: ORGANIC (biodegradable kitchen and plant biomass), RECYCLABLE (clean dry PET, paper, cardboard, aluminum, glass), and NON-RECYCLABLE (multi-layer foils, composite laminates, sanitary, and residual reject materials).',
  },
  {
    id: 'faq-05',
    number: 5,
    question: 'Why does the AI sometimes ask clarification questions?',
    category: 'Machine Learning',
    answer:
      'When confidence falls below the model threshold or a material resembles a difficult composite (such as a matte paper pouch that could hide an inner metallic layer), the backend sets needs_clarification = true. Instead of guessing, the Sustainability Assistant asks quick tap-to-answer questions to resolve the exact material.',
  },
  {
    id: 'faq-06',
    number: 6,
    question: 'What is model confidence?',
    category: 'Machine Learning',
    answer:
      'Model confidence is the top predicted probability produced by MobileNetV3-Large for an image. High confidence means the visual features closely match training examples; low confidence triggers our "NOT SURE YET" safety state so ambiguous items are clarified rather than misclassified.',
  },
  {
    id: 'faq-07',
    number: 7,
    question: 'What is Grad-CAM?',
    category: 'Machine Learning',
    answer:
      'Gradient-weighted Class Activation Mapping (Grad-CAM) highlights the regions of your photograph that most strongly influenced the model’s prediction. When explain_enabled is active on the backend, GET /explain/{scan_id} returns a 448×448 attention heatmap so you can inspect what the AI actually focused on.',
  },
  {
    id: 'faq-08',
    number: 8,
    question: 'What are the four SWM Rules 2026 streams?',
    category: 'Segregation & Rules',
    answer:
      'The Sorting Guide organizes guidance around four household streams: WET (biodegradable organics), DRY (clean recyclables and dry residuals), SANITARY (wrapped personal hygiene waste), and SPECIAL CARE (domestic hazardous items such as batteries, e-waste, expired medicines, and CFLs).',
  },
  {
    id: 'faq-09',
    number: 9,
    question: 'What does unverified disposal guidance mean?',
    category: 'Segregation & Rules',
    answer:
      'Of the 29 Mumbai disposal rules in our backend, 25 are flagged needs_verification = true and labeled "UNVERIFIED — GENERAL GUIDANCE". This means the steps reflect sound general segregation practice but have not yet been audited against an official municipal ward circular—we never fabricate BMC bin colours, drop-off addresses, or schedules.',
  },
  {
    id: 'faq-10',
    number: 10,
    question: 'What is circular economy?',
    category: 'Platform',
    answer:
      'A circular economy keeps materials circulating at their highest practical utility through five stages—Identify, Separate, Recover, Reuse, and Repeat—turning kitchen organics into compost and clean dry packaging into feedstock rather than mixed landfill mass.',
  },
  {
    id: 'faq-11',
    number: 11,
    question: 'How is diversion rate calculated?',
    category: 'Privacy & Metrics',
    answer:
      'Diversion rate is the share of classified/logged items routed into recoverable streams (Organic + Recyclable) divided by total items. It also powers the Overview Doomsday Clock visual metaphor: minutesToMidnight = 2 + (13 × diversion_rate), ranging from 2 to 15 minutes.',
  },
  {
    id: 'faq-12',
    number: 12,
    question: 'Is CO2 saving an exact measurement?',
    category: 'Privacy & Metrics',
    answer:
      'No. Every CO₂ figure in ReChakra AI is strictly an estimate derived from typical material weight and lifecycle diversion factors, not a metered carbon audit. It is always labeled as an estimate.',
  },
  {
    id: 'faq-13',
    number: 13,
    question: 'What happens to special-care waste?',
    category: 'Segregation & Rules',
    answer:
      'Special-care items—including batteries, small electronics, expired medicines, and mercury bulbs—must be isolated from regular wet and dry bins and handed over only to authorized e-waste or domestic hazardous collection channels.',
  },
  {
    id: 'faq-14',
    number: 14,
    question: 'Does the AI work without Gemini?',
    category: 'Machine Learning',
    answer:
      'Yes. When gemini_enabled is false on the backend, POST /chat automatically operates through the built-in offline sustainability rule agent, preserving clarification chips, multilingual support (en, hi, mr), and disposal rule resolution without external LLM dependency.',
  },
  {
    id: 'faq-15',
    number: 15,
    question: 'How is scan history stored?',
    category: 'Privacy & Metrics',
    answer:
      'ReChakra AI uses an anonymous device UUID generated once in your browser’s localStorage and sent via the X-Device-Id header. There are no email accounts or passwords; your backend history is associated strictly with that anonymous device identifier.',
  },
];

export const SUGGESTED_ASSISTANT_QUESTIONS = [
  'How should I dispose of this item?',
  'Why did the AI classify this as recyclable?',
  'Does this material need cleaning?',
  'What happens after recycling?',
  'How can I reduce waste contamination?',
  'Explain my latest photo analysis.',
  'How does the Doomsday Clock work?',
];

export const DEMO_SCAN_PRESETS: PredictResponse[] = [
  {
    scan_id: 'demo-scan-organic-01',
    category: 'ORGANIC',
    material_name: 'Spent Coffee Grounds & Unbleached Filter',
    bin_label: 'Wet / Organic Bin',
    confidence: 96.4,
    top_predictions: [
      { category: 'ORGANIC', label: 'Organic — Biomass / Coffee Grounds', probability: 96.4 },
      { category: 'NON-RECYCLABLE', label: 'Non-Recyclable — Soiled Composite', probability: 2.5 },
      { category: 'RECYCLABLE', label: 'Recyclable — Dry Paper Fibre', probability: 1.1 },
    ],
    explanation:
      'High-contrast granular organic texture and moisture tone strongly match biodegradable kitchen biomass in MobileNetV3-Large.',
    disposal_guidance:
      'Place directly into the Wet / Organic biodegradable stream or household aerobic composter.',
    prep_steps: [
      'Allow grounds to cool and drain excess brewed liquid.',
      'Ensure no metal staple or plastic pod shell is mixed in.',
      'Compost with dry shredded leaves or place in daily wet bin.',
    ],
    dos: [
      'Drain excess moisture before placing in the Wet stream.',
      'Compost alongside carbon-rich dry leaves or unbleached paper.',
    ],
    donts: [
      'Do not mix with nylon or plastic-sealed tea sachets.',
      'Do not toss wet grounds into dry recyclable paper.',
    ],
    reuse_tip:
      'Dry a small bowl of spent coffee grounds and place it in your refrigerator for 3–5 days as a natural odour absorber before composting.',
    unverified_guidance: false,
    needs_clarification: false,
    is_special_care: false,
    explain_enabled: true,
    stream: 'WET',
    is_demo: true,
    image_url: '/src/assets/images/waste_organic_coffee_1797064522983.jpg',
    created_at: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
  },
  {
    scan_id: 'demo-scan-recyclable-02',
    category: 'RECYCLABLE',
    material_name: 'Clear PET #1 Bottle & Aluminum Can',
    bin_label: 'Dry Recyclable Bin',
    confidence: 94.8,
    top_predictions: [
      { category: 'RECYCLABLE', label: 'Recyclable — Clean PET & Aluminum', probability: 94.8 },
      { category: 'NON-RECYCLABLE', label: 'Non-Recyclable — Multi-Layer Wrap', probability: 3.9 },
      { category: 'ORGANIC', label: 'Organic — Kitchen Residue', probability: 1.3 },
    ],
    explanation:
      'Specular polymer contours and clean metallic reflection match rigid Dry recyclable packaging with high confidence.',
    disposal_guidance:
      'Empty, rinse briefly, dry completely, and place in the Dry recyclable stream.',
    prep_steps: [
      'Empty all liquid contents before disposal.',
      'Rinse lightly and let air-dry so adjacent paper stays uncontaminated.',
      'Crush gently to conserve storage space.',
    ],
    dos: [
      'Keep bottles and cans completely empty and dry.',
      'Store with clean dry recyclables for material recovery.',
    ],
    donts: [
      'Do not leave sugary liquid inside containers.',
      'Do not mix with greasy takeaway containers or wet scraps.',
    ],
    reuse_tip:
      'Cut a clean PET bottle halfway to make a self-watering herb planter or funnel for balcony gardening before eventually recycling the polymer.',
    unverified_guidance: false,
    needs_clarification: false,
    is_special_care: false,
    explain_enabled: true,
    stream: 'DRY',
    is_demo: true,
    image_url: '/src/assets/images/waste_recyclable_bottle_1797064524691.jpg',
    created_at: new Date(Date.now() - 1000 * 60 * 52).toISOString(),
  },
  {
    scan_id: 'demo-scan-cardboard-03',
    category: 'RECYCLABLE',
    material_name: 'Corrugated Shipping Carton',
    bin_label: 'Dry Recyclable Bin',
    confidence: 92.6,
    top_predictions: [
      { category: 'RECYCLABLE', label: 'Recyclable — Corrugated Kraft Board', probability: 92.6 },
      { category: 'ORGANIC', label: 'Organic — Uncoated Cellulose', probability: 4.8 },
      { category: 'NON-RECYCLABLE', label: 'Non-Recyclable — Oil-Soaked Board', probability: 2.6 },
    ],
    explanation:
      'Ribbed kraft fibre flutes and dry matte carton folds strongly match clean Dry paperboard recyclables.',
    disposal_guidance:
      'Remove heavy plastic tape sleeves, flatten completely, and bundle with clean Dry paper recyclables.',
    prep_steps: [
      'Peel off plastic shipping pouches and foam inserts.',
      'Flatten the carton along its creases so it stays compact and dry.',
      'Keep away from kitchen moisture and cooking oil.',
    ],
    dos: [
      'Bundle flat cardboard neatly for dry collection or local kabadiwala recovery.',
      'Keep corrugated board dry to preserve fibre strength.',
    ],
    donts: [
      'Do not include cardboard soaked in grease or food spills.',
      'Do not leave bubble-wrap mailers inside flattened boxes.',
    ],
    reuse_tip:
      'Reuse sturdy shipping boxes for return parcels, closet drawer dividers, or moving storage before sending flat panels to paper recycling.',
    unverified_guidance: true,
    needs_clarification: false,
    is_special_care: false,
    explain_enabled: true,
    stream: 'DRY',
    is_demo: true,
    image_url: '/src/assets/images/waste_recyclable_cardboard_1797070387266.jpg',
    created_at: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
  },
  {
    scan_id: 'demo-scan-nonrec-04',
    category: 'NON-RECYCLABLE',
    material_name: 'PE-Lined Coffee Cup & Foil Wrapper',
    bin_label: 'Non-Recyclable Residual',
    confidence: 91.2,
    top_predictions: [
      { category: 'NON-RECYCLABLE', label: 'Non-Recyclable — Bonded Laminate', probability: 91.2 },
      { category: 'RECYCLABLE', label: 'Recyclable — Uncoated Paperboard', probability: 6.4 },
      { category: 'ORGANIC', label: 'Organic — Wet Residual Fibre', probability: 2.4 },
    ],
    explanation:
      'Glossy inner waterproof barrier and crimped metallic laminate edges indicate bonded multi-layer material that standard mills reject.',
    disposal_guidance:
      'Keep dry and place in the Non-Recyclable residual stream; separate any clean plastic lid if mono-material.',
    prep_steps: [
      'Empty remaining beverage completely.',
      'Remove recyclable cardboard sleeve if dry and clean.',
      'Place laminated cup and foil wrapper in Non-Recyclable residual.',
    ],
    dos: [
      'Separate dry uncoated outer cardboard sleeves if present.',
      'Keep laminated packaging out of clean paper bundles.',
    ],
    donts: [
      'Do not place PE-lined paper cups in paper recycling.',
      'Do not discard foil wrappers into organic compost.',
    ],
    reuse_tip:
      'Carry a reusable insulated stainless-steel tumbler on your next café run—single-use PE-lined cups cannot be repulped by standard mills.',
    unverified_guidance: true,
    needs_clarification: false,
    is_special_care: false,
    explain_enabled: true,
    stream: 'DRY',
    is_demo: true,
    image_url: '/src/assets/images/waste_nonrecyclable_cup_1797064525400.jpg',
    created_at: new Date(Date.now() - 1000 * 60 * 140).toISOString(),
  },
  {
    scan_id: 'demo-scan-clarify-05',
    category: 'NON-RECYCLABLE',
    material_name: 'Matte Kraft-Look Stand-Up Pouch',
    bin_label: 'Needs Clarification',
    confidence: 58.6,
    top_predictions: [
      { category: 'NON-RECYCLABLE', label: 'Non-Recyclable — Foil-Lined Pouch', probability: 58.6 },
      { category: 'RECYCLABLE', label: 'Recyclable — Uncoated Kraft Paper', probability: 34.1 },
      { category: 'ORGANIC', label: 'Organic — Compostable Cellulose', probability: 7.3 },
    ],
    explanation:
      'Exterior kraft paper texture overlaps with both uncoated recyclable paper and multi-layer foil-lined snack pouches. Confidence is below threshold.',
    disposal_guidance:
      'Not sure yet — answer up to 2 quick questions with the Assistant to confirm the exact bin.',
    prep_steps: [
      'Inspect the inside of the pouch for a shiny silver or smooth plastic layer.',
      'Check whether the paper surface has food oil or grease stains.',
    ],
    dos: [
      'Check the interior surface before sorting into paper recycling.',
      'Answer the quick clarification questions to lock in the right bin.',
    ],
    donts: [
      'Do not guess and drop foil-lined pouches into clean dry paper.',
      'Do not confirm disposal until the final bin is determined.',
    ],
    reuse_tip:
      'Clean zip-seal stand-up pouches can be wiped dry and reused once or twice to store travel cables, screws, or dry craft parts.',
    unverified_guidance: true,
    needs_clarification: true,
    clarification_prompt:
      'Question 1 of 2: Does the inside of this kraft pouch have a shiny metallic foil or smooth plastic moisture liner?',
    clarification_chips: [
      'Yes — shiny foil or plastic liner inside',
      'No — plain paper inside and out',
      'Not sure — it feels matte',
    ],
    is_special_care: false,
    explain_enabled: true,
    stream: 'DRY',
    is_demo: true,
    image_url: '/src/assets/images/waste_ambiguous_packaging_1797064525385.jpg',
    created_at: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
  },
];

export const DEMO_INITIAL_HISTORY: HistoryItem[] = [
  {
    scan_id: 'demo-hist-108',
    image_url: '/src/assets/images/waste_recyclable_bottle_1797064524691.jpg',
    item_name: 'Clear PET Water Bottle (Awaiting Disposal)',
    category: 'RECYCLABLE',
    confidence: 93.5,
    timestamp: new Date(Date.now() - 1000 * 60 * 9).toISOString(),
    needs_clarification: false,
    clarified: false,
    confirmed_disposal: false,
    is_special_care: false,
    stream: 'DRY',
    co2_estimate_kg: 0.34,
  },
  {
    scan_id: 'demo-hist-101',
    image_url: '/src/assets/images/waste_organic_coffee_1797064522983.jpg',
    item_name: 'Spent Coffee Grounds & Filter',
    category: 'ORGANIC',
    confidence: 96.4,
    timestamp: new Date(Date.now() - 1000 * 60 * 24).toISOString(),
    needs_clarification: false,
    clarified: false,
    confirmed_disposal: true,
    is_special_care: false,
    stream: 'WET',
    co2_estimate_kg: 0.19,
  },
  {
    scan_id: 'demo-hist-102',
    image_url: '/src/assets/images/waste_recyclable_bottle_1797064524691.jpg',
    item_name: 'Clear PET #1 Beverage Bottle',
    category: 'RECYCLABLE',
    confidence: 94.8,
    timestamp: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    needs_clarification: false,
    clarified: false,
    confirmed_disposal: true,
    is_special_care: false,
    stream: 'DRY',
    co2_estimate_kg: 0.34,
  },
  {
    scan_id: 'demo-hist-103',
    image_url: '/src/assets/images/waste_organic_produce_1797070384551.jpg',
    item_name: 'Kitchen Vegetable Peels',
    category: 'ORGANIC',
    confidence: 97.1,
    timestamp: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
    needs_clarification: false,
    clarified: false,
    confirmed_disposal: true,
    is_special_care: false,
    stream: 'WET',
    co2_estimate_kg: 0.27,
  },
  {
    scan_id: 'demo-hist-104',
    image_url: '/src/assets/images/waste_recyclable_cardboard_1797070387266.jpg',
    item_name: 'Flattened Shipping Carton',
    category: 'RECYCLABLE',
    confidence: 92.6,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 14).toISOString(),
    needs_clarification: false,
    clarified: false,
    confirmed_disposal: true,
    is_special_care: false,
    stream: 'DRY',
    co2_estimate_kg: 0.42,
  },
  {
    scan_id: 'demo-hist-105',
    image_url: '/src/assets/images/waste_ambiguous_packaging_1797064525385.jpg',
    item_name: 'Foil-Lined Kraft Snack Pouch',
    category: 'NON-RECYCLABLE',
    confidence: 61.2,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 22).toISOString(),
    needs_clarification: true,
    clarified: true,
    confirmed_disposal: true,
    is_special_care: false,
    stream: 'DRY',
    co2_estimate_kg: 0.0,
  },
  {
    scan_id: 'demo-hist-106',
    image_url: '/src/assets/images/waste_nonrecyclable_cup_1797064525400.jpg',
    item_name: 'PE-Lined Coffee Cup',
    category: 'NON-RECYCLABLE',
    confidence: 91.2,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 30).toISOString(),
    needs_clarification: false,
    clarified: false,
    confirmed_disposal: false,
    is_special_care: false,
    stream: 'DRY',
    co2_estimate_kg: 0.0,
  },
  {
    scan_id: 'demo-hist-107',
    image_url: null,
    item_name: 'Depleted AA Alkaline Batteries (2x)',
    category: 'NON-RECYCLABLE',
    confidence: 88.4,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    needs_clarification: false,
    clarified: false,
    confirmed_disposal: true,
    is_special_care: true,
    stream: 'SPECIAL CARE',
    co2_estimate_kg: 0.08,
  },
];

export function computeDemoProfile(
  deviceId: string,
  history: HistoryItem[],
  feedbackCount: number
): UserStationProfile {
  const totalScans = history.length;
  const confirmed = history.filter((h) => h.confirmed_disposal);
  const isSpecial = (h: HistoryItem) =>
    Boolean(h.is_special_care) || h.stream === 'SPECIAL CARE';

  // Category disposal counts are strictly derived from CONFIRMED disposals.
  // Special-care waste is tracked separately so it is never miscounted as ordinary landfill waste.
  const specialCareCount = confirmed.filter(isSpecial).length;
  const ordinaryConfirmed = confirmed.filter((h) => !isSpecial(h));
  const organicCount = ordinaryConfirmed.filter((h) => h.category === 'ORGANIC').length;
  const recyclableCount = ordinaryConfirmed.filter((h) => h.category === 'RECYCLABLE').length;
  const nonRecyclableCount = ordinaryConfirmed.filter(
    (h) => h.category === 'NON-RECYCLABLE'
  ).length;

  const diverted = organicCount + recyclableCount;
  const diversionRate =
    ordinaryConfirmed.length > 0 ? diverted / ordinaryConfirmed.length : 0;
  const itemsLogged = confirmed.length;
  const rank =
    itemsLogged >= 15 ? 'GUARDIAN' : itemsLogged >= 5 ? 'OPERATIVE' : 'ROOKIE';
  const co2Est = Number(
    confirmed.reduce((sum, item) => sum + (item.co2_estimate_kg ?? 0), 0).toFixed(2)
  );

  return {
    device_id: deviceId,
    items_logged: itemsLogged,
    streak_days: itemsLogged > 0 ? 4 : 0,
    rank,
    total_scans: totalScans,
    organic_count: organicCount,
    recyclable_count: recyclableCount,
    non_recyclable_count: nonRecyclableCount,
    special_care_count: specialCareCount,
    diversion_rate: diversionRate,
    feedback_count: feedbackCount,
    co2_saved_estimate_kg: co2Est,
  };
}
