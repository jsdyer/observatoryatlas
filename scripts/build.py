#!/usr/bin/env python3
"""Build a browser tool using Python's standard library; no network required."""
from html import escape
from datetime import date
import json
from pathlib import Path
import re
import shutil
import tempfile
from urllib.parse import urlsplit

from navigation import finish_navigation
from search_metadata import add_search_metadata

ROOT = Path(__file__).resolve().parents[1]
SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")


def metadata(root=ROOT):
    tool = json.loads((root / "tool.json").read_text(encoding="utf-8"))
    required = {"id", "title", "description", "category", "tags", "icon", "url", "source", "hosting", "access", "data_info"}
    if not isinstance(tool, dict) or set(tool) != required:
        raise ValueError("tool.json has missing or unknown fields")
    for key in required - {"tags", "data_info"}:
        if not isinstance(tool[key], str) or not tool[key].strip():
            raise ValueError(f"tool.json: {key} must be a nonempty string")
    if not SLUG.fullmatch(tool["id"]) or tool["url"] != f'/{tool["id"]}/' or tool["hosting"] != "project":
        raise ValueError("Use a lowercase tool ID, matching /id/ URL and project hosting")
    if not isinstance(tool["tags"], list) or not all(isinstance(t, str) and t.strip() for t in tool["tags"]):
        raise ValueError("tags must be an array of nonempty strings")
    if tool["access"] != "browser":
        raise ValueError("This starter produces an immediately usable browser tool; use access: browser")
    info = tool["data_info"]
    if (not isinstance(info, dict) or info.get("mode") not in ("snapshot", "live", "local", "reference", "mixed")
            or not isinstance(info.get("detail"), str) or not info["detail"].strip()):
        raise ValueError("Describe the tool's inputs for its homepage card in data_info")
    guide = (root / "README.md").read_text(encoding="utf-8")
    begin, end = "<!-- coolcode:guide -->", "<!-- /coolcode:guide -->"
    if guide.count(begin) != 1 or guide.count(end) != 1 or not guide.partition(begin)[2].partition(end)[0].strip() or guide.index(begin) > guide.index(end):
        raise ValueError("Include a practical README note between the coolcode:guide markers")
    source = urlsplit(tool["source"])
    if source.scheme != "https" or not source.hostname or source.username is not None or any(c.isspace() for c in tool["source"]) or "\\" in tool["source"]:
        raise ValueError("source must be an HTTPS URL without credentials or whitespace")
    return tool


def read_common_pages(root):
    directory = root / "common-pages"
    path = directory / "manifest.json"
    if not path.exists():
        return []
    if directory.is_symlink() or path.is_symlink():
        raise ValueError("Common-use definitions must not be symlinks")
    entries = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(entries, list):
        raise ValueError("Expected a list of common-use pages")
    seen = set()
    for entry in entries:
        if not isinstance(entry, dict) or set(entry) != {"slug", "title", "description"}:
            raise ValueError("Each common-use page needs a slug, title and description")
        if not all(isinstance(v, str) and v.strip() for v in entry.values()):
            raise ValueError("Empty or invalid common-use page field")
        slug = entry["slug"]
        if not SLUG.fullmatch(slug) or slug in seen:
            raise ValueError("Common-use slugs must be safe, unique directory names")
        seen.add(slug)
    return entries


def is_coolcode(tool):
    slug = tool["id"]
    return (slug != "coolcode-tool-template"
            and tool["source"].rstrip("/") == f"https://github.com/jsdyer/{slug}")


def render_page(page, tool, asset_prefix):
    page = page.replace("{{ASSET_PREFIX}}", asset_prefix)
    for token, key in {"TITLE": "title", "DESCRIPTION": "description", "TOOL_ID": "id", "SOURCE_URL": "source"}.items():
        placeholder = "{{" + token + "}}"
        if placeholder not in page:
            raise ValueError(f"Missing template placeholder: {placeholder}")
        page = page.replace(placeholder, escape(tool[key], quote=True))
    slug = tool["id"]
    on_coolcode = is_coolcode(tool)
    site_markup = {
        "{{COMMITMENTS}}": ('<p data-coolcode-commitments><small>No CoolCode account · No ads · '
                            '<a href="/about/#our-commitments">How CoolCode works</a></small></p>'),
        "{{VISIT_COUNTER}}": '<script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script>',
        "{{ISSUE_LINK}}": f'<a href="https://coolcode.ca/report/?tool={slug}" referrerpolicy="no-referrer">Report an issue</a>',
    }
    for placeholder, markup in site_markup.items():
        if placeholder not in page:
            raise ValueError(f"Missing template placeholder: {placeholder}")
        page = page.replace(placeholder, markup if on_coolcode else "")
    if re.search(r"\{\{[A-Z_]+\}\}", page):
        raise ValueError("Unresolved template placeholder in web/index.html")
    return add_search_metadata(page, tool, category='TravelApplication')


def render_directory(page, web):
    """Render the operator links even without JavaScript, plus the validated UI data."""
    data = json.loads((web / "sites.json").read_text(encoding="utf-8"))
    date.fromisoformat(data["reviewed"])
    ids = set()
    provinces = set()
    items = []
    for site in data["sites"]:
        slug = site["id"]
        if not SLUG.fullmatch(slug) or slug in ids:
            raise ValueError("Include unique place slugs")
        ids.add(slug)
        provinces.add(site["province"])
        for key in ["name", "city", "province", "operator", "about", "plan", "cost", "booking"]:
            if not site[key].strip():
                raise ValueError("Empty field in " + slug)
        if not site["types"] or not -90 <= site["lat"] <= 90 or not -180 <= site["lon"] <= 180:
            raise ValueError("Invalid location or program in " + slug)
        for url in [site["source"], site.get("extra", site["source"])]:
            parts = urlsplit(url)
            if parts.scheme != "https" or not parts.hostname or parts.username is not None or "\\" in url or any(c.isspace() for c in url):
                raise ValueError("Expected a secure operator URL for " + slug)
        prefix = "Restricted · " if site["booking"] == "none" else ""
        items.append(f'<li>{prefix}<a href="{escape(site["source"])}">{escape(site["name"])}</a> · '
                     f'{escape(site["city"])}, {escape(site["province"])} · {escape(site["operator"])}</li>')
    if data["featured"] not in ids:
        raise ValueError("Choose a featured place listed in the guide")
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c").replace(">", r"\u003e")
    directory = "<ul>" + "".join(items) + f'</ul><script type="application/json" id="data">{js}</script>'
    scope = f'{len(ids)} listings across {len(provinces)} provinces. Guide reviewed {data["reviewed"]}.'
    return page.replace("[[SCOPE]]", scope).replace("[[DIRECTORY]]", directory)


def build(root=ROOT):
    tool = metadata(root)
    output = root / "dist"
    if output.is_symlink():
        raise ValueError("dist must not be a symlink")
    web = root / "web"
    if web.is_symlink() or any(p.is_symlink() for p in web.rglob("*")):
        raise ValueError("web/ must not contain symlinks")
    with tempfile.TemporaryDirectory(prefix="coolcode-tool-") as temporary:
        stage = Path(temporary) / "site"
        shutil.copytree(web, stage)
        index = stage / "index.html"
        page = index.read_text(encoding="utf-8")
        common = read_common_pages(root)
        links = ' · '.join(f'<a href="./{entry["slug"]}/">{escape(entry["title"])}</a>' for entry in common)
        marker = "<!-- common-use-links -->"
        if common and marker not in page:
            raise ValueError("Add the common-use-links marker to the main page")
        page = page.replace(marker, f'<nav aria-label="Common uses">{links}</nav>' if common else "")
        index.write_text(render_page(render_directory(page, web), tool, "./"), encoding="utf-8")
        for entry in common:
            directory = stage / entry["slug"]
            if directory.exists():
                raise ValueError(f"Common-use route collides with web content: {entry['slug']}")
            directory.mkdir()
            definition = root / "common-pages" / (entry["slug"] + ".html")
            if definition.is_symlink():
                raise ValueError("Common-use HTML must not be a symlink")
            preset = dict(tool, title=entry["title"], description=entry["description"],
                          url=f'{tool["url"]}{entry["slug"]}/')
            body = render_page(definition.read_text(encoding="utf-8"), preset, "../")
            (directory / "index.html").write_text(body, encoding="utf-8")
        if is_coolcode(tool):
            finish_navigation(stage)
        (stage / ".nojekyll").touch()
        if output.exists():
            shutil.rmtree(output)
        shutil.copytree(stage, output)
    print(f'Built dist/ for {tool["id"]}')


if __name__ == "__main__":
    try:
        build()
    except (OSError, ValueError) as exc:
        raise SystemExit(f"Build failed: {exc}")
