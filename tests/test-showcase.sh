#!/usr/bin/env bash
# Catalog and destination contracts run with the existing shell-test CI job.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 - <<'PY'
from pathlib import Path
import json
import re
from urllib.parse import urlsplit

overview_only = {'api-protection', 'bot-advanced', 'bot-standard', 'cdn', 'nginx', 'was'}
placeholder_docs = overview_only | {'demo-resource-template'}


def documentation_slugs(urls):
    paths = (urlsplit(url) for url in urls)
    return {url.path.split('/')[1] for url in paths if url.hostname == 'f5-sales-demo.github.io'}


def linked_docs(page):
    return documentation_slugs(re.findall(r'https://[^\s"<>\)]+', page))

root = Path('docs/en/index.mdx').read_text()
assert "link: /en/demos/" in root, 'hero must open the demo catalog'
assert 'link: https://f5-sales-demo.github.io/demo-resources/en/' in root, 'environment must open a destination'
assert not re.search(r"link: ['\"]?#", root), 'hero section jumps are not destinations'
assert not root.count('> Pre-built'), 'remove repeated hero orientation'
headings = re.findall(r'^## (.+)$', root, re.M)
assert headings == ['Demos', 'Demo environment', 'Operations', 'Developer tools', 'Ecosystem directory'], headings
catalog = Path('docs/en/demos/index.mdx').read_text()
ecosystem = Path('docs/en/ecosystem/index.mdx').read_text()
projects = json.loads(Path('audit/public-projects.json').read_text())
assert len(projects) == len({p['repo'] for p in projects}), 'duplicate project'
assert not overview_only.intersection(p['repo'] for p in projects), 'overview-only project in directory inventory'
for p in projects:
    assert p['url'] in ecosystem, f"directory missing {p['repo']}"
    if p['group'] in ('Security', 'Networking and performance'):
        assert p['url'] in catalog, f"demo catalog missing {p['repo']}"
for name, page in [('demo catalog', catalog), ('ecosystem directory', ecosystem)]:
    slugs = linked_docs(page)
    assert not placeholder_docs & slugs, f'{name} links to {placeholder_docs & slugs}'
    assert 'webapp-api-protection' in slugs, f'{name} lost Web App & API Protection'
assert 'observability' in linked_docs(ecosystem)
assert 'https://github.com/f5-sales-demo/demo-resource-template)' in ecosystem

locales = json.loads(Path('ecosystem/locales.json').read_text())['locales']
assert {p.parent.name for p in Path('docs').glob('*/index.mdx')} == set(locales)
for locale in locales:
    homepage = Path(f'docs/{locale}/index.mdx').read_text()
    slugs = linked_docs(homepage)
    assert not placeholder_docs & slugs, f'{locale} homepage links to {placeholder_docs & slugs}'
    assert 'webapp-api-protection' in slugs, f'{locale} homepage lost Web App & API Protection'

feed = json.loads(Path('docs/llms-federated-sites.json').read_text())
feed_slugs = documentation_slugs(site['url'] for site in feed)
assert not placeholder_docs & feed_slugs, f'federated LLM feed lists {placeholder_docs & feed_slugs}'
assert {'webapp-api-protection', 'observability', 'cdn-simulator'} <= feed_slugs
assert 'https://f5-sales-demo.github.io/canada/en/' in catalog
assert 'https://f5-sales-demo.github.io/docs-builder/' not in root, 'platform internals belong in directory'
assert 'href="/en/ecosystem/"' in root
assert 'without interactive turns' not in root
assert not re.search(r'50\+|67\+|hosting 9|global scrubbing|service meshes|continuous mitigation', root, re.I)
print(f'PASS: showcase routes, taxonomy and {len(projects)} public project entries')
PY
