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
      'Yes. When gemini_enabled is false on the backend, POST /chat automatically operates through the built-in offline sustainability rule agent, preserving clarification chips and disposal rule resolution without any external LLM (replies are English-only in this mode; Hindi and Marathi need Gemini).',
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
