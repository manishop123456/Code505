import {
  ChatMessage,
  DisposalRecommendation,
  MaterialGuideItem,
  ScanHistoryRecord,
  ScanSample,
  UserPreferences,
  WasteCategory,
} from '../types';

export const CATEGORY_META: Record<
  WasteCategory,
  {
    label: string;
    shortName: string;
    accentHex: string;
    textClass: string;
    subtleBgClass: string;
    borderClass: string;
    barClass: string;
    binLabel: string;
    description: string;
  }
> = {
  ORGANIC: {
    label: 'ORGANIC',
    shortName: 'Organic',
    accentHex: '#10B981',
    textClass: 'text-emerald-400',
    subtleBgClass: 'bg-emerald-500/10',
    borderClass: 'border-emerald-500/25',
    barClass: 'bg-emerald-400',
    binLabel: 'Wet Waste / Organics Bin (Green)',
    description:
      'Biodegradable kitchen scraps, plant trimmings, and unbleached cellulose fiber.',
  },
  RECYCLABLE: {
    label: 'RECYCLABLE',
    shortName: 'Recyclable',
    accentHex: '#38BDF8',
    textClass: 'text-sky-400',
    subtleBgClass: 'bg-sky-500/10',
    borderClass: 'border-sky-500/25',
    barClass: 'bg-sky-400',
    binLabel: 'Dry Recyclables Stream (Blue)',
    description:
      'Clean rigid PET/HDPE plastics, aluminum, steel, clear glass, and dry corrugated board.',
  },
  'NON-RECYCLABLE': {
    label: 'NON-RECYCLABLE',
    shortName: 'Non-Recyclable',
    accentHex: '#F59E0B',
    textClass: 'text-amber-400',
    subtleBgClass: 'bg-amber-500/10',
    borderClass: 'border-amber-500/25',
    barClass: 'bg-amber-400',
    binLabel: 'Residual / Non-Recyclable Dry Waste',
    description:
      'Multi-layer bonded foil wrappers, plastic-lined paper cups, and soiled composite packaging.',
  },
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  enableEngagement: true,
  weeklyGoalItems: 15,
  reducedMotionOverride: false,
  showVerificationBadges: true,
  regionLabel: 'Mumbai Metropolitan Guidance (Report Draft)',
};

export const DEMO_SCAN_SAMPLES: ScanSample[] = [
  {
    id: 'organic-coffee',
    shortLabel: 'Organic',
    title: 'Espresso Grounds, Citrus Peel & Unbleached Filter',
    materialSummary: 'Wet kitchen biomass · Unbleached cellulose · Zero synthetic lining',
    imageUrl: '/src/assets/images/waste_organic_coffee_1797064522983.jpg',
    category: 'ORGANIC',
    confidence: 96,
    topPredictions: [
      {
        label: 'Organic Kitchen Biomass',
        category: 'ORGANIC',
        probability: 96,
        note: 'High moisture organic texture with unbleached paper fiber.',
      },
      {
        label: 'Dry Paper Fiber',
        category: 'RECYCLABLE',
        probability: 3,
        note: 'Filter is wet/food-soiled, excluding it from dry paper recovery.',
      },
      {
        label: 'Composite Filter Pod',
        category: 'NON-RECYCLABLE',
        probability: 1,
        note: 'No plastic mesh or foil rim detected.',
      },
    ],
    binName: 'Green Wet Waste / Compost Stream',
    verificationStatus: 'verified',
    estimatedWeightKg: 0.24,
    co2SavedKg: 0.42,
    prepChecklist: [
      'Drain excess liquid so the wet-waste caddy stays aerated and odor-controlled.',
      'Place coffee grounds, citrus peel, and unbleached filter together into Wet Waste.',
      'Ensure no synthetic nylon tea bags, foil sachets, or plastic stirrers are mixed in.',
    ],
    circularTip:
      'Diverting wet organics into composting or biomethanation prevents anaerobic landfill methane and produces nutrient-rich soil conditioner.',
  },
  {
    id: 'recyclable-pet-alu',
    shortLabel: 'Recyclable',
    title: 'Clear PET #1 Bottle & Brushed Aluminum Can',
    materialSummary: 'Polyethylene terephthalate (#1) · 3004 Aluminum alloy · Clean dry state',
    imageUrl: '/src/assets/images/waste_recyclable_bottle_1797064524691.jpg',
    category: 'RECYCLABLE',
    confidence: 94,
    topPredictions: [
      {
        label: 'Clean Rigid PET & Aluminum',
        category: 'RECYCLABLE',
        probability: 94,
        note: 'Distinct specular polymer ridges and brushed aluminum wall.',
      },
      {
        label: 'Multi-Layer Beverage Carton',
        category: 'NON-RECYCLABLE',
        probability: 4,
        note: 'Single-material wall profile rules out bonded cartons.',
      },
      {
        label: 'Organic Residue Contamination',
        category: 'ORGANIC',
        probability: 2,
        note: 'Minimal moisture detected; quick rinse recommended.',
      },
    ],
    binName: 'Dry Recyclables Stream (Clean & Dry)',
    verificationStatus: 'verified',
    estimatedWeightKg: 0.11,
    co2SavedKg: 0.68,
    prepChecklist: [
      'Empty remaining beverage completely and give a quick splash rinse.',
      'Air-dry briefly before placing into Dry Recyclables to avoid wetting paper streams.',
      'Keep bottle cap fastened onto the empty PET bottle so small caps are recovered.',
    ],
    circularTip:
      'Recovering clean aluminum uses up to 95% less energy than primary smelting and supports continuous closed-loop remelting.',
  },
  {
    id: 'nonrecyclable-cup',
    shortLabel: 'Non-Recyclable',
    title: 'PE-Lined Coffee Cup & Multi-Layer Foil Wrapper',
    materialSummary: 'Polyethylene-bonded paperboard · Metallized BOPP snack film',
    imageUrl: '/src/assets/images/waste_nonrecyclable_cup_1797064525400.jpg',
    category: 'NON-RECYCLABLE',
    confidence: 91,
    topPredictions: [
      {
        label: 'Multi-Layer / Coated Composite',
        category: 'NON-RECYCLABLE',
        probability: 91,
        note: 'Bonded waterproof inner polymer layer and metallized film crease.',
      },
      {
        label: 'Clean Paperboard Cup',
        category: 'RECYCLABLE',
        probability: 7,
        note: 'Inner PE barrier prevents standard paper-mill pulping.',
      },
      {
        label: 'Compostable Fiber Cup',
        category: 'ORGANIC',
        probability: 2,
        note: 'No certified compostable marking visible on outer sleeve.',
      },
    ],
    binName: 'Residual Dry Waste (Check Local MLP Drop-Off)',
    verificationStatus: 'pending_verification',
    estimatedWeightKg: 0.08,
    co2SavedKg: 0.05,
    prepChecklist: [
      'Empty remaining liquid and check if the lid carries a clean #5 PP mark for dry recycling.',
      'Keep PE-lined paper cups and torn metallized snack wrappers out of wet compost.',
      'Place bonded multi-layer items in residual dry waste unless an MLP collection drive is active locally.',
    ],
    circularTip:
      'Multi-layer plastics (MLP) are difficult to separate mechanically. Switching to a reusable insulated tumbler avoids ~140 coated cups per year.',
  },
  {
    id: 'ambiguous-pouch',
    shortLabel: 'Low Confidence',
    title: 'Kraft Coffee Pouch with Metallic Inner Barrier',
    materialSummary: 'Matte kraft outer · Unverified inner barrier · Degassing valve',
    imageUrl: '/src/assets/images/waste_ambiguous_packaging_1797064525385.jpg',
    category: 'NON-RECYCLABLE',
    confidence: 58,
    isLowConfidence: true,
    topPredictions: [
      {
        label: 'Foil-Laminated Multi-Layer Pouch',
        category: 'NON-RECYCLABLE',
        probability: 58,
        note: 'Metallic specular sheen inside torn seam suggests bonded barrier.',
      },
      {
        label: 'Mono-PE (#4) Recyclable Pouch',
        category: 'RECYCLABLE',
        probability: 25,
        note: 'Some modern roaster pouches use single-polymer film with drop-off codes.',
      },
      {
        label: 'Certified Industrial Compostable PLA',
        category: 'ORGANIC',
        probability: 17,
        note: 'Kraft exterior resembles plant-based PLA lined pouches; verify bottom stamp.',
      },
    ],
    binName: 'Manual Verification Required Before Sorting',
    verificationStatus: 'pending_verification',
    estimatedWeightKg: 0.06,
    co2SavedKg: 0.14,
    prepChecklist: [
      'Visual certainty is below the 75% auto-sort threshold — inspect the underside certification stamp.',
      'Tear a small corner edge: bonded metallic foil holds its crease, whereas mono-PE stretches.',
      'Select the matching profile below or consult the ReChakra AI Assistant before disposal.',
    ],
    circularTip:
      'Verifying uncertain composite pouches prevents "wish-cycling," protecting dry recycling bales from downgrading or rejection.',
    clarificationQuestion:
      'Check the inner tear seam and bottom printing. Which material profile matches this pouch?',
    clarificationOptions: [
      {
        id: 'bonded-foil',
        label: 'Bonded metallic foil barrier (holds sharp crease, no recycle code)',
        detail: 'Standard multi-layer kraft + aluminum foil laminate.',
        resolvedCategory: 'NON-RECYCLABLE',
        resolvedConfidence: 93,
        resolvedBin: 'Residual Dry Waste (MLP Stream if Available)',
        resolvedSteps: [
          'Empty loose coffee beans into your Wet Waste organics stream.',
          'Place the foil-laminated pouch in residual dry waste (keep out of paper recycling).',
          'Prefer refillable tins or certified mono-material pouches on future purchases.',
        ],
        resolvedCircularTip:
          'Preventing foil laminates from entering paper pulpers preserves fiber quality across the entire recycling batch.',
      },
      {
        id: 'certified-compostable',
        label: 'Marked Certified Compostable (ISO 17088 / EN 13432) PLA liner',
        detail: 'Plant-based barrier film designated for industrial composting.',
        resolvedCategory: 'ORGANIC',
        resolvedConfidence: 90,
        resolvedBin: 'Industrial Compost / Verified Organics Drop-Off',
        resolvedSteps: [
          'Remove the rigid degassing valve if packaging states it is non-compostable.',
          'Route to commercial composting rather than home soil unless marked Home Compostable.',
          'Verify local Mumbai ward acceptance for bio-plastic pouches before mixing with kitchen wet waste.',
        ],
        resolvedCircularTip:
          'Certified bio-polymers require sustained industrial composting heat (55–65°C) to break down completely.',
      },
      {
        id: 'mono-pe-dropoff',
        label: 'Marked #4 LDPE Mono-Material Film',
        detail: 'Single-resin flexible film accepted by dry plastic recyclers.',
        resolvedCategory: 'RECYCLABLE',
        resolvedConfidence: 88,
        resolvedBin: 'Dry Clean Plastic Film Collection',
        resolvedSteps: [
          'Brush out dry coffee residue so the pouch interior is clean.',
          'Bundle with clean, dry #2/#4 flexible plastic films for dedicated dry collection.',
          'Do not mix wet or greasy films into dry recycling bags.',
        ],
        resolvedCircularTip:
          'Clean mono-polymer films can be pelletized into secondary industrial liners and composite lumber.',
      },
    ],
  },
  {
    id: 'organic-produce',
    shortLabel: 'Kitchen Peels',
    title: 'Vegetable Peelings, Herb Stems & Banana Peel',
    materialSummary: 'Raw plant biomass · High nitrogen & potassium · Zero contamination',
    imageUrl: '/src/assets/images/waste_organic_produce_1797070384551.jpg',
    category: 'ORGANIC',
    confidence: 98,
    topPredictions: [
      {
        label: 'Fresh Produce & Plant Trimmings',
        category: 'ORGANIC',
        probability: 98,
        note: 'Distinct chlorophyll stems, vegetable peels, and fruit skin.',
      },
      {
        label: 'Yard / Garden Biomass',
        category: 'ORGANIC',
        probability: 1.5,
        note: 'Compatible with both home aerobic and society composting.',
      },
      {
        label: 'Soiled Food Packaging',
        category: 'NON-RECYCLABLE',
        probability: 0.5,
        note: 'No plastic produce stickers or elastic bands detected.',
      },
    ],
    binName: 'Green Wet Waste / Society Composter',
    verificationStatus: 'verified',
    estimatedWeightKg: 0.36,
    co2SavedKg: 0.59,
    prepChecklist: [
      'Remove any small plastic PLU fruit stickers or rubber bands from herb bunches.',
      'Chop larger fibrous peels if using a compact balcony or housing-society composter.',
      'Keep strictly in the Wet Waste bin without tying inside non-compostable plastic bags.',
    ],
    circularTip:
      'Raw kitchen peels are ideal green feedstock for society-level OWC (Organic Waste Converters), turning daily scraps into garden compost in 3–4 weeks.',
  },
  {
    id: 'recyclable-cardboard',
    shortLabel: 'Board & Glass',
    title: 'Flattened Corrugated Carton & Rinsed Glass Jar',
    materialSummary: 'Dry kraft corrugated fiber · Clear soda-lime glass · Metal twist lid',
    imageUrl: '/src/assets/images/waste_recyclable_cardboard_1797070387266.jpg',
    category: 'RECYCLABLE',
    confidence: 95,
    topPredictions: [
      {
        label: 'Dry Corrugated Cardboard & Glass',
        category: 'RECYCLABLE',
        probability: 95,
        note: 'Clean dry kraft flutes and transparent rigid glass vessel.',
      },
      {
        label: 'Grease-Soiled Food Box',
        category: 'ORGANIC',
        probability: 3,
        note: 'Surface shows zero oil staining, keeping fiber fully recyclable.',
      },
      {
        label: 'Laminated Packaging',
        category: 'NON-RECYCLABLE',
        probability: 2,
        note: 'Uncoated kraft exterior without glossy plastic lamination.',
      },
    ],
    binName: 'Dry Recyclables Stream (Keep Dry & Intact)',
    verificationStatus: 'verified',
    estimatedWeightKg: 0.54,
    co2SavedKg: 0.92,
    prepChecklist: [
      'Flatten corrugated cartons completely and peel away heavy plastic packing tape where practical.',
      'Rinse food jars thoroughly and let them dry; keep the metal lid separate or loosely grouped with dry recyclables.',
      'Store cardboard away from rain or wet waste so cellulose fibers retain recycling value.',
    ],
    circularTip:
      'Glass can be endlessly re-melted without purity loss, while clean kraft corrugated fibers can be repulped 5–7 times into new packaging.',
  },
];

export const INITIAL_SCAN_HISTORY: ScanHistoryRecord[] = [
  {
    id: 'hist-demo-1',
    sampleId: 'organic-produce',
    title: 'Vegetable Peelings, Herb Stems & Banana Peel',
    materialSummary: 'Raw plant biomass · High nitrogen · Zero contamination',
    imageUrl: '/src/assets/images/waste_organic_produce_1797070384551.jpg',
    category: 'ORGANIC',
    confidence: 98,
    binName: 'Green Wet Waste / Society Composter',
    weightKg: 0.36,
    co2SavedKg: 0.59,
    scanDateLabel: 'Demo Record · Sample 01',
    status: 'Logged (Demo)',
    prepChecklist: DEMO_SCAN_SAMPLES[4].prepChecklist,
    circularTip: DEMO_SCAN_SAMPLES[4].circularTip,
    topPredictions: DEMO_SCAN_SAMPLES[4].topPredictions,
    verificationStatus: 'verified',
    isSessionRecord: false,
  },
  {
    id: 'hist-demo-2',
    sampleId: 'recyclable-pet-alu',
    title: 'Clear PET #1 Bottle & Brushed Aluminum Can',
    materialSummary: 'PET #1 polymer · 3004 Aluminum alloy · Rinsed',
    imageUrl: '/src/assets/images/waste_recyclable_bottle_1797064524691.jpg',
    category: 'RECYCLABLE',
    confidence: 94,
    binName: 'Dry Recyclables Stream (Clean & Dry)',
    weightKg: 0.11,
    co2SavedKg: 0.68,
    scanDateLabel: 'Demo Record · Sample 02',
    status: 'Logged (Demo)',
    prepChecklist: DEMO_SCAN_SAMPLES[1].prepChecklist,
    circularTip: DEMO_SCAN_SAMPLES[1].circularTip,
    topPredictions: DEMO_SCAN_SAMPLES[1].topPredictions,
    verificationStatus: 'verified',
    isSessionRecord: false,
  },
  {
    id: 'hist-demo-3',
    sampleId: 'recyclable-cardboard',
    title: 'Flattened Corrugated Carton & Rinsed Glass Jar',
    materialSummary: 'Dry kraft corrugated fiber · Clear soda-lime glass',
    imageUrl: '/src/assets/images/waste_recyclable_cardboard_1797070387266.jpg',
    category: 'RECYCLABLE',
    confidence: 95,
    binName: 'Dry Recyclables Stream (Keep Dry & Intact)',
    weightKg: 0.54,
    co2SavedKg: 0.92,
    scanDateLabel: 'Demo Record · Sample 03',
    status: 'Logged (Demo)',
    prepChecklist: DEMO_SCAN_SAMPLES[5].prepChecklist,
    circularTip: DEMO_SCAN_SAMPLES[5].circularTip,
    topPredictions: DEMO_SCAN_SAMPLES[5].topPredictions,
    verificationStatus: 'verified',
    isSessionRecord: false,
  },
  {
    id: 'hist-demo-4',
    sampleId: 'nonrecyclable-cup',
    title: 'PE-Lined Coffee Cup & Multi-Layer Foil Wrapper',
    materialSummary: 'Polyethylene-bonded paperboard · Metallized BOPP film',
    imageUrl: '/src/assets/images/waste_nonrecyclable_cup_1797064525400.jpg',
    category: 'NON-RECYCLABLE',
    confidence: 91,
    binName: 'Residual Dry Waste (Check Local MLP Drop-Off)',
    weightKg: 0.08,
    co2SavedKg: 0.05,
    scanDateLabel: 'Demo Record · Sample 04',
    status: 'Logged (Demo)',
    prepChecklist: DEMO_SCAN_SAMPLES[2].prepChecklist,
    circularTip: DEMO_SCAN_SAMPLES[2].circularTip,
    topPredictions: DEMO_SCAN_SAMPLES[2].topPredictions,
    verificationStatus: 'pending_verification',
    isSessionRecord: false,
  },
  {
    id: 'hist-demo-5',
    sampleId: 'organic-coffee',
    title: 'Espresso Grounds, Citrus Peel & Unbleached Filter',
    materialSummary: 'Wet kitchen biomass · Unbleached cellulose filter',
    imageUrl: '/src/assets/images/waste_organic_coffee_1797064522983.jpg',
    category: 'ORGANIC',
    confidence: 96,
    binName: 'Green Wet Waste / Compost Stream',
    weightKg: 0.24,
    co2SavedKg: 0.42,
    scanDateLabel: 'Demo Record · Sample 05',
    status: 'Logged (Demo)',
    prepChecklist: DEMO_SCAN_SAMPLES[0].prepChecklist,
    circularTip: DEMO_SCAN_SAMPLES[0].circularTip,
    topPredictions: DEMO_SCAN_SAMPLES[0].topPredictions,
    verificationStatus: 'verified',
    isSessionRecord: false,
  },
];

export const MATERIAL_GUIDE_ITEMS: MaterialGuideItem[] = [
  {
    id: 'mat-kitchen-peels',
    name: 'Fruit & Vegetable Peels, Coffee Grounds, Tea Leaves',
    category: 'ORGANIC',
    commonExamples: 'Banana peels, onion skins, herb stems, spent coffee grounds, loose tea leaves',
    preparationChecklist: [
      'Drain standing liquid to prevent leachate and odor.',
      'Remove plastic PLU produce stickers and rubber bands.',
      'Place loose or in a certified compostable liner into the Wet Waste bin.',
    ],
    cleaningNote: 'No washing required—simply shake off non-organic packaging or ties.',
    separationNote: 'Keep strictly separated from dry paper, plastics, and sanitary waste at source.',
    disposalRecommendation: 'Green Wet Waste Bin / Housing Society Organic Waste Converter (OWC)',
    dos: [
      'Compost daily in a breathable countertop caddy.',
      'Include unbleached paper coffee filters and eggshells.',
    ],
    donts: [
      'Do not tie wet waste inside conventional LDPE plastic carry bags.',
      'Do not mix synthetic nylon tea bags or foil spice sachets.',
    ],
    contaminationTip:
      'Even a single plastic liner in wet waste forces manual tearing at composting plants and introduces microplastics into finished compost.',
    verificationStatus: 'verified',
    verificationNote: 'Aligned with Mumbai source-segregation wet-waste guidance in project report.',
  },
  {
    id: 'mat-cooked-food',
    name: 'Cooked Food Leftovers & Spoiled Grains',
    category: 'ORGANIC',
    commonExamples: 'Cooked rice, chapatis, dals, spoiled bread, dairy solids',
    preparationChecklist: [
      'Strain oily gravies or soups before binning solids.',
      'Cover wet bin tightly to deter pests in humid coastal weather.',
      'Hand over daily to municipal wet-waste collection.',
    ],
    cleaningNote: 'Scrape food cleanly out of takeaway containers so containers can be evaluated separately.',
    separationNote: 'Separate wooden toothpicks, aluminum foil wraps, and plastic forks first.',
    disposalRecommendation: 'Green Wet Waste Bin (Daily Collection)',
    dos: [
      'Keep wet food solids in a dedicated covered green bin.',
      'Drain excess oil or water before disposal.',
    ],
    donts: [
      'Do not discard whole sealed food containers into wet waste.',
      'Do not place large bones or shells into small home aerobic composters unless supported.',
    ],
    contaminationTip:
      'Throwing half-full plastic takeaway boxes into wet waste ruins both compost purity and polymer recoverability.',
    verificationStatus: 'verified',
    verificationNote: 'Aligned with Mumbai wet-waste segregation practices noted in project report.',
  },
  {
    id: 'mat-garden-trimmings',
    name: 'Dried Leaves, Flowers & Small Garden Trimmings',
    category: 'ORGANIC',
    commonExamples: 'Wilted marigold garlands, dry leaves, potted plant prunings',
    preparationChecklist: [
      'Remove plastic threads, wire clips, and foam floral bases.',
      'Break woody twigs into small segments for faster breakdown.',
    ],
    cleaningNote: 'Shake off synthetic glitter or metallic ribbons from ceremonial garlands.',
    separationNote: 'Keep purely botanical matter together; dispose of synthetic thread in dry residual waste.',
    disposalRecommendation: 'Green Wet Waste / Community Compost Pit',
    dos: [
      'Use dry leaves as carbon-rich "browns" to balance wet kitchen scraps.',
      'Strip nylon strings before composting floral waste.',
    ],
    donts: [
      'Do not burn dry leaves in residential compounds.',
      'Do not mix plastic-wrapped bouquets directly into organics.',
    ],
    contaminationTip:
      'Ceremonial flower garlands frequently hide plastic strings and metallic tinsel that tangle shredder blades.',
    verificationStatus: 'pending_verification',
    verificationNote: 'Specific Mumbai ward garden-waste pickup rules require local verification with your society or ward office.',
  },
  {
    id: 'mat-pet-bottles',
    name: 'Clear PET (#1) & HDPE (#2) Rigid Bottles',
    category: 'RECYCLABLE',
    commonExamples: 'Water bottles, soda bottles, shampoo bottles, detergent jugs',
    preparationChecklist: [
      'Empty liquids completely.',
      'Give a quick cold rinse to remove sugary or soapy residue.',
      'Air-dry and keep cap screwed on before placing in Dry Waste.',
    ],
    cleaningNote: 'A 3-second rinse prevents odor and keeps neighboring cardboard dry.',
    separationNote: 'Place in Dry Recyclables; keep away from wet organic waste.',
    disposalRecommendation: 'Blue Dry Waste Bin / Authorized Dry Waste Collection Centre',
    dos: [
      'Rinse, drain, and dry before storing in dry waste.',
      'Keep caps attached so small PP/HDPE caps are recovered.',
    ],
    donts: [
      'Do not leave half-full bottles in dry waste bags.',
      'Do not stuff non-recyclable wrappers inside plastic bottles unless participating in an approved ecobrick drive.',
    ],
    contaminationTip:
      'Residual sugary beverages attract pests and soak paper/cardboard sharing the same dry waste collection bag.',
    verificationStatus: 'verified',
    verificationNote: 'Consistent with standard Mumbai dry recyclable segregation guidance in project report.',
  },
  {
    id: 'mat-aluminum-cans',
    name: 'Aluminum Beverage Cans & Clean Tin Containers',
    category: 'RECYCLABLE',
    commonExamples: 'Sparkling drink cans, clean biscuit tins, empty food tins',
    preparationChecklist: [
      'Empty and rinse interior lightly.',
      'Drain upside down until dry.',
      'Fold sharp tin lids inward safely if detached.',
    ],
    cleaningNote: 'Remove food oils or sticky beverage residue to prevent contamination.',
    separationNote: 'Place cleanly in Dry Recyclables.',
    disposalRecommendation: 'Blue Dry Waste Bin / Local Scrap & Dry Recovery Partner',
    dos: [
      'Rinse and dry aluminum cans before disposal.',
      'Group clean metal tins with dry recyclables.',
    ],
    donts: [
      'Do not discard pressurized aerosol canisters into standard household dry bins without verifying local hazardous rules.',
      'Do not mix greasy aluminum food trays coated with charred residue.',
    ],
    contaminationTip:
      'Clean aluminum has one of the highest recovery values in circular supply chains and offsets significant mining emissions.',
    verificationStatus: 'verified',
    verificationNote: 'Consistent with Mumbai dry recyclable handling guidance in project report.',
  },
  {
    id: 'mat-cardboard-paper',
    name: 'Dry Corrugated Cardboard, Newspapers & Office Paper',
    category: 'RECYCLABLE',
    commonExamples: 'E-commerce boxes, cereal cartons, newspapers, notebooks',
    preparationChecklist: [
      'Flatten boxes to save collection volume.',
      'Remove foam inserts, bubble wrap, and loose plastic shipping air pillows.',
      'Keep dry and oil-free.',
    ],
    cleaningNote: 'Tear away heavily grease-soaked pizza box bottoms (compost or residual) and recycle clean tops.',
    separationNote: 'Keep strictly dry; moisture weakens paper fibers and causes mold in storage.',
    disposalRecommendation: 'Blue Dry Waste Bin / Authorized Raddi & Dry Waste Collector',
    dos: [
      'Flatten cartons neatly and keep them dry.',
      'Separate plastic bubble mailers from kraft boxes.',
    ],
    donts: [
      'Do not recycle wet, oil-drenched, or food-crusted paperboard.',
      'Do not include thermal receipt paper (often coated).',
    ],
    contaminationTip:
      'Oil bonds permanently to paper pulp fibers, causing dark spots and weak recycled sheets during repulping.',
    verificationStatus: 'verified',
    verificationNote: 'Consistent with Mumbai dry paper recovery practices in project report.',
  },
  {
    id: 'mat-glass-jars',
    name: 'Clear & Colored Glass Bottles and Food Jars',
    category: 'RECYCLABLE',
    commonExamples: 'Sauce jars, jam jars, olive oil bottles, beverage bottles',
    preparationChecklist: [
      'Rinse thoroughly so jar is free of food oils.',
      'Keep intact rather than shattering.',
      'Separate metal twist lids (also dry recyclable).',
    ],
    cleaningNote: 'Warm splash rinse removes sticky sauces and oils cleanly.',
    separationNote: 'Keep broken glass wrapped separately and clearly labeled to protect waste workers.',
    disposalRecommendation: 'Blue Dry Waste Bin (Intact Glass) / Dry Waste Centre',
    dos: [
      'Reuse sturdy glass jars for pantry storage before recycling.',
      'Wrap any accidentally broken glass carefully in newspaper and mark clearly.',
    ],
    donts: [
      'Do not mix Pyrex cookware, mirrors, or light bulbs with container glass.',
      'Do not drop loose shards into unlined dry bags.',
    ],
    contaminationTip:
      'Heat-resistant borosilicate glass and ceramics melt at different temperatures than soda-lime bottles and can crack furnace batches.',
    verificationStatus: 'pending_verification',
    verificationNote: 'Broken glass handling and society-level glass collection rules require verification with local Mumbai ward guidelines.',
  },
  {
    id: 'mat-mlp-wrappers',
    name: 'Multi-Layer Foil Snack Wrappers & Biscuit Pouches (MLP)',
    category: 'NON-RECYCLABLE',
    commonExamples: 'Chip packets, chocolate wrappers, instant noodle sachets, foil coffee pouches',
    preparationChecklist: [
      'Shake out crumbs completely.',
      'Keep dry and out of wet organic waste.',
      'Check if a local Mumbai MLP drop-off or co-processing drive accepts clean dry pouches.',
    ],
    cleaningNote: 'Wipe dry if heavily greasy so residual bags stay hygienic.',
    separationNote: 'Do not place into standard paper or rigid PET recycling streams.',
    disposalRecommendation: 'Residual Dry Waste (or Verified Local MLP Recovery Drive)',
    dos: [
      'Keep dry and crumb-free.',
      'Reduce upstream by buying bulk or mono-material packaged staples.',
    ],
    donts: [
      'Do not throw foil wrappers into wet compost.',
      'Do not assume shiny kraft-and-foil bags are paper recyclable.',
    ],
    contaminationTip:
      'Fused layers of plastic and vaporized aluminum cannot be separated in standard mechanical recycling plants.',
    verificationStatus: 'pending_verification',
    verificationNote: 'Third-class Non-Recyclable dataset is being sourced separately; Mumbai ward MLP co-processing drop-off rules require local verification.',
  },
  {
    id: 'mat-coated-cups',
    name: 'PE-Lined Paper Coffee Cups & Coated Takeaway Bowls',
    category: 'NON-RECYCLABLE',
    commonExamples: 'Disposable hot coffee cups, wax/PE-lined soup bowls, glossy takeaway cartons',
    preparationChecklist: [
      'Empty remaining liquid fully.',
      'Detach clean #5 PP plastic lid if marked and place lid in dry recyclables.',
      'Place the coated paper cup body into residual dry waste.',
    ],
    cleaningNote: 'Drain liquids so residual bags do not leak.',
    separationNote: 'Separate clean cardboard outer heat sleeves (dry recyclable) from the plastic-lined cup.',
    disposalRecommendation: 'Residual Dry Waste (Recycle Clean Cardboard Sleeve Separately)',
    dos: [
      'Carry a reusable steel or ceramic tumbler whenever possible.',
      'Separate dry unprinted kraft sleeves from the coated cup.',
    ],
    donts: [
      'Do not put PE-coated cups into paper recycling or wet compost.',
      'Do not assume brown kraft appearance guarantees compostability.',
    ],
    contaminationTip:
      'The thin waterproof polyethylene film lining paper cups clogs standard paper mill screening equipment.',
    verificationStatus: 'pending_verification',
    verificationNote: 'Local Mumbai handling of coated cups and certified compostable PLA cups requires verification with municipal waste authorities.',
  },
  {
    id: 'mat-sanitary-reject',
    name: 'Sanitary, Soiled Tissue & Domestic Reject Waste',
    category: 'NON-RECYCLABLE',
    commonExamples: 'Used tissues, cotton swabs, diapers, bandages, sweeping dust',
    preparationChecklist: [
      'Wrap sanitary items securely in paper (avoid loose disposal).',
      'Mark clearly if required by your housing society sanitary-waste protocol.',
      'Keep strictly isolated from both wet compost and dry recyclables.',
    ],
    cleaningNote: 'Never wash; wrap dry and seal safely for worker hygiene.',
    separationNote: 'Must be kept in a dedicated domestic sanitary/reject stream—never wet or recyclable bins.',
    disposalRecommendation: 'Dedicated Domestic Reject / Sanitary Waste Stream',
    dos: [
      'Wrap securely in newspaper before disposal to protect sanitation workers.',
      'Use a separate lined bin for sanitary and reject items.',
    ],
    donts: [
      'Never flush wipes, sanitary pads, or cotton buds.',
      'Never mix sanitary items with wet kitchen waste or dry recyclables.',
    ],
    contaminationTip:
      'Sanitary waste mixed into dry recyclables creates severe health hazards for sorting workers and causes entire loads to be rejected.',
    verificationStatus: 'pending_verification',
    verificationNote: 'Exact wrapping, color-coding, and pickup rules should be verified directly against current Mumbai municipal notices.',
  },
];

export const QUICK_ASSISTANT_PROMPTS: string[] = [
  'How should I dispose of this?',
  'Why was this classified as recyclable?',
  'Does this material need cleaning?',
  'How can I reduce waste contamination?',
  'What happens after recycling?',
  'Explain my latest scan.',
];

export const INITIAL_ASSISTANT_MESSAGES: ChatMessage[] = [
  {
    id: 'seed-user-1',
    role: 'user',
    content: 'Explain my latest scan.',
    timestamp: 'Demo',
    linkedScanTitle: DEMO_SCAN_SAMPLES[0].title,
  },
  {
    id: 'seed-ai-1',
    role: 'assistant',
    content:
      'Your active demonstration scan is Espresso Grounds, Citrus Peel & Unbleached Filter, mapped to ORGANIC (96% simulated confidence). Because the coffee grounds and citrus peels are uncontaminated plant biomass and the filter is unbleached cellulose, all three belong together in your Green Wet Waste stream.',
    timestamp: 'Demo',
    recommendation: {
      category: 'ORGANIC',
      binName: 'Green Wet Waste / Compost Stream',
      summary: 'Demonstration preparation checklist',
      steps: DEMO_SCAN_SAMPLES[0].prepChecklist,
      verificationStatus: 'verified',
    },
  },
];

export function generateDemoAssistantReply(
  userPrompt: string,
  activeScan: ScanSample | null
): { content: string; recommendation?: DisposalRecommendation } {
  const q = userPrompt.toLowerCase();

  if (q.includes('explain my latest scan') || q.includes('how should i dispose')) {
    if (!activeScan) {
      return {
        content:
          'No scan is currently attached. Open Smart Scan Studio to load a demonstration sample or upload a photo, and I will tailor disposal preparation steps to that material.',
      };
    }

    if (activeScan.isLowConfidence) {
      return {
        content: `Your active demonstration scan (${activeScan.title}) has low simulated confidence (${activeScan.confidence}%). Because kraft pouches can hide either a bonded aluminum foil barrier, mono-PE film, or certified PLA, avoid guessing. Inspect the bottom recycle/compost symbol and tear a small edge: metallic foil holds a sharp fold (Non-Recyclable residual), while stretchy unmarked single-layer film may belong in dry plastic film collection.`,
        recommendation: {
          category: 'NON-RECYCLABLE',
          binName: 'Verify Material Stamp Before Disposal',
          summary: 'Low-confidence verification protocol',
          steps: activeScan.prepChecklist,
          verificationStatus: activeScan.verificationStatus,
        },
      };
    }

    const meta = CATEGORY_META[activeScan.category];
    return {
      content: `Based on your attached demonstration scan (${activeScan.title}), the simulated model maps this item to ${meta.shortName} (${activeScan.confidence}% demo confidence). ${activeScan.circularTip}`,
      recommendation: {
        category: activeScan.category,
        binName: activeScan.binName,
        summary: `Scan-linked guidance · ${meta.shortName}`,
        steps: activeScan.prepChecklist,
        verificationStatus: activeScan.verificationStatus,
      },
    };
  }

  if (q.includes('why was this classified as recyclable')) {
    return {
      content:
        'In this visual prototype, items are marked RECYCLABLE when they exhibit clean, mono-material surfaces—such as rigid PET #1 bottles, brushed aluminum cans, dry corrugated kraft board, or clear glass jars—that existing material recovery chains can mechanically sort and reprocess. Note: our current demonstration dataset covers Organic and Recyclable classes, while the third Non-Recyclable class is being sourced separately.',
      recommendation: {
        category: 'RECYCLABLE',
        binName: 'Blue Dry Recyclables Stream',
        summary: 'Key recyclability signals',
        steps: [
          'Single recognizable polymer, metal, glass, or uncoated paper material.',
          'Free from heavy food grease, standing liquids, or bonded foil linings.',
          'Dry enough to protect neighboring paperboard inside collection bags.',
        ],
        verificationStatus: 'verified',
      },
    };
  }

  if (q.includes('need cleaning') || q.includes('rinse') || q.includes('clean')) {
    return {
      content:
        'Containers do not need hot-water dishwashing, but a quick cold splash rinse and brief air-dry make a major difference. Removing leftover dairy, oil, or sugary drinks prevents dry paper and cardboard from becoming soiled inside dry-waste collection bags and keeps sorting centres hygienic.',
      recommendation: {
        category: 'RECYCLABLE',
        binName: 'Clean & Dry Preparation Standard',
        summary: '3-step water-conscious cleaning check',
        steps: [
          'Scrape or pour out all leftover food and liquid.',
          'Swirl a small splash of cold water and shake dry.',
          'Let air-dry upside down briefly before adding to dry recyclables.',
        ],
        verificationStatus: 'verified',
      },
    };
  }

  if (q.includes('contamination') || q.includes('reduce waste contamination')) {
    return {
      content:
        'The three biggest contamination drivers are wet organics leaking onto dry paper, "wish-cycling" multi-layer foil pouches into recycling bins, and leaving plastic carry bags tied around compostable kitchen scraps. Keeping two clean base streams (Wet vs Dry) plus a separate sanitary/reject wrap cuts contamination dramatically.',
      recommendation: {
        category: 'NON-RECYCLABLE',
        binName: 'Contamination Prevention Protocol',
        summary: 'When in doubt, verify before mixing streams',
        steps: [
          'Keep liquids and food oils strictly out of Dry Recyclables.',
          'Never tie Wet Waste inside non-compostable plastic bags.',
          'Verify bonded foil pouches and coated coffee cups rather than guessing.',
        ],
        verificationStatus: 'pending_verification',
      },
    };
  }

  if (q.includes('what happens after recycling')) {
    return {
      content:
        'Once segregated cleanly, dry recyclables travel to a dry waste collection or Material Recovery Facility (MRF) where materials are separated by polymer, metal, fiber, and glass. Aluminum cans are baled and remelted into new sheet stock; clean PET bottles are shredded into flakes and spun into new bottles or textiles; corrugated cardboard is hydropulped into fresh kraft linerboard; and wet organics are processed via composting or biomethanation into soil amendment and biogas.',
    };
  }

  if (activeScan) {
    const meta = CATEGORY_META[activeScan.category];
    return {
      content: `With ${activeScan.title} linked (${meta.shortName} · ${activeScan.confidence}% demonstration confidence): ${activeScan.circularTip} All assistant replies in this prototype use local demonstration guidance—please confirm ward-specific Mumbai collection rules where marked pending verification.`,
      recommendation: {
        category: activeScan.category,
        binName: activeScan.binName,
        summary: `Guidance for ${activeScan.title}`,
        steps: activeScan.prepChecklist,
        verificationStatus: activeScan.verificationStatus,
      },
    };
  }

  return {
    content:
      'I can explain scan results, check whether packaging needs rinsing, or share contamination-prevention tips. Try one of the quick actions or link a scanned item from Smart Scan Studio.',
  };
}
