"""Check this project's Markdown rules, local links, skill index and coverage IDs."""

import argparse
import re
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import unquote, urlsplit

import yaml


def markdown_text(path):
    source = path.read_text(encoding="utf-8-sig")
    if "\0" in source or not source.endswith("\n"):
        raise ValueError("unexpected NUL or missing final newline")
    lines = []
    fence = None
    for number, line in enumerate(source.splitlines(), 1):
        marker = re.match(r"^ {0,3}(`{3,}|~{3,})(.*)$", line)
        if marker:
            run, tail = marker.groups()
            if fence is None:
                fence = run
            elif run.startswith(fence) and not tail.strip():
                fence = None
            continue
        if fence is None:
            lines.append((number, line))
    if fence:
        raise ValueError("unclosed code fence")
    if not any(line.startswith("# ") for _, line in lines):
        raise ValueError("missing document title")
    return source, lines


def check(root):
    skill_dir = root / ".agents" / "skills"
    docs = root / "docs" / "ai"
    skills = sorted(skill_dir.glob("*/SKILL.md"))
    files = [root / "AGENTS.md", root / "PLAN.md", *sorted(skill_dir.rglob("*.md")),
             *sorted(docs.rglob("*.md"))]
    index = (skill_dir / "README.md").read_text(encoding="utf-8-sig")
    errors = []
    links = 0
    for path in files:
        try:
            source, lines = markdown_text(path)
            for number, line in lines:
                prose = re.sub(r"(`+).*?\1", "", line)
                for target in re.findall(r"\]\((<[^>]+>|[^()\s]+)\)", prose):
                    uri = urlsplit(target.strip("<>"))
                    if uri.scheme or uri.netloc or not uri.path:
                        continue
                    dest = (path.parent / unquote(uri.path)).resolve()
                    if not dest.is_relative_to(root) or not dest.is_file():
                        errors.append(f"{path.relative_to(root)}:{number}: invalid link {target}")
                    links += 1
            if path in skills:
                header = re.match(r"\A---\n(.*?)\n---\n", source, re.S)
                if not header:
                    raise ValueError("missing YAML frontmatter")
                meta = yaml.safe_load(header[1])
                if not isinstance(meta, dict) or not isinstance(meta.get("description"), str):
                    raise ValueError("invalid skill metadata")
                name = meta["name"]
                if (name != path.parent.name or len(name) > 64
                        or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", name)
                        or not 1 <= len(meta["description"].strip()) <= 1024):
                    raise ValueError("invalid skill name or description")
                if f"]({name}/SKILL.md)" not in index:
                    raise ValueError("missing skill index entry")
        except (OSError, KeyError, ValueError, yaml.YAMLError) as error:
            errors.append(f"{path.relative_to(root)}: {error}")
    record = (docs / "initialization-coverage.md").read_text(encoding="utf-8")
    rows = re.findall(r"^\| ((?:C\d\d|W01|P01)\.\d+) \|.*?\| (已覆盖|不适用|待处理|阻塞) \|", record, re.M)
    ids = [key for key, _ in rows]
    groups = {key.split(".")[0] for key in ids}
    required = {f"C{i:02}" for i in range(24)} | {"P01", "W01"}
    if not required.issubset(groups) or len(ids) != len(set(ids)) or not skills:
        errors.append("missing or duplicate coverage identifiers, or empty skills catalog")
    for group in groups:
        numbers = sorted(int(key.split(".")[1]) for key in ids if key.split(".")[0] == group)
        if numbers != list(range(1, numbers[-1] + 1)):
            errors.append(f"non-consecutive coverage identifiers in {group}")
    if errors:
        raise ValueError("\n".join(errors))
    print(f"{len(files)} Markdown files, {len(skills)} skills, {links} local links, "
          f"{len(ids)} coverage entries: {dict(Counter(state for _, state in rows))}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[2],
                        help="project root (default: repository containing this script)")
    try:
        check(parser.parse_args().root.resolve())
    except (OSError, ValueError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
