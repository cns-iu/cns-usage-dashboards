#!/usr/bin/env python3
"""
DuckDB-native data pipeline for the Whole Person Physiome (WPP) dashboard.

wholepersonphysiome.org is structured like the HRA Portal (Angular portal with
YAML-driven content pages, a KG / PURL server, a CDN for data products and a
small telemetry endpoint) and uses the same 40-column CloudFront schema as
HRA and CNS.

Sites in the parquet:
  Portal  — www.wholepersonphysiome.org (+ raw cloudfront alias)
  KG      — kg.* and purl.* (digital objects per organ system, SPARQL)
  CDN     — cdn.* (data-products reports, visualizations)
  Events  — /tr and /tr-dev telemetry (statistics:click / change / pageView)

Writes public/data/wpp/wpp_*.json for Next.js to import at build time.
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


PARQUET_DEFAULT = _latest_parquet("data/wpp") or "data/wpp/2026-12-02_wpp-logs.parquet"
OUT_DEFAULT = "public/data/wpp"

HUMAN = "traffic_type = 'Likely Human'"

# Scanner / probe requests. Many are labelled "Likely Human" by the UA classifier,
# so page-level views exclude them explicitly.
PROBE_CASE = r"""CASE
    WHEN regexp_matches(cs_uri_stem, '(^|/)\.(env|git|aws|svn|claude|vscode|ds_store|htaccess|htpasswd|ssh)', 'i') THEN 'Git/.env exposure'
    WHEN regexp_matches(cs_uri_stem, '(^|/)(mcp|sse)/?$', 'i') THEN 'MCP/SSE endpoint probing'
    WHEN regexp_matches(cs_uri_stem, '(swagger|api-docs|apidocs|openapi|actuator|webjars|graphql|^/docs/?$|^/api/docs)', 'i') THEN 'API/Swagger discovery'
    WHEN cs_uri_stem ILIKE '%wiz_attack_surface_scanner%' THEN 'Wiz attack-surface scanner'
    WHEN regexp_matches(cs_uri_stem, '(wp-admin|wp-login|xmlrpc|wp-includes|wp-json)', 'i') THEN 'WordPress probing'
    WHEN regexp_matches(cs_uri_stem, '(config\.(ini|php|json|yml|yaml)$|phpinfo|server_info|server-status|/console|/manager|phpmyadmin|cgi-bin)', 'i') THEN 'Config/admin probe'
    WHEN regexp_matches(cs_uri_stem, '\.(php|asp|aspx|jsp|cgi)$', 'i') THEN 'Script-extension probe'
    WHEN regexp_matches(cs_uri_stem, '(\.(sql|bak|old|swp|tar|tgz|gz|zip|7z|rar)$|/wp-content/plugins/)', 'i') THEN 'Backup/dump file probe'
    WHEN cs_uri_query ILIKE '%jndi%' THEN 'Log4Shell (JNDI injection)'
    WHEN cs_uri_query ILIKE '%union%select%' OR cs_uri_query ILIKE '%select%from%' THEN 'SQL injection'
    WHEN cs_uri_query ILIKE '%<script%' OR cs_uri_query ILIKE '%alert(%' THEN 'XSS attempt'
    WHEN cs_uri_query ILIKE '%/etc/passwd%' OR cs_uri_stem LIKE '%../%' THEN 'Path traversal'
    WHEN cs_uri_stem IN ('/officialsite') OR cs_uri_stem LIKE '/Alvin9999/%' THEN 'Proxy/mirror probe'
    WHEN site = 'Portal'
         AND regexp_matches(cs_uri_stem, '\.(ico|png|jpe?g|gif)$', 'i')
         AND NOT cs_uri_stem LIKE '/assets/%'
         AND NOT cs_uri_stem LIKE '/wp-content/%'
         AND cs_uri_stem NOT IN ('/favicon.ico', '/favicon.png', '/apple-touch-icon.png', '/apple-touch-icon-precomposed.png')
         THEN 'Favicon/logo fingerprinting'
    ELSE NULL
END"""

SECTION_CASE = r"""CASE
    WHEN probe IS NOT NULL THEN 'Scanner / Probe'
    WHEN site = 'Events' THEN 'Telemetry'
    WHEN site = 'Portal' AND cs_uri_stem LIKE '/assets/content/%' THEN 'Portal Content (YAML/media)'
    WHEN site = 'Portal' AND is_route THEN 'Portal Pages'
    WHEN site = 'Portal' THEN 'Portal Assets'
    WHEN site = 'KG' AND cs_uri_stem LIKE '/kg/%' THEN 'KG Datasets'
    WHEN site = 'KG' AND (cs_uri_stem LIKE '/wpp/%' OR cs_uri_stem LIKE '/collection/%' OR cs_uri_stem LIKE '/schema/%') THEN 'KG Digital Objects'
    WHEN site = 'KG' AND cs_uri_stem LIKE '/sparql%' THEN 'SPARQL'
    WHEN site = 'KG' AND cs_uri_stem = '/' THEN 'KG Landing'
    WHEN site = 'KG' THEN 'KG Other'
    WHEN cs_uri_stem LIKE '/data-products/%' THEN 'Data Products'
    WHEN cs_uri_stem = '/' THEN 'CDN Landing'
    ELSE 'CDN Other'
END"""

REFERRER_CLASS = r"""CASE
    WHEN referrer IS NULL OR referrer IN ('', '-') THEN 'Direct'
    WHEN referrer LIKE '%wholepersonphysiome.org' OR referrer IN (
        'drjgoh8q5i95h.cloudfront.net', 'd3owixale4yg9c.cloudfront.net',
        'd39mdud48nim82.cloudfront.net', 'd3ry6v48ypvkk.cloudfront.net') THEN 'Self (WPP)'
    WHEN referrer IN ('localhost', '127.0.0.1') OR referrer LIKE '%netlify.app' THEN 'Dev / Preview'
    WHEN referrer LIKE '%google.%' THEN 'Google'
    WHEN referrer LIKE '%bing.com' OR referrer LIKE '%duckduckgo%' OR referrer LIKE '%yahoo.%' OR referrer LIKE '%baidu.%' THEN 'Other Search'
    WHEN referrer LIKE '%stanford.edu' THEN 'Stanford'
    WHEN referrer LIKE '%github.io' OR referrer LIKE '%github.com' THEN 'GitHub'
    WHEN referrer LIKE '%iu.edu' OR referrer LIKE '%humanatlas.io' OR referrer LIKE '%indiana.edu' THEN 'CNS / IU / HRA'
    WHEN referrer LIKE '%chatgpt%' OR referrer LIKE '%openai%' OR referrer LIKE '%perplexity%' OR referrer LIKE '%claude.ai' THEN 'AI Assistants'
    ELSE 'Other'
END"""

DATA_PRODUCT_TYPE = r"""CASE
    WHEN cs_uri_stem LIKE '%.csv' THEN 'CSV report'
    WHEN cs_uri_stem LIKE '%.vl.json' THEN 'Vega-Lite spec'
    WHEN cs_uri_stem LIKE '%.html' THEN 'Visualization page'
    WHEN cs_uri_stem LIKE '%.md' THEN 'Markdown doc'
    WHEN regexp_matches(cs_uri_stem, '\.(png|svg|jpe?g)$') THEN 'Image'
    WHEN cs_uri_stem LIKE '%/' THEN 'Directory index'
    ELSE 'Other'
END"""

ERROR_CATEGORY = r"""CASE
    WHEN probe IS NOT NULL AND sc_status BETWEEN 400 AND 499 THEN 'Scanner/Attack Probes (4xx)'
    WHEN sc_status = 404 AND site = 'KG' THEN 'Missing KG Resources (404)'
    WHEN sc_status = 404 AND site = 'CDN' THEN 'Missing CDN Files (404)'
    WHEN sc_status = 404 AND cs_uri_stem LIKE '/wp-content/%' THEN 'Legacy WordPress Assets (404)'
    WHEN sc_status = 404 THEN 'Other Broken Links (404)'
    WHEN sc_status = 403 THEN 'Access Denied (403)'
    WHEN sc_status = 405 THEN 'Method Not Allowed (405)'
    WHEN sc_status IN (502, 504) THEN 'Gateway Errors (502/504)'
    WHEN sc_status >= 500 THEN 'Server Errors (5xx)'
    ELSE 'Other HTTP Errors'
END"""

CLOUDFRONT_ALIASES = ("drjgoh8q5i95h.cloudfront.net", "d3owixale4yg9c.cloudfront.net",
                      "d39mdud48nim82.cloudfront.net", "d3ry6v48ypvkk.cloudfront.net")


def write_json(path: str, data: object) -> None:
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=True)
    print(f"  ✓ {os.path.basename(path)}")


def run(parquet: str, out: str) -> None:
    os.makedirs(out, exist_ok=True)
    con = duckdb.connect()
    con.execute("PRAGMA threads=4")

    raw_count = con.execute(f"SELECT count(*) FROM read_parquet('{parquet}')").fetchone()[0]
    con.execute(f"CREATE TEMP TABLE base AS SELECT DISTINCT * FROM read_parquet('{parquet}')")
    deduped = con.execute("SELECT count(*) FROM base").fetchone()[0]
    if raw_count - deduped > 0:
        print(f"⚠ Removed {raw_count - deduped:,} duplicate rows — {deduped:,} rows remain")

    # Enrich once with derived columns used throughout.
    con.execute(f"""
        CREATE TEMP TABLE logs AS
        SELECT *,
            strftime(date, '%Y-%m') AS month_year,
            {PROBE_CASE} AS probe,
            (NOT regexp_matches(cs_uri_stem, '\\.[A-Za-z0-9]{{1,6}}$')) AS is_route
        FROM base
    """)
    con.execute(f"ALTER TABLE logs ADD COLUMN section VARCHAR")
    con.execute(f"UPDATE logs SET section = {SECTION_CASE}")
    P = "logs"

    def q(sql: str):
        return con.execute(sql).df().to_dict(orient="records")

    def one(sql: str):
        return con.execute(sql).fetchone()

    # ─── Metadata ─────────────────────────────────────────────────────────────
    first, last, total, users = one(f"""
        SELECT MIN(date)::VARCHAR, MAX(date)::VARCHAR, count(*)::BIGINT, count(DISTINCT anon_id)::BIGINT FROM {P}
    """)
    geo_first = one(f"SELECT MIN(date)::VARCHAR FROM {P} WHERE c_country IS NOT NULL AND c_country NOT IN ('-', '')")[0]
    tel_first = one(f"SELECT MIN(date)::VARCHAR FROM {P} WHERE site = 'Events'")[0]
    write_json(f"{out}/wpp_data_metadata.json", {
        "first_date": first,
        "last_date": last,
        "total_rows": total,
        "unique_visitors": users,
        "geo_first_date": geo_first,
        "telemetry_first_date": tel_first,
    })

    # ─── Traffic ──────────────────────────────────────────────────────────────
    write_json(f"{out}/wpp_traffic_types.json", q(f"""
        SELECT traffic_type AS type, count(*)::BIGINT AS count
        FROM {P} WHERE traffic_type IS NOT NULL
        GROUP BY traffic_type ORDER BY count DESC
    """))

    split = """
        SUM(CASE WHEN traffic_type='Likely Human' THEN 1 ELSE 0 END)::BIGINT AS human,
        SUM(CASE WHEN traffic_type='Bot' THEN 1 ELSE 0 END)::BIGINT AS bot,
        SUM(CASE WHEN traffic_type='AI-Assistant / Bot' THEN 1 ELSE 0 END)::BIGINT AS ai_bot,
        count(*)::BIGINT AS total
    """
    write_json(f"{out}/wpp_monthly_visits.json", q(f"""
        SELECT month_year, {split} FROM {P} GROUP BY month_year ORDER BY month_year
    """))
    write_json(f"{out}/wpp_weekly_visits.json", q(f"""
        SELECT strftime(date_trunc('week', date)::DATE, '%Y-%m-%d') AS week, {split}
        FROM {P} GROUP BY week ORDER BY week
    """))
    write_json(f"{out}/wpp_hourly_traffic.json", q(f"""
        SELECT try_cast(split_part(time, ':', 1) AS INTEGER) AS hour, count(*)::BIGINT AS count
        FROM {P} WHERE {HUMAN} AND probe IS NULL AND time IS NOT NULL
        GROUP BY hour HAVING hour IS NOT NULL ORDER BY hour
    """))
    write_json(f"{out}/wpp_traffic_by_dow.json", q(f"""
        SELECT dayofweek(date) AS dow_num, dayname(date) AS day_name, count(*)::BIGINT AS visits
        FROM {P} WHERE {HUMAN} AND probe IS NULL
        GROUP BY dow_num, day_name ORDER BY dow_num
    """))
    write_json(f"{out}/wpp_monthly_unique_users.json", q(f"""
        SELECT month_year, count(DISTINCT anon_id)::BIGINT AS unique_sessions
        FROM {P} WHERE {HUMAN} AND probe IS NULL AND anon_id IS NOT NULL
        GROUP BY month_year ORDER BY month_year
    """))
    write_json(f"{out}/wpp_host_breakdown.json", q(f"""
        SELECT x_host_header AS host, distribution,
               x_host_header LIKE '%.cloudfront.net' AS is_cloudfront_alias,
               count(*)::BIGINT AS count
        FROM {P} GROUP BY ALL ORDER BY count DESC
    """))
    write_json(f"{out}/wpp_cache_performance.json", q(f"""
        SELECT COALESCE(x_edge_result_type, 'Unknown') AS result_type, count(*)::BIGINT AS count
        FROM {P} GROUP BY result_type ORDER BY count DESC
    """))

    # ─── Geography (country only populated from geo_first_date) ───────────────
    write_json(f"{out}/wpp_geo_distribution.json", q(f"""
        SELECT c_country, count(*)::BIGINT AS visits
        FROM {P}
        WHERE {HUMAN} AND probe IS NULL AND c_country IS NOT NULL AND c_country NOT IN ('-', '')
        GROUP BY c_country ORDER BY visits DESC
    """))
    write_json(f"{out}/wpp_geo_bot_traffic.json", q(f"""
        SELECT c_country,
            SUM(CASE WHEN traffic_type IN ('Bot','AI-Assistant / Bot') THEN 1 ELSE 0 END)::BIGINT AS bot_visits,
            count(*)::BIGINT AS total_requests,
            round(100.0 * SUM(CASE WHEN traffic_type IN ('Bot','AI-Assistant / Bot') THEN 1 ELSE 0 END) / count(*), 1) AS bot_pct
        FROM {P}
        WHERE c_country IS NOT NULL AND c_country NOT IN ('-', '')
        GROUP BY c_country HAVING total_requests > 50
        ORDER BY bot_visits DESC LIMIT 30
    """))

    # ─── Content ──────────────────────────────────────────────────────────────
    write_json(f"{out}/wpp_section_breakdown.json", q(f"""
        SELECT section, count(*)::BIGINT AS count, count(DISTINCT anon_id)::BIGINT AS users
        FROM {P} WHERE {HUMAN} GROUP BY section ORDER BY count DESC
    """))
    write_json(f"{out}/wpp_section_monthly.json", q(f"""
        PIVOT (SELECT month_year, section FROM {P} WHERE {HUMAN} AND section <> 'Scanner / Probe')
        ON section USING count(*) GROUP BY month_year ORDER BY month_year
    """))
    write_json(f"{out}/wpp_top_pages.json", q(f"""
        SELECT CASE WHEN cs_uri_stem = '/' THEN '/' ELSE rtrim(cs_uri_stem, '/') END AS page,
               count(*)::BIGINT AS visits, count(DISTINCT anon_id)::BIGINT AS users
        FROM {P}
        WHERE {HUMAN} AND section = 'Portal Pages' AND sc_status IN (200, 304)
          AND cs_uri_stem NOT LIKE '%/main-content%'
          AND cs_uri_stem NOT LIKE '/.well-known/%'
          AND rtrim(cs_uri_stem, '/') NOT IN ('/assets', '/static')
        GROUP BY page ORDER BY visits DESC LIMIT 30
    """))
    write_json(f"{out}/wpp_portal_content_yaml.json", q(f"""
        SELECT regexp_extract(cs_uri_stem, '^/assets/content/([^/]+)-page/data\\.yaml$', 1) AS page,
               count(*)::BIGINT AS loads, count(DISTINCT anon_id)::BIGINT AS users
        FROM {P}
        WHERE {HUMAN} AND regexp_matches(cs_uri_stem, '^/assets/content/[^/]+-page/data\\.yaml$')
        GROUP BY page ORDER BY loads DESC
    """))
    write_json(f"{out}/wpp_kg_organ_systems.json", q(f"""
        SELECT regexp_extract(cs_uri_stem, '^/wpp/([a-z0-9-]+)', 1) AS organ_system,
               count(*)::BIGINT AS requests,
               count(DISTINCT anon_id)::BIGINT AS users,
               SUM(CASE WHEN cs_uri_stem LIKE '%/latest%' THEN 1 ELSE 0 END)::BIGINT AS latest,
               SUM(CASE WHEN cs_uri_stem LIKE '%/draft%' THEN 1 ELSE 0 END)::BIGINT AS draft
        FROM {P}
        WHERE {HUMAN} AND site = 'KG' AND regexp_matches(cs_uri_stem, '^/wpp/[a-z0-9-]+(/|$)')
          AND sc_status < 400
        GROUP BY organ_system HAVING organ_system <> '' ORDER BY requests DESC
    """))
    write_json(f"{out}/wpp_kg_resources.json", q(f"""
        SELECT cs_uri_stem AS path, count(*)::BIGINT AS count, count(DISTINCT anon_id)::BIGINT AS users
        FROM {P}
        WHERE {HUMAN} AND site = 'KG' AND probe IS NULL AND sc_status < 400 AND cs_uri_stem <> '/'
        GROUP BY path ORDER BY count DESC LIMIT 20
    """))
    write_json(f"{out}/wpp_kg_monthly.json", q(f"""
        SELECT month_year,
            SUM(CASE WHEN section = 'KG Datasets' THEN 1 ELSE 0 END)::BIGINT AS datasets,
            SUM(CASE WHEN section = 'KG Digital Objects' THEN 1 ELSE 0 END)::BIGINT AS digital_objects,
            SUM(CASE WHEN section = 'SPARQL' THEN 1 ELSE 0 END)::BIGINT AS sparql
        FROM {P} WHERE {HUMAN} AND site = 'KG' AND sc_status < 400
        GROUP BY month_year ORDER BY month_year
    """))
    write_json(f"{out}/wpp_data_products.json", q(f"""
        SELECT cs_uri_stem AS path, {DATA_PRODUCT_TYPE} AS type,
               count(*)::BIGINT AS downloads, count(DISTINCT anon_id)::BIGINT AS users
        FROM {P}
        WHERE {HUMAN} AND cs_uri_stem LIKE '/data-products/%' AND sc_status IN (200, 206, 304)
        GROUP BY ALL ORDER BY downloads DESC LIMIT 25
    """))
    write_json(f"{out}/wpp_data_products_monthly.json", q(f"""
        SELECT month_year, count(*)::BIGINT AS downloads
        FROM {P}
        WHERE {HUMAN} AND cs_uri_stem LIKE '/data-products/%' AND sc_status IN (200, 206, 304)
        GROUP BY month_year ORDER BY month_year
    """))

    # ─── Referrers ────────────────────────────────────────────────────────────
    write_json(f"{out}/wpp_referrers.json", q(f"""
        SELECT {REFERRER_CLASS} AS source, count(*)::BIGINT AS count
        FROM {P} WHERE {HUMAN} AND probe IS NULL GROUP BY source ORDER BY count DESC
    """))
    write_json(f"{out}/wpp_referrer_domains.json", q(f"""
        SELECT referrer AS domain, {REFERRER_CLASS} AS source, count(*)::BIGINT AS count
        FROM {P}
        WHERE {HUMAN} AND probe IS NULL AND {REFERRER_CLASS} NOT IN ('Direct', 'Self (WPP)')
        GROUP BY ALL ORDER BY count DESC LIMIT 25
    """))
    write_json(f"{out}/wpp_referrer_trend.json", q(f"""
        PIVOT (SELECT month_year, {REFERRER_CLASS} AS source FROM {P}
               WHERE {HUMAN} AND probe IS NULL AND {REFERRER_CLASS} <> 'Self (WPP)')
        ON source USING count(*) GROUP BY month_year ORDER BY month_year
    """))

    # ─── Errors + security ────────────────────────────────────────────────────
    write_json(f"{out}/wpp_http_status.json", q(f"""
        SELECT sc_status AS status, count(*)::BIGINT AS count FROM {P} GROUP BY sc_status ORDER BY count DESC
    """))
    write_json(f"{out}/wpp_monthly_errors.json", q(f"""
        SELECT month_year,
            SUM(CASE WHEN sc_status = 404 THEN 1 ELSE 0 END)::BIGINT AS s404,
            SUM(CASE WHEN sc_status >= 500 THEN 1 ELSE 0 END)::BIGINT AS s500,
            SUM(CASE WHEN sc_status = 403 THEN 1 ELSE 0 END)::BIGINT AS s403,
            SUM(CASE WHEN sc_status >= 400 THEN 1 ELSE 0 END)::BIGINT AS total_errors
        FROM {P} GROUP BY month_year ORDER BY month_year
    """))
    write_json(f"{out}/wpp_monthly_error_rate.json", q(f"""
        SELECT month_year, count(*)::BIGINT AS total,
            SUM(CASE WHEN sc_status >= 400 THEN 1 ELSE 0 END)::BIGINT AS errors,
            round(100.0 * SUM(CASE WHEN sc_status >= 400 THEN 1 ELSE 0 END) / count(*), 2) AS error_rate
        FROM {P} GROUP BY month_year ORDER BY month_year
    """))
    write_json(f"{out}/wpp_top_404s.json", q(f"""
        SELECT cs_uri_stem AS path, count(*)::BIGINT AS count
        FROM {P} WHERE sc_status = 404 AND probe IS NULL
          AND NOT regexp_matches(cs_uri_stem, '\\.(png|jpe?g|gif|css|js|ico|svg|woff2?|ttf)$')
        GROUP BY path ORDER BY count DESC LIMIT 20
    """))
    write_json(f"{out}/wpp_top_5xx.json", q(f"""
        SELECT x_host_header || cs_uri_stem AS path, count(*)::BIGINT AS count
        FROM {P} WHERE sc_status >= 500 AND probe IS NULL
        GROUP BY path ORDER BY count DESC LIMIT 20
    """))
    write_json(f"{out}/wpp_error_categories.json", q(f"""
        SELECT {ERROR_CATEGORY} AS category, count(*)::BIGINT AS count
        FROM {P} WHERE sc_status >= 400 GROUP BY category ORDER BY count DESC
    """))
    write_json(f"{out}/wpp_security_signals.json", q(f"""
        SELECT probe AS signal_type, count(*)::BIGINT AS count,
               count(DISTINCT x_host_header)::BIGINT AS hosts,
               SUM(CASE WHEN {HUMAN} THEN 1 ELSE 0 END)::BIGINT AS labelled_human
        FROM {P} WHERE probe IS NOT NULL GROUP BY probe ORDER BY count DESC
    """))
    write_json(f"{out}/wpp_bot_trend.json", q(f"""
        SELECT month_year,
            SUM(CASE WHEN traffic_type='Likely Human' THEN 1 ELSE 0 END)::BIGINT AS human,
            SUM(CASE WHEN traffic_type='Bot' THEN 1 ELSE 0 END)::BIGINT AS bot,
            SUM(CASE WHEN traffic_type='AI-Assistant / Bot' THEN 1 ELSE 0 END)::BIGINT AS ai_bot
        FROM {P} GROUP BY month_year ORDER BY month_year
    """))

    # ─── Telemetry (/tr) ──────────────────────────────────────────────────────
    TEL = f"{P} WHERE site = 'Events' AND {HUMAN} AND query['event'] IS NOT NULL"
    write_json(f"{out}/wpp_event_types.json", q(f"""
        SELECT regexp_replace(query['event'], '^.*:', '') AS event, count(*)::BIGINT AS count
        FROM {TEL} GROUP BY event ORDER BY count DESC
    """))
    write_json(f"{out}/wpp_top_ui_paths.json", q(f"""
        SELECT COALESCE(NULLIF(query['path'], ''), '(root)') AS path, count(*)::BIGINT AS count
        FROM {TEL} GROUP BY path ORDER BY count DESC LIMIT 20
    """))
    write_json(f"{out}/wpp_telemetry_monthly.json", q(f"""
        SELECT month_year, count(*)::BIGINT AS events,
               count(DISTINCT query['sessionId'])::BIGINT AS sessions,
               SUM(CASE WHEN cs_uri_stem = '/tr' THEN 1 ELSE 0 END)::BIGINT AS prod,
               SUM(CASE WHEN cs_uri_stem = '/tr-dev' THEN 1 ELSE 0 END)::BIGINT AS dev
        FROM {TEL} GROUP BY month_year ORDER BY month_year
    """))
    write_json(f"{out}/wpp_telemetry_sessions.json", q(f"""
        WITH s AS (SELECT query['sessionId'] AS sid, count(*) AS n FROM {TEL}
                   AND length(query['sessionId']) >= 4 GROUP BY sid)
        SELECT depth, sessions FROM (
            SELECT CASE WHEN n = 1 THEN '1 event' WHEN n <= 3 THEN '2-3 events'
                        WHEN n <= 10 THEN '4-10 events' ELSE '11+ events' END AS depth,
                   CASE WHEN n = 1 THEN 1 WHEN n <= 3 THEN 2 WHEN n <= 10 THEN 3 ELSE 4 END AS ord,
                   count(*)::BIGINT AS sessions
            FROM s GROUP BY ALL) ORDER BY ord
    """))

    # ─── Scalar stats for the Insights page ───────────────────────────────────
    r = one(f"""
        SELECT
            SUM(CASE WHEN {HUMAN} THEN 1 ELSE 0 END)::BIGINT,
            SUM(CASE WHEN {HUMAN} AND probe IS NOT NULL THEN 1 ELSE 0 END)::BIGINT,
            SUM(CASE WHEN cs_uri_stem = '/kg/digital-objects.jsonld' THEN 1 ELSE 0 END)::BIGINT,
            SUM(CASE WHEN cs_uri_stem = '/kg/digital-objects.jsonld' AND cs_user_agent ILIKE '%HeadlessChrome%' THEN 1 ELSE 0 END)::BIGINT,
            count(DISTINCT CASE WHEN probe = 'MCP/SSE endpoint probing' THEN x_host_header END)::BIGINT,
            count(DISTINCT x_host_header)::BIGINT,
            SUM(CASE WHEN x_host_header LIKE '%.cloudfront.net' THEN 1 ELSE 0 END)::BIGINT,
            MIN(CASE WHEN cs_uri_stem LIKE '/assets/content/%/data.yaml' THEN month_year END),
            SUM(CASE WHEN {HUMAN} AND site='Portal' AND cs_uri_stem LIKE '/wp-content/%' THEN 1 ELSE 0 END)::BIGINT,
            SUM(CASE WHEN sc_status = 0 THEN 1 ELSE 0 END)::BIGINT
        FROM {P}
    """)
    write_json(f"{out}/wpp_insight_stats.json", {
        "human_requests": r[0],
        "human_probe_requests": r[1],
        "digital_objects_requests": r[2],
        "digital_objects_headless": r[3],
        "mcp_probe_hosts": r[4],
        "total_hosts": r[5],
        "cloudfront_alias_requests": r[6],
        "new_portal_first_month": r[7],
        "legacy_wp_content_requests": r[8],
        "status_zero_requests": r[9],
    })

    n = len([f for f in os.listdir(out) if f.endswith(".json")])
    print(f"\nAll done — {n} files in {out}/")


def parse_args():
    p = argparse.ArgumentParser(description="Generate WPP dashboard JSON files from CloudFront parquet logs")
    p.add_argument("--parquet", default=PARQUET_DEFAULT, help="Path to source parquet")
    p.add_argument("--out", default=OUT_DEFAULT, help="Output directory")
    return p.parse_args()


if __name__ == "__main__":
    args = parse_args()
    print(f"WPP data pipeline: {args.parquet} → {args.out}/")
    run(args.parquet, args.out)
