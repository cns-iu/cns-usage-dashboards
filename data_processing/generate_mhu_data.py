#!/usr/bin/env python3
"""
DuckDB-native data pipeline for the Multiscale Human data Showcase (MHU) dashboard.

multiscalehuman.github.io is a static site with no CloudFront logs of its own.
Its usage is pieced together from two sources:

  1. MHU telemetry  — the site sends events to /tr-mhu (production + previews)
                      and /tr-mhu-dev (localhost) on the CNS CloudFront
                      distribution, so they live in the CNS parquet.
                      (generate_cns_data.py drops these rows.)
  2. HRA embeds     — MHU embeds HRA web components (EUI, CDE visualization).
                      They load JS/CSS, call apps.humanatlas.io APIs, fetch 3D
                      organ models from cdn.humanatlas.io and send their own
                      telemetry to the HRA /tr endpoint. All of these requests
                      carry an MHU referrer, so they are picked out of the
                      HRA parquet by referrer.

Writes public/data/mhu/mhu_*.json for Next.js to import at build time.
"""

import argparse
import glob
import json
import os

import duckdb


def _latest_parquet(directory: str, pattern: str = "*.parquet") -> str:
    """Find the most recently modified parquet in a directory."""
    files = sorted(glob.glob(os.path.join(directory, pattern)), key=os.path.getmtime, reverse=True)
    return files[0] if files else ""


CNS_PARQUET_DEFAULT = _latest_parquet("data/cns", "*cns-logs*.parquet")
HRA_PARQUET_DEFAULT = _latest_parquet("data/hra", "*hra-logs*.parquet")
OUT_DEFAULT = "public/data/mhu"

HUMAN = "traffic_type = 'Likely Human'"
PROD = "env = 'Production'"

# Where a request came from. The referrer holds the referring host only.
ENV_CASE = r"""CASE
    WHEN referrer = 'multiscalehuman.github.io' THEN 'Production'
    WHEN referrer LIKE '%multiscalehuman.netlify.app' THEN 'Netlify Preview'
    WHEN referrer IN ('localhost', '127.0.0.1') OR cs_uri_stem LIKE '/tr-mhu-dev%' THEN 'Local Dev'
    ELSE 'Unknown'
END"""

WIDGET_NAMES = {
    "ccf-eui": "EUI (Exploration User Interface)",
    "cde-visualization-wc": "CDE Visualization",
}

HRA_SECTION_CASE = r"""CASE
    WHEN site = 'Events' THEN 'Widget Telemetry (/tr)'
    WHEN site = 'API' THEN 'HRA API (apps.humanatlas.io)'
    WHEN cs_uri_stem LIKE '/digital-objects/ref-organ/%' THEN '3D Reference Organs'
    WHEN site = 'KG' THEN 'KG / Digital Objects (other)'
    WHEN cs_uri_stem LIKE '/ui/%' THEN 'Web Component Code (JS/CSS/icons)'
    WHEN site = 'CDN' THEN 'CDN (other)'
    ELSE 'Other (' || COALESCE(site, '?') || ')'
END"""


def write_json(path: str, data: object) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=True)
    print(f"  ✓ {os.path.basename(path)}")


def run(cns_parquet: str, hra_parquet: str, out: str) -> None:
    os.makedirs(out, exist_ok=True)
    con = duckdb.connect()
    con.execute("PRAGMA threads=4")

    def q(sql: str):
        return con.execute(sql).df().to_dict(orient="records")

    def one(sql: str):
        return con.execute(sql).fetchone()

    # ─── Load ─────────────────────────────────────────────────────────────────
    # Telemetry: /tr-mhu and /tr-mhu-dev from the CNS distribution.
    con.execute(f"""
        CREATE TEMP TABLE tel AS
        SELECT *,
            {ENV_CASE} AS env,
            query['event'] AS event_full,
            split_part(query['event'], ':', 1) AS event_category,
            regexp_replace(query['event'], '^.*:', '') AS event_type,
            query['sessionId'] AS session_id
        FROM (SELECT DISTINCT * FROM read_parquet('{cns_parquet}') WHERE cs_uri_stem LIKE '/tr-mhu%')
    """)
    # HRA requests made from MHU pages (web components, API, 3D models, widget telemetry).
    con.execute(f"""
        CREATE TEMP TABLE hra AS
        SELECT *, {ENV_CASE} AS env
        FROM (SELECT DISTINCT * FROM read_parquet('{hra_parquet}') WHERE referrer LIKE '%multiscalehuman%')
    """)
    con.execute(f"ALTER TABLE hra ADD COLUMN section VARCHAR")
    con.execute(f"UPDATE hra SET section = {HRA_SECTION_CASE}")

    TEL = f"tel WHERE {HUMAN} AND event_full IS NOT NULL"
    TEL_PROD = f"{TEL} AND {PROD}"
    HRA_H = f"hra WHERE {HUMAN}"
    HRA_PROD = f"{HRA_H} AND {PROD}"

    # ─── Metadata ─────────────────────────────────────────────────────────────
    t_first, t_last, t_rows = one("SELECT MIN(date)::VARCHAR, MAX(date)::VARCHAR, count(*)::BIGINT FROM tel")
    h_first, h_last, h_rows = one("SELECT MIN(date)::VARCHAR, MAX(date)::VARCHAR, count(*)::BIGINT FROM hra")
    dates = [d for d in (t_first, t_last, h_first, h_last) if d]
    write_json(f"{out}/mhu_data_metadata.json", {
        "first_date": min(dates) if dates else None,
        "last_date": max(dates) if dates else None,
        "telemetry_first_date": t_first,
        "telemetry_last_date": t_last,
        "telemetry_rows": t_rows,
        "hra_first_date": h_first,
        "hra_last_date": h_last,
        "hra_rows": h_rows,
        "cns_parquet": os.path.basename(cns_parquet),
        "hra_parquet": os.path.basename(hra_parquet),
    })

    # ─── Headline stats (production unless stated) ────────────────────────────
    r = one(f"""
        SELECT
            (SELECT count(*) FROM {TEL_PROD})::BIGINT,
            (SELECT count(DISTINCT session_id) FROM {TEL_PROD} AND length(session_id) >= 4)::BIGINT,
            (SELECT count(*) FROM {TEL_PROD} AND event_category = 'necessary' AND event_type = 'error')::BIGINT,
            (SELECT count(*) FROM {HRA_PROD})::BIGINT,
            (SELECT count(DISTINCT anon_id) FROM {HRA_PROD})::BIGINT,
            (SELECT count(*) FROM {HRA_PROD} AND regexp_matches(cs_uri_stem, '^/ui/[^/]+/wc\\.js$'))::BIGINT,
            (SELECT count(*) FROM {HRA_PROD} AND cs_uri_stem LIKE '%.glb')::BIGINT,
            (SELECT count(*) FROM {HRA_PROD} AND site = 'Events')::BIGINT,
            (SELECT count(*) FROM {HRA_H})::BIGINT,
            (SELECT count(*) FROM {TEL})::BIGINT,
            (SELECT count(*) FROM hra WHERE traffic_type <> 'Likely Human')::BIGINT,
            (SELECT count(DISTINCT c_country) FROM {HRA_PROD} AND c_country IS NOT NULL AND c_country NOT IN ('-', ''))::BIGINT
    """)
    write_json(f"{out}/mhu_stats.json", {
        "tel_events": r[0],
        "tel_sessions": r[1],
        "tel_errors": r[2],
        "hra_requests": r[3],
        "hra_visitors": r[4],
        "widget_loads": r[5],
        "organ_model_loads": r[6],
        "widget_events": r[7],
        "hra_requests_all_env": r[8],
        "tel_events_all_env": r[9],
        "hra_bot_requests": r[10],
        "countries": r[11],
    })

    # ─── Environments (where requests come from) ──────────────────────────────
    write_json(f"{out}/mhu_environments.json", q(f"""
        WITH t AS (SELECT env, count(*)::BIGINT AS n FROM {TEL} GROUP BY env),
             h AS (SELECT env, count(*)::BIGINT AS n, count(DISTINCT anon_id)::BIGINT AS v FROM {HRA_H} GROUP BY env)
        SELECT env, COALESCE(t.n, 0)::BIGINT AS tel_events, COALESCE(h.n, 0)::BIGINT AS hra_requests,
               COALESCE(h.v, 0)::BIGINT AS hra_visitors
        FROM t FULL OUTER JOIN h USING (env)
        ORDER BY hra_requests + tel_events DESC
    """))
    write_json(f"{out}/mhu_origins.json", q(f"""
        SELECT CASE WHEN referrer LIKE '%--multiscalehuman.netlify.app' AND NOT referrer LIKE 'pr-%'
                    THEN '(deploy-id)--multiscalehuman.netlify.app' ELSE referrer END AS origin,
               {ENV_CASE} AS env, count(*)::BIGINT AS count, count(DISTINCT anon_id)::BIGINT AS visitors
        FROM {HRA_H} GROUP BY ALL ORDER BY count DESC LIMIT 20
    """))

    # ─── Daily activity (production) ──────────────────────────────────────────
    write_json(f"{out}/mhu_daily.json", q(f"""
        WITH d AS (
            SELECT range::DATE AS date FROM range(
                (SELECT MIN(date) FROM (SELECT date FROM tel UNION ALL SELECT date FROM hra))::TIMESTAMP,
                (SELECT MAX(date) FROM (SELECT date FROM tel UNION ALL SELECT date FROM hra))::TIMESTAMP + INTERVAL 1 DAY,
                INTERVAL 1 DAY)
        ),
        t AS (SELECT date, count(*) AS events, count(DISTINCT session_id) AS sessions FROM {TEL_PROD} GROUP BY date),
        h AS (SELECT date, count(*) AS requests, count(DISTINCT anon_id) AS visitors,
                     SUM(CASE WHEN regexp_matches(cs_uri_stem, '^/ui/[^/]+/wc\\.js$') THEN 1 ELSE 0 END) AS widget_loads
              FROM {HRA_PROD} GROUP BY date)
        SELECT strftime(d.date, '%Y-%m-%d') AS date,
               COALESCE(t.events, 0)::BIGINT AS tel_events,
               COALESCE(t.sessions, 0)::BIGINT AS tel_sessions,
               COALESCE(h.requests, 0)::BIGINT AS hra_requests,
               COALESCE(h.visitors, 0)::BIGINT AS hra_visitors,
               COALESCE(h.widget_loads, 0)::BIGINT AS widget_loads
        FROM d LEFT JOIN t USING (date) LEFT JOIN h USING (date)
        ORDER BY d.date
    """))
    write_json(f"{out}/mhu_weekly.json", q(f"""
        SELECT strftime(date_trunc('week', date)::DATE, '%Y-%m-%d') AS week,
               SUM(CASE WHEN env = 'Production' THEN 1 ELSE 0 END)::BIGINT AS production,
               SUM(CASE WHEN env = 'Netlify Preview' THEN 1 ELSE 0 END)::BIGINT AS preview,
               count(DISTINCT CASE WHEN env = 'Production' THEN anon_id END)::BIGINT AS prod_visitors
        FROM {HRA_H} GROUP BY week ORDER BY week
    """))

    # ─── MHU telemetry (/tr-mhu) ──────────────────────────────────────────────
    write_json(f"{out}/mhu_tel_event_types.json", q(f"""
        SELECT event_full, event_category, event_type AS event,
               SUM(CASE WHEN {PROD} THEN 1 ELSE 0 END)::BIGINT AS count,
               count(*)::BIGINT AS all_env
        FROM {TEL} GROUP BY ALL ORDER BY count DESC, all_env DESC
    """))
    write_json(f"{out}/mhu_tel_ui_paths.json", q(f"""
        SELECT COALESCE(NULLIF(query['path'], ''), '(none)') AS path, count(*)::BIGINT AS count
        FROM {TEL_PROD} AND event_category = 'statistics'
        GROUP BY path ORDER BY count DESC LIMIT 20
    """))
    # Query values are form-encoded ('+' = space). Strip Vite's '&t=<ts>' cache
    # busters so repeated dev reloads of the same module group together.
    write_json(f"{out}/mhu_tel_errors.json", q(f"""
        WITH e AS (
            SELECT env,
                COALESCE(query['e.reason.name'], 'Error') AS name,
                url_decode(replace(COALESCE(query['e.reason.message'], query['e.message'], ''), '+', ' ')) AS msg,
                url_decode(replace(COALESCE(query['e.reason.url'], ''), '+', ' ')) AS url,
                COALESCE(query['e.reason.status'], '') AS status
            FROM {TEL} AND event_category = 'necessary' AND event_type = 'error'
        )
        SELECT
            CASE
                WHEN msg = 'Script error.' THEN 'Cross-origin script error'
                WHEN name = 'HttpErrorResponse' AND (url LIKE '%humanatlas.io%' OR msg LIKE '%humanatlas.io%') THEN 'HRA API request failed'
                WHEN name = 'HttpErrorResponse' THEN 'HTTP request failed'
                WHEN msg LIKE 'error loading dynamically imported module%' THEN 'Dev server module reload'
                WHEN name = 'ContentValidationError' THEN 'Content validation'
                WHEN msg LIKE 'NG0%' THEN 'Angular runtime error'
                ELSE name
            END AS kind,
            name,
            left(regexp_replace(msg, '&t=[0-9]+', ''), 200) AS detail,
            url, status, env, count(*)::BIGINT AS count
        FROM e GROUP BY ALL ORDER BY count DESC, kind
    """))
    write_json(f"{out}/mhu_tel_sessions.json", q(f"""
        WITH s AS (SELECT session_id AS sid, count(*) AS n FROM {TEL_PROD}
                   AND length(session_id) >= 4 GROUP BY sid)
        SELECT depth, sessions FROM (
            SELECT CASE WHEN n = 1 THEN '1 event' WHEN n <= 3 THEN '2-3 events'
                        WHEN n <= 10 THEN '4-10 events' ELSE '11+ events' END AS depth,
                   CASE WHEN n = 1 THEN 1 WHEN n <= 3 THEN 2 WHEN n <= 10 THEN 3 ELSE 4 END AS ord,
                   count(*)::BIGINT AS sessions
            FROM s GROUP BY ALL) ORDER BY ord
    """))

    # ─── HRA web components embedded in MHU (production) ─────────────────────
    widgets = q(f"""
        SELECT regexp_extract(cs_uri_stem, '^/ui/([^/]+)/wc\\.js$', 1) AS widget,
               count(*)::BIGINT AS loads, count(DISTINCT anon_id)::BIGINT AS visitors
        FROM {HRA_PROD} AND regexp_matches(cs_uri_stem, '^/ui/[^/]+/wc\\.js$')
        GROUP BY widget ORDER BY loads DESC
    """)
    for w in widgets:
        w["name"] = WIDGET_NAMES.get(w["widget"], w["widget"])
    write_json(f"{out}/mhu_hra_widgets.json", widgets)
    write_json(f"{out}/mhu_hra_sections.json", q(f"""
        SELECT section, count(*)::BIGINT AS count, count(DISTINCT anon_id)::BIGINT AS visitors
        FROM {HRA_PROD} GROUP BY section ORDER BY count DESC
    """))
    write_json(f"{out}/mhu_hra_api_endpoints.json", q(f"""
        SELECT cs_uri_stem AS path, count(*)::BIGINT AS count,
               SUM(CASE WHEN sc_status >= 400 OR sc_status = 0 THEN 1 ELSE 0 END)::BIGINT AS failed
        FROM {HRA_PROD} AND site = 'API'
        GROUP BY path ORDER BY count DESC LIMIT 20
    """))
    write_json(f"{out}/mhu_hra_organs.json", q(f"""
        SELECT regexp_extract(cs_uri_stem, '^/digital-objects/ref-organ/([^/]+)/', 1) AS organ,
               count(*)::BIGINT AS loads, count(DISTINCT anon_id)::BIGINT AS visitors
        FROM {HRA_PROD} AND regexp_matches(cs_uri_stem, '^/digital-objects/ref-organ/[^/]+/.*\\.glb$')
        GROUP BY organ ORDER BY loads DESC
    """))
    WIDGET_TEL = f"{HRA_PROD} AND site = 'Events' AND query['event'] IS NOT NULL"
    write_json(f"{out}/mhu_hra_widget_event_types.json", q(f"""
        SELECT regexp_replace(query['event'], '^.*:', '') AS event, count(*)::BIGINT AS count
        FROM {WIDGET_TEL} GROUP BY event ORDER BY count DESC
    """))
    write_json(f"{out}/mhu_hra_widget_ui_paths.json", q(f"""
        SELECT COALESCE(NULLIF(query['path'], ''), '(root)') AS path, count(*)::BIGINT AS count
        FROM {WIDGET_TEL} GROUP BY path ORDER BY count DESC LIMIT 20
    """))
    write_json(f"{out}/mhu_hra_status.json", q(f"""
        SELECT sc_status AS status, count(*)::BIGINT AS count
        FROM {HRA_PROD} GROUP BY status ORDER BY count DESC
    """))

    # ─── Geography (production; HRA requests carry far more country data) ────
    write_json(f"{out}/mhu_geo_distribution.json", q(f"""
        SELECT c_country, count(DISTINCT anon_id)::BIGINT AS visitors, count(*)::BIGINT AS visits
        FROM {HRA_PROD} AND c_country IS NOT NULL AND c_country NOT IN ('-', '')
        GROUP BY c_country ORDER BY visitors DESC, visits DESC
    """))

    n = len([f for f in os.listdir(out) if f.endswith(".json")])
    print(f"\nAll done — {n} files in {out}/")


def parse_args():
    p = argparse.ArgumentParser(description="Generate MHU dashboard JSON from CNS (/tr-mhu) and HRA (referrer) logs")
    p.add_argument("--cns-parquet", default=CNS_PARQUET_DEFAULT, help="CNS parquet holding /tr-mhu telemetry")
    p.add_argument("--hra-parquet", default=HRA_PARQUET_DEFAULT, help="HRA parquet holding MHU-referred requests")
    p.add_argument("--out", default=OUT_DEFAULT, help="Output directory")
    return p.parse_args()


if __name__ == "__main__":
    args = parse_args()
    print(f"MHU data pipeline: {args.cns_parquet} + {args.hra_parquet} → {args.out}/")
    run(args.cns_parquet, args.hra_parquet, args.out)
