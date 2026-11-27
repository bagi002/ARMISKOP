# SFR Yugoslavia & Republics: Historical Goal Trajectories (1960–1995)

Research notes for ARMISKOP Balkan 1960 scenario goals. Goal kinds referenced: `independence`, `unify_with`, `control_cities`, `form_state`, `protect_kin`, `status_quo`, `economic_power`, `alliance_with` (from `shared/government/nationalGoalPolicy.js`). Existing snapshot stance schedules in `current-scenario-snapshot.json` are already closer to history than the user’s draft year markers; recommendations below refine both.

---

## What phased timeline (by year ranges) for powerBias/independenceDesire and national goal kinds best matches history for each republic + federation?

### Takeaway
Use historical breakpoints (1966, 1971, 1974, 1980, 1981, 1987–88, 1990, 1991–92), not a flat “preserve until 1979 then sudden independence.” Independence as a completable `independence` goal should appear only in the late multiparty phase (≈1989–91 for Slovenia/Croatia; 1991 for Macedonia; 1991–92 for BiH), while earlier decades use rising `independenceDesire`/negative `powerBias` plus `economic_power` and autonomy-flavored `status_quo`.

### Cited Findings
- The 1974 Constitution redefined republics as states based on national sovereignty, enumerated federal powers, and required consensus of all republics/provinces for key decisions including border changes — extreme institutional decentralization without yet producing secessionist state policy. — [CEA Publishing article on Yugoslav federal equality](https://journals.ceapublishing.hu/index.php/live/article/download/425/298/708); [1974 SFRY Constitution text (UNSA)](https://pfsa.unsa.ba/pf/wp-content/uploads/2019/01/Ustav-Socijalisti%C4%8Dke-Federativne-Republike-Jugoslavije-1974..pdf)
- After Tito’s death (1980), the 1974 collective presidency and weak federal center left real power in republics/provinces; US State Department later summarized this as effective devolution of power away from the federal government. — [US State Department: Breakup of Yugoslavia](https://history.state.gov/milestones/1989-1992/breakup-yugoslavia)
- Slovenia and Croatia declared independence on 25 June 1991; Macedonia’s independence referendum was 8 September 1991; BiH’s independence referendum was 29 Feb–1 Mar 1992 (recognized April 1992). — [US State Department milestones](https://history.state.gov/milestones/1989-1992/breakup-yugoslavia); [Croatian Parliament Independence Day](https://sabor.hr/en/about-parliament/history/important-dates/25-june-independence-day); [1991 Macedonian independence referendum](https://en.wikipedia.org/wiki/1991_Macedonian_independence_referendum); [CSCE/Helsinki Commission report on BiH referendum](https://li.proquest.com/elhpdf/histcontext/CMP-1992-CSC-0012.pdf)
- Existing scenario `stanceSchedule` already encodes Ranković centralism → post-1966 decentralization → post-Tito crisis → late-1980s surge → 1991 independence for Slovenia/Croatia, with BiH delayed to 1991–92 and Serbia remaining high `powerBias`. — [current-scenario-snapshot.json](./current-scenario-snapshot.json)

### Inferences
- **Recommended phased stance + goals (scenario start 1960):**

| Actor | Years | powerBias (approx) | independenceDesire | Active goal kinds (priority order) |
|---|---|---|---|---|
| **FNR/SFRJ (federation)** | 1960–1991+ | N/A (holding state) | N/A | `status_quo` (1), `economic_power` (2); optionally soft `alliance_with` only as non-bloc/NAM flavor if scenario needs a target; never `independence` |
| **Slovenia** | 1960–66 | +5…+15 | 10–20 | `status_quo`, `economic_power` |
| | 1967–80 | −10…−20 | 20–30 | same; autonomy within federation |
| | 1981–86 | −25…−35 | 40–50 | same + rising leave pressure |
| | **1987–90** | −40…−50 | **70–85** | add `independence` (priority 1–2) from ~1989; keep `economic_power` |
| | 1991+ | −50 | 90–100 | `independence` completed when out of KF |
| **Croatia** | 1960–66 | +0…+10 | 15–25 | `status_quo`, `economic_power` |
| | **1967–71** | **−25…−35** | **45–60** | still **not** full `independence` goal—autonomy/fiscal/national rights within SFRJ |
| | 1972–80 | −5…−15 | 25–35 | purge: `status_quo` reasserts; desire suppressed but latent |
| | 1981–88 | −20…−30 | 40–50 | crisis; still no declared independence goal |
| | **1989–90** | −40…−50 | **70–85** | add `independence` |
| | 1991+ | −50 | 95 | `independence` |
| **BiH** | 1960–90 | +15…+30 | 5–20 | `status_quo` (federation as shield for multiethnic republic), `economic_power` |
| | 1991 | −5…−15 | 50–60 | split society; Bosniak/Croat leadership → add `independence` late 1991 |
| | 1992+ | −20…−30 | 70–85 | `independence` |
| **Serbia** | 1960–66 | +35…+45 | 0–10 | `status_quo` (strong federation), `economic_power` |
| | 1967–80 | +25…+35 | 0–10 | same; resists decentralization |
| | 1981–86 | +30…+40 | 0–10 | recentralize after Kosovo; `status_quo` |
| | 1987–90 | +40…+50 | 5–15 | preserve/centralize federation; add `protect_kin` (~1990) |
| | 1991–95 | +25…+40 | 15–30 | `status_quo` (rump Yugoslavia) + `protect_kin` + `form_state` (RSK, RS); avoid early `unify_with` annexation |
| **Montenegro** | 1960–90 | +30…+40 | 0–10 | `status_quo`, `economic_power`; track Serbia |
| | 1991–92 | +25…+35 | 5–15 | brief confederation flirtation then `status_quo` / `unify_with` or stay-in-KF with Serbia → FRY |
| | 1993–95 | +20…+30 | 10–25 | still low independence; latent dissatisfaction only |
| **Macedonia** | 1960–80 | +15…+25 | 5–15 | `status_quo` (federation protects Macedonian republic), `economic_power` |
| | 1981–89 | 0…+10 | 20–30 | crisis; still preservation-leaning |
| | **1990–91** | −15…−30 | **55–80** | add `independence` (sovereignty Jan 1991; referendum Sep 1991) |

- Existing snapshot numbers for Slovenia/Croatia/Serbia/Macedonia stance are already a good base; main gap is **stateGoals** still only `status_quo`+`economic_power` for everyone—add phased `independence` / `protect_kin` / `form_state` as above.

### Gaps
- Exact numeric mapping of historical “autonomy desire” → game `independenceDesire` 0–100 is design judgment; sources give qualitative breakpoints, not calibrated scores.
- Game has no dedicated “confederation reform” goal kind; late-1980s Slovenian/Croatian confederal proposals must be approximated by negative `powerBias` + rising `independenceDesire` before the `independence` goal activates.

---

## Correct the user’s year markers where history suggests better breakpoints (Ranković 1966, Croatian Spring 1971, Constitution 1974, Tito death 1980, Kosovo 1981, Slovenian Spring, multiparty 1990, wars 1991–95)

### Takeaway
The user’s “all preserve until ~1979; Croatia+Macedonia independence in 1980; BiH+Macedonia in 1987” should be rejected. History supports Ranković 1966, Croatian Spring peak/purge 1971, constitutionalization of republic sovereignty 1974, post-Tito/Kosovo crisis 1980–81, **Slovenian Spring 1987–88** (not BiH/Macedonia), multiparty 1990, and wars/independence 1991–95. The 1987 marker is almost certainly a Slovenia typo.

### Cited Findings
- **1966 Ranković / Brioni Plenum:** Aleksandar Ranković’s July 1966 fall was publicly tied to security-service overreach and obstruction of decentralization/reform; it marks the end of the hard-centralist UDBA era and opens the republic-assertiveness decade. — [CIA FOIA: Yugoslavia—The Fall of Rankovic](http://www.faqs.org/cia/docs/73/0000720786/YUGOSLAVIA--THE-FALL-OF-RANKOVIC.html); [BBC Serbian profile of Ranković](https://www.bbc.com/serbian/lat/balkan-55103756)
- **1967–71 Croatian Spring:** Reformist Croatian leadership and Matica hrvatska pushed republican economic/cultural autonomy; student strike Nov 1971; Tito’s Karađorđevo meeting 1–2 Dec 1971 forced leadership resignations and mass purges—not a successful independence declaration. — [Wikipedia: Croatian Spring](https://en.wikipedia.org/wiki/Croatian_Spring); [Hrvatska enciklopedija: Hrvatsko proljeće](https://enciklopedija.hr/clanak/hrvatsko-proljece)
- **1974 Constitution:** Republics become primary holders of residual powers; federal decisions on equality matters require consensus; secession right mentioned in principles but unanimity/border rules made exit practically blocked. — [CEA Publishing](https://journals.ceapublishing.hu/index.php/live/article/download/425/298/708); [1974 Constitution PDF](https://pfsa.unsa.ba/pf/wp-content/uploads/2019/01/Ustav-Socijalisti%C4%8Dke-Federativne-Republike-Jugoslavije-1974..pdf)
- **1980 Tito death → 1981 Kosovo:** Student protests in Kosovo (Mar–Apr 1981) demanded republic status; suppressed federally; Serbian politics thereafter pushed reducing provincial autonomy / recentralization, while Slovenia defended the decentralized system. — [De Gruyter: Kosovo in the 1980s](https://www.degruyterbrill.com/document/doi/10.1515/soeu-2021-0059/html); [Wikipedia: 1981 protests in Kosovo](https://en.wikipedia.org/wiki/1981_protests_in_Kosovo); [Burg: Nationalism and Federalism, Political Debates 1980–89](https://publish.iupress.indiana.edu/read/nationalism-and-federalism-in-yugoslavia-1962-1991/section/cff8a916-d126-4553-85af-02ca048eb97e)
- **1987–88 Slovenian Spring:** *Nova revija* No. 57 (16 Feb 1987) published the Slovenian National Program calling for democratization and an independent Slovene state; 1988 JBTZ/Janša trial mass mobilization; by late summer 1988 communist leaders openly discussed confederation vs federation. — [Nova24TV on Slovenian Spring foundations](https://nova24tv.eu/featured/30-years-of-independent-slovenia-the-foundations-of-the-slovenian-spring/); [gov.si path to independence](https://www.slovenija2001.gov.si/10years/path/); [Nationalities Papers abstract on Slovenian leaders’ attitudes](https://www.cambridge.org/core/journals/nationalities-papers/article/changes-in-the-attitudes-of-slovenian-communist-leaders-toward-yugoslav-statehood-in-the-late-1980s/604BE40B038FAAD4635E78DCFAB7438E)
- **1990 multiparty elections:** Non-communist victories in Slovenia and Croatia; Serbia elects Milošević Dec 1990; Slovenia sovereignty declaration 1990; Croatia/Slovenia independence referenda and declarations 1991. — [US State Department milestones](https://history.state.gov/milestones/1989-1992/breakup-yugoslavia); [NYT AP chronology 1990–95](https://www.nytimes.com/specials/bosnia/context/apchrono.html)

### Inferences
- **Explicit corrections vs user draft:**

| User draft | Historical correction | Why |
|---|---|---|
| Until ~1979 all republics tend to preserve confederation | Mostly true as *official* policy, but Croatia 1967–71 and economic republic lobbies 1965–74 already pushed autonomy; desire ≠ independence goal | Croatian Spring was autonomy/national movement crushed in 1971, not preservation flatline |
| 1980: Croatia & Macedonia get independence goals | **Wrong.** 1980 = Tito death / systemic crisis, not Croatian or Macedonian independence programs | Independence goals belong ~1989–91 |
| 1987: BiH & Macedonia get independence goals | **Wrong / typo.** 1987 = **Slovenian** national program; BiH stays federalist until Slovenia/Croatia leave; Macedonia sovereignty 1991 | Swap to Slovenia 1987; Macedonia 1990–91; BiH 1991–92 |
| Serbia from 1990: form RS & RSK if HR/BiH secede | **Directionally correct**; start `protect_kin` mid-1990, `form_state` SAO→RSK 1990–91 and RS 1991–92 | Matches SAO Krajina Dec 1990 / RSK Dec 1991 / RS Jan 1992 |

- Best scenario breakpoints to hard-code in schedules: **1966, 1971, 1974 (optional soft), 1980, 1981, 1987, 1989/90, 1991, 1992**.

### Gaps
- No single academic source assigns numeric “independenceDesire” to each year; breakpoints are event-driven consensus from political history.
- Internal Macedonian elite debates 1980–89 on federation vs exit are thinner in English open sources than Slovenia/Croatia; recommendation uses sovereignty declaration / referendum dates as hard activation.

---

## What should FNR/SFRJ federal goals be (status_quo integrity, avoid UN for members, military centralization, non-alignment)?

### Takeaway
Federal AI should maximize `status_quo` (territorial/political integrity of the common state), keep `economic_power` secondary, refuse republican UN membership and full armies as confederation *rules* rather than goal kinds, and express non-alignment as avoidance of bloc `alliance_with`—not as a missing NAM goal type.

### Cited Findings
- SFR Yugoslavia alone was the UN Member State (Charter signed 1945); successor republics entered the UN only after independence (Croatia, Slovenia, BiH on 22 May 1992; Macedonia 1993 under temporary name). — [UN: Yugoslavia and successor states](https://www.un.org/en/about-us/member-states/yugoslavia)
- Early constitutions and practice reserved foreign affairs, defense, and treaty-making to federal organs; republics were not separate international-law subjects for UN purposes. — [UN Legislative Series: Yugoslavia treaty practice](https://legal.un.org/legislativeseries/pdfs/chapters/book3/book3_yugoslavia.pdf); [Frankel, Federalism in Yugoslavia (1955)](https://cooperative-individualism.org/frankel-joseph_federalism-in-yugoslavia-1955-jun.pdf)
- Until the 1968–69 Total National Defence reform, the JNA held the monopoly of national defense; Territorial Defence then created republican citizen forces, but the JNA remained the operational army and federal guardian of territory; late-1980s “Unity” reforms recentralized TO under JNA. — [RAND: Role of the Military in Communist Yugoslavia](https://www.rand.org/content/dam/rand/pubs/papers/2026/P6070.pdf); [NPS thesis: The Yugoslav People's Army](http://hdl.handle.net/10945/19109); [Hrčak abstract on JNA “Unity”](https://hrcak.srce.hr/en/clanak/4446)
- Federal response to Slovenian/Croatian secession included JNA intervention (Ten-Day War; Croatian war), i.e., readiness to use force to preserve integrity—consistent with user’s design intent. — [US State Department milestones](https://history.state.gov/milestones/1989-1992/breakup-yugoslavia); [Wikipedia: Breakup of Yugoslavia](https://en.wikipedia.org/wiki/Breakup_of_Yugoslavia)

### Inferences
- **Federal `stateGoals` recommendation:**
  1. `status_quo` priority 1 (integrity of KF; oppose grants that empty the center; hard leave floor).
  2. `economic_power` priority 2 (federal investment, debt management, development fund politics).
  3. Do **not** give federation `independence`. Do **not** need `form_state`.
  4. Non-alignment: either omit alliance goals, or if the scenario models Cold War blocs, avoid `alliance_with` Warsaw Pact / NATO targets; NAM itself is not a kind in `nationalGoalPolicy.js`.
- **Confederation policy AI lean (not goal kinds):** deny `unAllowed` grants; deny or tightly limit `armyAllowed` for republics; prefer high `contributionPercent`; use force/`status_quo` bias when members try to leave (user intent matches history for 1991 Slovenia/Croatia).
- Military nuance for designers: start 1960 with JNA monopoly (`armyAllowed: false`); optional mid-game event ~1969 unlocking limited republican TO (`armyAllowed: true` with low `armyLimit`) still under federal wartime subordination—then late-1980s recentralization can revoke it. User’s “rarely grants armies” remains correct for *regular* armies.

### Gaps
- No goal kind encodes “non-alignment” or “deny UN seat” directly; those must live in confederationRules / grant AI, not `stateGoals`.
- Quantitative federal willingness-to-war vs negotiation (Brioni moratorium) is context-dependent; soft `status_quo` lean alone won’t reproduce JNA behavior without military AI hooks.

---

## How should Serbia’s form_state / protect_kin / unify_with goals be sequenced vs Croatia/BiH independence?

### Takeaway
Sequence Serbia as: preserve federation (`status_quo`) → when Croatia turns nationalist/secessionist (1990) activate `protect_kin` → institutionalize SAOs then `form_state` RSK (1990–91) → as BiH moves to sovereignty/independence (late 1991–92) activate `form_state` Republika Srpska. Prefer “remain in Yugoslavia / rump federation” optics over early `unify_with` annexation to Serbia; `unify_with` (or absorb into FRY) is a late optional follow-on, not the 1990 opener.

### Cited Findings
- SAO Krajina proclaimed 21 December 1990 under Milan Babić after HDZ’s Croatian election victory and Serb autonomy organizing (summer–autumn 1990). — [ICTY: Milan Babić factual statement](https://www.icty.org/x/cases/babic/custom4/en/plea_fact.pdf); [Croatian State Archives / ARHiNET RSK government history](http://arhinet.arhiv.hr/details.aspx?ItemId=3_12382)
- On 1 April 1991 SAO Krajina endorsed joining Serbia; Milošević intervened within half an hour to reverse annexation language toward “remain in Yugoslavia,” per Babić’s ICTY statement—showing the preferred framing was rump-Yugoslavia continuity, not open annexation. — [ICTY Babić factual statement](https://www.icty.org/x/cases/babic/custom4/en/plea_fact.pdf)
- RSK formally proclaimed 19 December 1991 (SAO Krajina + Western Slavonia + SBZS). — [Memorijalni centar RS: Creation of RSK](https://memorijalni-centar.rs/en/istorijski-kontekst/stvaranje-republike-srpske-krajine/); [Wikipedia: Republic of Serbian Krajina](https://en.wikipedia.org/wiki/Republic_of_Serbian_Krajina)
- Bosnian Serb Assembly formed 24 Oct 1991 after BiH Memorandum on Sovereignty (15 Oct 1991); Serb plebiscite to stay in Yugoslavia 9–10 Nov 1991; “Republic of the Serb People of BiH” proclaimed 9 Jan 1992 as part of Yugoslavia; renamed Republika Srpska 12 Aug 1992; BiH independence referendum Feb–Mar 1992 boycotted by most Serbs. — [Memorijalni centar: Proclamation of RS](https://memorijalni-centar.rs/en/istorijski-kontekst/proglasenje-republike-srpske/); [Wikipedia: Republika Srpska](https://en.wikipedia.org/wiki/Republika_Srpska); [Washington Post archive on BiH sovereignty memorandum](https://web.archive.org/web/20181014204212/https:/www.washingtonpost.com/wp-srv/inatl/longterm/balkans/stories/independence101691.htm)

### Inferences
- **Recommended Serbia goal timeline:**

| From | Goals | Notes |
|---|---|---|
| 1960–1989 | `status_quo` (1), `economic_power` (2) | Strong federation / recentralization after 1981 |
| Mid–late 1990 | add `protect_kin` (focus Croatia Serb areas) | Trigger: Croatian HDZ victory / Serb autonomy crisis |
| Late 1990–1991 | add `form_state` → *Republika Srpska Krajina* (or staged SAO→RSK) with `cityIds` in Knin belt / Slavonia as available | Completes when RSK name exists in world |
| Late 1991–1992 | add `form_state` → *Republika Srpska* as BiH `independence` activates | Parallel to BiH leave path; hostConfederation = rump Yugoslavia if modeled |
| 1992–95 | keep `protect_kin`; optional `unify_with` Montenegro / absorb RS–RSK into FRY only if design wants Greater Serbia endgame | Historical Milošević line preferred Yugoslav continuity over formal annexation |

- Croatia/BiH `independence` and Serbia `form_state` should be **conditional/coupled in design docs**: Serbia’s rebel-republic goals fire when those republics’ independenceDesire crosses a high threshold or when they gain an `independence` goal—not in 1980/1987.
- User intent (“if Croatia or BiH declare independence, form RS and RSK”) matches history if timed **1990–92**, with RSK actually preceding full Croatian international recognition and RS overlapping BiH’s independence process.

### Gaps
- Game `form_state` completes on state name existence; it does not encode “stay in Yugoslavia vs join Serbia” constitutional ambiguity documented by Babić/Milošević—document that ambiguity in scenario notes.
- Open sources disagree on how much Belgrade directed vs enabled local SDS projects; ICTY materials support directed coordination, but exact agency weights remain contested historiography.

---

## Montenegro and Slovenia trajectories?

### Takeaway
Slovenia is the **earliest and clearest** independence trajectory (intellectual 1987 → mass 1988 → sovereignty/referendum 1990 → independence/war 1991). Montenegro is the **most federal-loyal** republic through 1992 (stays with Serbia in FRY), with only a brief elite flirtation with the Carrington confederation plan in Oct 1991 before reverting under Belgrade pressure.

### Cited Findings
- Slovenian National Program in *Nova revija* 57 (Feb 1987) explicitly discussed independent Slovene statehood years before the 1991 declaration; Dec 1990 independence referendum passed overwhelmingly; independence declared 25 June 1991; JNA withdrew after ~10 days. — [gov.si path](https://www.slovenija2001.gov.si/10years/path/); [US State Department milestones](https://history.state.gov/milestones/1989-1992/breakup-yugoslavia); [Nova24TV Slovenian Spring](https://nova24tv.eu/featured/30-years-of-independent-slovenia-the-foundations-of-the-slovenian-spring/)
- By late summer 1988, Slovenian communist leaders (incl. Kučan) shifted from rejecting confederation toward open debate on federation vs confederation and whether Yugoslavia remained attractive for Slovenes. — [Nationalities Papers / Cambridge Core](https://www.cambridge.org/core/journals/nationalities-papers/article/changes-in-the-attitudes-of-slovenian-communist-leaders-toward-yugoslav-statehood-in-the-late-1980s/604BE40B038FAAD4635E78DCFAB7438E)
- Montenegro’s 1990 multiparty outcome supported continued federation; after Bulatović briefly accepted the Carrington plan (Oct 1991), Belgrade pressure and domestic backlash reversed course; 1 Mar 1992 referendum: ~95.7–96% of voters (≈66% turnout; minorities/opposition boycott) backed staying in a common Yugoslavia; FRY declared 27 Apr 1992 with Serbia. — [ICG Europe Report 101](https://www.files.ethz.ch/isn/28017/101_legal_status_yugoslavia.pdf); [De Gruyter: Montenegro’s political trajectory](https://www.degruyterbrill.com/document/doi/10.1515/soeu-2018-0014/html); [US State Dept background: Serbia and Montenegro](https://2009-2017.state.gov/outofdate/bgn/serbiaandmontenegro/28187.htm)

### Inferences
- **Slovenia:** treat as lead secessionist—activate high `independenceDesire` from 1987 and `independence` goal by 1989–90; short war then exit. Existing snapshot schedule (1987–90 surge, 1991 peak) is historically well aligned.
- **Montenegro:** keep high `powerBias`, low `independenceDesire` through 1995; goals stay `status_quo` + `economic_power`; in 1992 optionally `unify_with` / remain-in-KF with Serbia rather than `independence`. Do **not** give Montenegro an early independence goal.
- User draft under-specified both; snapshot already models them better than the 1980/1987 independence markers.

### Gaps
- Montenegrin identity dualism (Montenegrin vs Serb) throughout 1960–89 is real but did not produce republican secession policy in this period; scenario should not inflate early independenceDesire.
- Post-1997 Đukanović turn toward independence is outside the 1960–95 core window; mention only if scenario runs past 1995.

---

## What start-of-scenario confederationRules (contributionPercent, unAllowed, armyAllowed, armyLimit, stance) are historically justified?

### Takeaway
For **1960 start**: `unAllowed: false` and `armyAllowed: false` (no republican UN seat; JNA monopoly) are historically solid. `contributionPercent: 95` is **not** a literal fiscal fact—federal finances were a small share of total public spending and republic contributions were one federal revenue stream (~39% of federal revenue in mid-1980s data), not 95% of republican budgets. Prefer either a historically modest remittance (≈20–40) or an explicit **game abstraction** of “high” (60–80) representing federal monopoly over defense/foreign affairs, documented as design fiction—not 95% as history.

### Cited Findings
- IMF analysis of Yugoslav fiscal federalism (1972–90): the federation was financed by tariffs, shared federal sales tax, and **republic contributions (“reverse transfers”)** negotiated annually (in principle tied to GSP shares)—not a fixed 95% skim of republic budgets. — [IMF: Intergovernmental Fiscal Relations in Yugoslavia, 1972–90](https://www.elibrary.imf.org/display/book/9781557752758/ch010.xml)
- Using 1986 as base: total public expenditures ≈33% of GDP, of which federal government ≈7%, republics ≈5%, local ≈3%, SIZs ≈18%; federal revenues included customs ~24%, federal sales tax ~36%, **republic contributions ~39%**. — [IMF: Fiscal Federalism chapter](https://www.elibrary.imf.org/display/book/9781557751911/ch016.xml)
- Current scenario snapshot uses `contributionPercent: 70` for all six members; stance schedules already differentiate republics. — [current-scenario-snapshot.json](./current-scenario-snapshot.json)
- 1960 defense: JNA sole national armed force until Territorial Defence created after 1968–69 National Defense Law; TO financed/commanded substantially at republic/local level thereafter. — [RAND P-6070](https://www.rand.org/content/dam/rand/pubs/papers/2026/P6070.pdf); [NPS JNA thesis](http://hdl.handle.net/10945/19109)
- UN: only the federation was a Member State until post-independence admissions in 1992–93. — [UN member states: Yugoslavia](https://www.un.org/en/about-us/member-states/yugoslavia)

### Inferences
- **Recommended 1960 confederationRules defaults:**

| Rule | Historical justification | Recommended game value | vs user draft |
|---|---|---|---|
| `unAllowed` | Republics not UN subjects | `false` for all | **Agree** with user |
| `armyAllowed` | JNA monopoly in 1960 | `false` for all | **Agree**; optional 1969 TO unlock with low `armyLimit` |
| `armyLimit` | N/A while disallowed; TO later = large militia but light equipment vs JNA | `0` at start; if TO unlock, low limit (e.g. 10–25% of federal force weight) | User “rarely grants” = keep federal AI stingy |
| `contributionPercent` | Reverse transfers ≠ 95% of republic budgets; federal spend ~7% of GDP | **Design choice:** (A) historical-leaning **25–40**, or (B) gameplay-high **60–75** as abstraction; **avoid 95** as “historical” | **Disagree** with user’s 95 as history; 70 in snapshot is already a high abstraction |
| `stance` / schedules | Differ by republic (see Q1) | Keep/refine existing snapshot schedules; do not flatten all to “preserve until 1979” | Snapshot better than user years |
| Federal grant stance | Center resists UN/army grants; uses force to block secession | Encode in federal `status_quo` + grant AI | **Agree** with user intent |

- User design intent (“Yugoslavia always maximizes preserving confederation; ready to use war; rarely grants armies/UN; contribution very high”) is **politically** well grounded for federal AI; only the **95% contribution-as-history** claim should be refined/relabeled as gameplay exaggeration.

### Gaps
- Open IMF chapters describe contribution mechanics clearly but tabulated year-by-year “% of each republic’s budget remitted” is not cleanly extractable as a single 1960 number from the free snippets; hence the range recommendation.
- How ARMISKOP interprets `contributionPercent` (share of GDP vs share of budget vs tax remittance) must be confirmed against game code before locking a number—this notes file treats it as “share of republican fiscal capacity remitted to federation.”

---

## Cross-cutting recommendation: user draft vs history vs current snapshot

### Takeaway
Keep the user’s **federal personality** (integrity maximalist, deny UN/armies, high contribution as gameplay). Rewrite the **republic independence year markers**. Prefer the existing snapshot’s stance breakpoints, then layer phased `stateGoals`.

### Cited Findings
- Snapshot already schedules Slovenian Spring 1987–90, Croatian Spring 1967–71 + 1989–91, BiH late independence, Serbia high powerBias, Montenegro loyalty, Macedonia 1990–91—aligning with sources above. — [current-scenario-snapshot.json](./current-scenario-snapshot.json)
- Snapshot `stateGoals` are still only `status_quo`+`economic_power` for all actors including the federation—insufficient for Serbia’s kin/form_state project and for secessionist republics. — [current-scenario-snapshot.json](./current-scenario-snapshot.json); [nationalGoalPolicy.js goal kinds](../../../shared/government/nationalGoalPolicy.js)

### Inferences
1. **Federation:** `status_quo`+`economic_power`; rules `unAllowed=false`, `armyAllowed=false`, contribution high-as-abstraction (60–75 not 95-as-history).
2. **Independence goals:** Slovenia ~1989; Croatia ~1989–90 (not 1980); Macedonia ~1990–91 (not 1980/87); BiH ~1991–92 (not 1987).
3. **1987 marker:** assign to **Slovenia**, not BiH/Macedonia.
4. **Serbia 1990+:** `protect_kin` → `form_state` RSK → `form_state` RS, coupled to HR/BiH exit paths; delay `unify_with`.
5. **Montenegro:** loyal/`status_quo` through FRY 1992; no early independence.
6. Notify human reviewers that scenario goal schedules are research proposals for implementation, not Finished requirements.

### Gaps
- Implementation wiring (how timed goals are stored—parallel to `stanceSchedule` vs year-triggered patches) is outside this research note’s historical scope.
- Ethnic composition and city control for `form_state`/`control_cities` params are covered in sibling notes (`etnicki-sastav-1960.md`) and should be cross-linked when building concrete goal `params`.
