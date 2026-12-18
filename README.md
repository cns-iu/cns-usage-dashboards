# CNS + HRA + WPP + MHU Analytics Dashboard

Interactive web dashboard for analyzing Amazon CloudFront logs across four platforms:

- **CNS** ([cns.iu.edu](https://cns.iu.edu)) — Cyberinfrastructure for Network Science website analytics
- **HRA** ([humanatlas.io](https://humanatlas.io)) — Human Reference Atlas tool usage analytics
- **WPP** ([wholepersonphysiome.org](https://wholepersonphysiome.org)) — Whole Person Physiome portal, knowledge graph and data-product analytics
- **MHU** ([multiscalehuman.github.io](https://multiscalehuman.github.io/)) — Multiscale Human data Showcase: site telemetry plus usage of the HRA web components it embeds

**Live:** [cns-iu.github.io/cns-usage-dashboards](https://cns-iu.github.io/cns-usage-dashboards/)

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router) + TypeScript + Tailwind CSS v4 |
| Charts | Apache ECharts 6 via echarts-for-react |
| Data Processing | DuckDB (SQL on Parquet) + Python |
| ML Pipeline | Prophet, scikit-learn, ruptures, NLP clustering |
| External Data | PubMed E-utilities, GitHub API (cns-iu/cns-website repo) |
| Testing | pytest (58 data integrity tests) |
| Deployment | GitHub Pages (static export via GitHub Actions) |

## Dashboards

### CNS — 6 pages
18 years of website traffic analytics (2008–2026).

| Page | Route | Highlights |
|------|-------|-----------|
| Overview | `/cns` | Stat cards, monthly trend with publication + event overlay, funding timeline ($42.9M, 81 grants) |
| Traffic | `/cns/traffic` | Long-term trend, hourly + day-of-week patterns, bot trend |
| Content | `/cns/content` | Top 405 publications (PDF downloads matched to titles), workshops, team page views |
| Geography | `/cns/geo` | World map (224 countries), bot rate per country |
| Errors + Security | `/cns/errors` | HTTP status breakdown, error categorization, monthly drilldown panel, security signals |
| Referrers | `/cns/referrers` | Search engine breakdown, top referring domains, trend over time |

### HRA — 7 pages
Tool usage analytics for EUI, RUI, CDE, FTU Explorer, KG Explorer.

| Page | Route | Highlights |
|------|-------|-----------|
| Overview | `/hra` | Stat cards, hourly traffic, monthly unique users |
| Usage + Reliability | `/hra/tools` | Monthly trends with release/event/publication overlay, error rates per tool, fix priorities |
| Tool Behaviour | `/hra/features` | Event types, top UI paths, RUI keyboard usage, CDE workflow funnel |
| Geography | `/hra/geo` | World map (128 countries), tool preference per country, bot traffic |
| Journeys | `/hra/journeys` | Tool transition force graph, cross-tool sessions |
| Insights | `/hra/insights` | 23 data-driven insight cards with embedded charts |
| ML Lab | `/hra/ml` | Prophet forecasts, churn prediction, error clusters, bot detection |

### WPP — 8 pages
Whole Person Physiome usage (Mar 2026 – present): portal, KG/PURL, CDN data products, telemetry.

| Page | Route | Highlights |
|------|-------|-----------|
| Overview | `/wpp` | Stat cards, monthly trend, section breakdown, CDN edge results, top portal pages |
| Traffic | `/wpp/traffic` | Weekly trend, monthly unique visitors, bot trend, hour/day-of-week, requests by host |
| Content | `/wpp/content` | Portal pages + content YAML loads, organ-system digital objects (latest vs draft), KG resources, data-product downloads |
| Interactions | `/wpp/interactions` | `/tr` telemetry: event types, UI paths, session depth, prod vs dev endpoint |
| Geography | `/wpp/geo` | World map, top countries, bot rate per country (country data only from Oct 2026) |
| Errors + Security | `/wpp/errors` | HTTP status, error categories, top 404/5xx, scanner signals (Swagger, .env, MCP probes) |
| Referrers | `/wpp/referrers` | Referrer classes (incl. Dev/Preview), external domains, monthly trend |
| Insights | `/wpp/insights` | 10 data-driven findings recomputed from the JSON at build time |

### MHU — 4 pages
Multiscale Human data Showcase (Oct 2026 – present). MHU is hosted on GitHub Pages and has no CloudFront logs of its own, so its usage comes from two places:
- **Telemetry** that the site sends to `/tr-mhu` (production + Netlify previews) and `/tr-mhu-dev` (localhost) on the **CNS** distribution. The CNS pipeline excludes these rows.
- **Embedded HRA web components** (EUI, CDE). Their JS/CSS, API calls, 3D organ models and `/tr` events appear in the **HRA** logs with a `multiscalehuman` referrer. These rows also stay in the HRA dashboard.

| Page | Route | Highlights |
|------|-------|-----------|
| Overview | `/mhu` | Visitors, widget loads, daily activity, production vs preview origins |
| Interactions | `/mhu/interactions` | `/tr-mhu` event types, clicked UI paths, session depth, reported errors |
| HRA Embeds | `/mhu/embeds` | Widget loads, HRA API endpoints, 3D organs loaded, EUI widget events, HTTP status |
| Audience | `/mhu/audience` | World map, visitors by country, referring origins (prod / PR previews) |

## Project Structure

```
app/
  page.tsx                 # Landing page (pick CNS, HRA, WPP or MHU)
  cns/                     # CNS dashboard (6 pages)
  hra/                     # HRA dashboard (7 pages)
  wpp/                     # WPP dashboard (8 pages)
  mhu/                     # MHU dashboard (4 pages)
  help/page.tsx            # Parquet field dictionary
  components/
    charts/                # 72 chart components (all "use client" + ECharts)
    Navbar.tsx             # CNS/HRA/WPP/MHU toggle + nav links (SITES config)
  lib/chartTheme.ts        # Shared colors, tooltip styles, helpers

data_processing/
  generate_hra_data.py            # HRA: DuckDB SQL → 51 JSON files
  generate_hra_ml_insights.py     # HRA: Prophet + sklearn → 10 JSON files
  fetch_hra_publications.py       # HRA: PubMed API → publications.json
  extract_hra_parquet_dictionary.py # HRA: parquet schema → field dictionary
  generate_cns_data.py            # CNS: DuckDB SQL → 31 JSON files
  fetch_cns_github.py             # CNS: GitHub API → pubs, events, funding, news
  generate_wpp_data.py            # WPP: DuckDB SQL → 36 JSON files
  generate_mhu_data.py            # MHU: CNS /tr-mhu* + HRA MHU-referred rows → 18 JSON files
  run_all.sh                      # Run entire pipeline (HRA + CNS + WPP + MHU + build)
  requirements.txt                # Python dependencies

tests/
  test_data_integrity.py   # 58 pytest tests (file existence, shapes, cross-checks)

data/                      # Place parquet files here (auto-detected by scripts)
  hra/                     # HRA CloudFront parquet logs
  cns/                     # CNS CloudFront parquet logs
  wpp/                     # WPP CloudFront parquet logs

public/data/
  hra/                     # 51 HRA JSON files (generated)
  cns/                     # 31 CNS JSON files (generated)
  wpp/                     # 36 WPP JSON files (generated)
  mhu/                     # 18 MHU JSON files (generated)
```

## Quick Start

```bash
# Install
npm install
pip install -r data_processing/requirements.txt

# Run full pipeline (data + build)
./data_processing/run_all.sh

# Selective runs
./data_processing/run_all.sh --hra-only
./data_processing/run_all.sh --cns-only
./data_processing/run_all.sh --wpp-only
./data_processing/run_all.sh --mhu-only   # needs CNS + HRA parquets
./data_processing/run_all.sh --skip-fetch   # skip PubMed/GitHub API calls

# Development
npm run dev                   # localhost:3000
npm run build                 # static export to out/ (deployed by .github/workflows/deploy.yml)
npm run lint                  # ESLint

# Testing
pytest tests/ -v
pytest tests/ -k "hra"        # HRA tests only
pytest tests/ -k "cns"        # CNS tests only
pytest tests/ -k "wpp"        # WPP tests only
pytest tests/ -k "mhu"        # MHU tests only
pytest tests/ -k "pipeline"   # Pipeline checks only
```

The pipeline auto-detects the latest parquet in `data/hra/`, `data/cns/` and `data/wpp/` by modification time. Drop a new parquet (e.g. `2026-05-01_hra-logs.parquet`) into the directory and rerun — no script edits needed.

## Pipeline Stages

### HRA

```
data/hra/*.parquet (CloudFront logs)
    ↓
[1] Deduplicate exact rows  →  ~1,500 dupes removed (0.01%)
[2] Filter traffic_type='Likely Human'  →  78% of rows
[3] Filter tool URIs (/eui/, /rui/, /cde/, /ftu-explorer/, /kg-explorer/)
[4] Aggregate via DuckDB SQL  →  51 JSON files
[5] ML pipeline (Prophet, KMeans, RandomForest, IsolationForest)  →  10 JSON files
[6] PubMed fetch + dedup (preprint vs journal)  →  publications.json
    ↓
public/data/hra/*.json
    ↓
Next.js static build  →  HTML + JS bundles  →  GitHub Pages
```

### CNS

```
data/cns/*.parquet (CloudFront logs)
    ↓
[1] Deduplicate exact rows  →  ~631K dupes removed (3.8%)
[2] Exclude /tr-mhu* (MHU telemetry; see MHU)
[3] Filter traffic_type='Likely Human'  →  77% of rows
[4] Categorize content (Publications, Presentations, News, Workshops, Team, etc.)
[5] Normalize paths (collapse double slashes, strip trailing slashes, merge variants)
[6] Aggregate via DuckDB SQL  →  31 JSON files
[7] GitHub fetch (cns-iu/cns-website repo) → publications, events, funding, news
[8] Match top PDFs to publication titles (filename → DOI/title enrichment)
    ↓
public/data/cns/*.json
    ↓
Next.js static build  →  HTML + JS bundles  →  GitHub Pages
```

### WPP

```
data/wpp/*.parquet (CloudFront logs: Portal, KG/PURL, CDN, Events)
    ↓
[1] Deduplicate exact rows
[2] Tag scanner/probe requests by path (Swagger, .env/.git, WordPress, MCP/SSE, backups…)
    — ~33% of "Likely Human" rows are probes, so page-level views exclude them
[3] Classify sections (portal pages, content YAML, KG datasets/objects, SPARQL, data products, telemetry)
[4] Classify referrers (Self, Direct, Dev/Preview, Google, Stanford, GitHub, CNS/IU/HRA…)
[5] Aggregate via DuckDB SQL  →  36 JSON files
    ↓
public/data/wpp/*.json
```

### MHU

```
data/cns/*.parquet  →  cs_uri_stem LIKE '/tr-mhu%'           (MHU telemetry)
data/hra/*.parquet  →  referrer LIKE '%multiscalehuman%'     (embedded HRA widgets)
    ↓
[1] Deduplicate exact rows, keep traffic_type='Likely Human'
[2] Classify origin: Production (multiscalehuman.github.io), Netlify Preview, Local Dev
[3] Telemetry: event category:type, UI path, sessions, decoded error details
[4] Embeds: wc.js loads per widget, API endpoints, .glb organ models, EUI /tr events, status
[5] Aggregate via DuckDB SQL  →  18 JSON files
    ↓
public/data/mhu/*.json
```

## Data Sources

| Source | Script | Output | Volume |
|--------|--------|--------|--------|
| HRA CloudFront logs | `generate_hra_data.py` | 51 JSON files | 38.4M rows, Jun 2023 – Dec 2026 |
| HRA ML pipeline | `generate_hra_ml_insights.py` | 10 JSON files | Forecasts, clusters, churn, bot scores |
| PubMed (NCBI E-utilities) | `fetch_hra_publications.py` | `publications.json` | 62 papers, deduplicated |
| CNS CloudFront logs | `generate_cns_data.py` | 31 JSON files | 18.0M rows, Apr 2008 – Dec 2026 |
| WPP CloudFront logs | `generate_wpp_data.py` | 36 JSON files | 238K rows, Mar 2026 – Dec 2026 |
| CNS + HRA logs (MHU rows) | `generate_mhu_data.py` | 18 JSON files | 150 telemetry + 5.7K HRA rows, Oct 2026 – Dec 2026 |
| cns-iu/cns-website (GitHub) | `fetch_cns_github.py` | 4 JSON files | 403 pubs, 1,000 events, 90 grants ($56.2M), 189 news |

## Key Metrics (based on latest file processed)

### HRA
- **Date range:** Jun 2023 – Dec 2026 (~42 months)
- **Total requests:** 38.4M (75.4% human, 22.8% bot, 1.8% AI crawler)
- **Tool visits:** 164,283 (KG Explorer 124,270 · EUI 17,375 · RUI 8,672 · CDE 7,604 · FTU Explorer 6,362)
- **Error events:** 100,868 — clustered into actionable buckets via TF-IDF + KMeans. Excludes ~5.2M error events from a third-party KG Explorer mirror (msdc.fudan.edu.cn) stuck in a `History.replaceState` loop in Oct 2026
- **Countries:** 157
- **Publications:** 62 (PubMed)
- **Releases tracked:** v1.4 through v2.4 (6 releases)

### CNS
- **Date range:** Apr 2008 – Dec 2026 (~18 years)
- **Total requests:** 18.0M (76.3% human, 21.6% bot, 2.1% AI crawler)
- **HTTP errors:** 2.8M HTTP 404s + 1.8M HTTP 500s, categorized into actionable buckets
- **Countries:** 228
- **Publications:** 403 (1992–2026, from GitHub)
- **Events tracked:** 1,000 conferences, workshops, tutorials
- **Funding tracked:** $56.2M across 90 grants (NSF, NIH, others)
- **News articles:** 189 (2003–2026)

### WPP
- **Date range:** Mar 2026 – Dec 2026 (~9 months)
- **Total requests:** 238K (91.0% labelled human, 6.5% bot, 2.6% AI crawler), but ~33% of "human" rows are scanner probes
- **Unique visitors:** 29.9K (anon_id)
- **Organ systems in KG:** 16 (cardiovascular most viewed)
- **Countries:** 78 (country field populated only from 20 Oct 2026)

### MHU
- **Date range:** 28 Oct 2026 – 13 Dec 2026 (telemetry to 2 Dec, from the CNS logs)
- **Visitors:** 167 distinct anon_id loading HRA widgets from production (154 loaded the EUI)
- **HRA requests from MHU:** 4,925 production + 650 from Netlify PR previews
- **Telemetry:** 78 production events in 34 sessions; most clicks are on the cookie banner

## Team

Kaustav Deka · Aydian Brown · Akriti Kumari
Indiana University, Bloomington
