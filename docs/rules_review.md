# Review of `backend/rules/mumbai_rules.json` against public sources

Reviewed 2026-12-12. This section was the original review; **the team's decisions were applied afterwards** (see "Resolution" at the end).
Evidence strength: web-search summaries and news reports, plus official PIB releases. We did **not** read the primary Gazette PDFs or the BMC bye-law text,
so everything below still needs a human check against the official documents before we claim it as official.

## 1. HIGH PRIORITY: the 2016 rules have been superseded
- PIB says the **Solid Waste Management Rules, 2026** replace the 2016 rules, in force from **1 April 2026**:
  <https://www.pib.gov.in/PressReleasePage.aspx?PRID=2219676&reg=3&lang=1>. Reports say segregation is now **four streams**:
  wet, dry, **sanitary**, and **special care** waste (2016 had three: wet, dry, domestic hazardous)
  (<https://www.deccanchronicle.com/nation/new-four-stream-waste-segregation-rules-take-effect-april-1-1947307>,
  <https://ddnews.gov.in/en/new-waste-rules-from-april-1-four-way-segregation-mandatory-strict-penalties-for-violations/>).
- The hackathon brief names the 2016 rules, so citing them is defensible for the brief, but our README, `framework` / `bin_source` fields in the JSON, the agent system prompt
  (`backend/app/agent.py`) and the UI text all say "SWM Rules 2016". A judge who knows about the 2026 rules could call that out.
  **Decision for the team:** keep "2016" because the brief says so, or add "(superseded by SWM Rules 2026 from 1 April 2026)". Recommended: say both.
- BMC also has draft/2025 SWM bye-laws that reportedly use four-way segregation: <https://portal.mcgm.gov.in/irj/go/km/docs/documents/MCGM%20Department%20List/ChiefEngineerSolidWasteManagement/RTI%20Manuals/BMC-SWM-Byelaws2025-version%20English.pdf>
  (not read in full by us).

## 2. Specific rules that look inconsistent or unsupported
| Rule id | Issue | Suggested action |
|---|---|---|
| `sanitary_diaper` | We say bin = "sanitary" and source "hand it over separately". The 2016 text, as quoted in secondary sources, says sanitary waste is wrapped securely in pouches/wrapping and **placed in the dry / non-biodegradable bin** (<https://faolex.fao.org/en/documents/LEX-FAOC183723/solid-waste-management-rules-2016-ind-2016>, summaries at <https://blog.ipleaders.in/solid-waste-management-rules-2016-an-overview/>). A separate sanitary stream is a 2026 feature. So our `source` text is not accurate for 2016. | Re-source to the 2026 rules (separate sanitary stream) or reword. Keep needs_verification=true. |
| `battery`, `cfl_tube`, `medicine`, `paint_chemicals` | "domestic hazardous" is the 2016 term; 2026 reportedly calls the stream "special care waste". Bin label "hazardous" is fine for users but the citation may be outdated. | Check official 2026 wording on what goes in "special care". |
| `battery` | Cites "Battery Waste Management Rules, 2022". I believe these exist but I did **not** verify them in this review. | Verify citation. |
| `ewaste` | E-Waste (Management) Rules 2022 (in force 1 April 2023) put the take-back/EPR burden on producers and recyclers; **households are not directly regulated** and the 2022 rules drop the "consumer" category; bulk consumers must hand e-waste only to a registered producer, refurbisher or recycler (<https://www.scconline.com/blog/post/2022/11/03/government-notifies-e-waste-management-rules-2022/>, <https://www.lkslaw.com/insights/articles/e-waste-management-rules-2022-an-analysis>). Our advice ("hand to an authorised collector / producer take-back point") is consistent, but the "Don't sell to unauthorised scrap dealers for dismantling" tip is general practice, not found in these sources. | Keep needs_verification=true; keep the advice soft. |
| Colours | We deliberately list no bin colours. Sources agree BMC uses **green = wet, blue = dry**; hazardous/sanitary colours conflict (a yellow sanitary bin is reported for BMC; red/black/pink are reported for neighbouring corporations). | Leave out unless confirmed from a BMC document. |
| `plastic_container`, `plastic_bottle` | A BMC circular reportedly asks that food containers and plastic bags be **rinsed before going into the blue bin** (news report). This supports our "rinse" step but is not a primary source. | Could upgrade `source` once the circular is located. |
| `plastic_bag` | We do not mention the national ban on thin / single-use plastic items (not researched here). | Optional note. |

## 3. Modelling issue (not a legal one)
Items like batteries, e-waste, medicines and CFLs are mapped to category `NON_RECYCLABLE` in the rules file, and the diversion-rate formula treats NON_RECYCLABLE as *not* diverted.
But e-waste and batteries are routed to **authorised recyclers** under the 2022 rules, so counting them as non-diverted understates diversion, and calling e-waste "non-recyclable" is misleading.
**Decision for the team:** keep as is (the 3-category brief) and say so, or add a separate "hazardous / e-waste" handling note in the UI. No change made.

## 4. What looks fine
- Wet-waste items (`generic_organic`, `food_waste`, `fruit_veg_peels`, `garden_waste`) -> wet bin: consistent with both 2016 and 2026 (wet stream). They are the only 4 of 29 rules with `needs_verification=false`; their *citation* still says 2016 (see section 1).
- The remaining 25 of 29 rules are correctly flagged `needs_verification=true`.
- Non-biodegradable dry waste (recyclable and non-recyclable) going to the dry bin matches the 2016 description.
- E-waste timeline (notified 2 Nov 2022, in force 1 April 2023) matches our citation.

## Sources used (secondary unless noted)
- PIB (official press release): <https://www.pib.gov.in/PressReleasePage.aspx?PRID=2219676&reg=3&lang=1>
- FAOLEX entry for SWM Rules 2016: <https://faolex.fao.org/en/documents/LEX-FAOC183723/solid-waste-management-rules-2016-ind-2016>
- IPleaders overview: <https://blog.ipleaders.in/solid-waste-management-rules-2016-an-overview/>
- SCC Online on E-Waste Rules 2022: <https://www.scconline.com/blog/post/2022/11/03/government-notifies-e-waste-management-rules-2022/>
- LKS on E-Waste Rules 2022: <https://www.lkslaw.com/insights/articles/e-waste-management-rules-2022-an-analysis>
- Free Press Journal BMC coverage: <https://www.freepressjournal.in/mumbai/mumbai-bmc-makes-4-way-waste-segregation-mandatory-for-bulk-waste-generators-amid-growing-garbage-crisis>

## Resolution (applied after team decision)
- `framework`, `bin_source` and `source` fields in `mumbai_rules.json` now cite SWM Rules 2026 and mention the superseded 2016 rules. Bin values are wet / dry / sanitary / special care
  (the 5 former `hazardous` / `e-waste` rules are now `special care`). `sanitary_diaper` was rewritten for the separate sanitary stream and remains `needs_verification`.
  No new prep steps were invented; the 2026 text is still only known from secondary sources.
- Agent system prompt and README updated the same way. Section 3: classifier and diversion formula untouched; special-care NON_RECYCLABLE items are additionally tagged in `/metrics`.
