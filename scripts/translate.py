import hashlib
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
CONTENT_DIR = ROOT_DIR / "content"
DATA_DIR = ROOT_DIR / "data"
CACHE_PATH = ROOT_DIR / ".translation-cache.json"

TRANSLATABLE_FM_KEYS = {"title", "excerpt", "description", "status", "role"}
FM_LINE_RE = re.compile(r"^([A-Za-z0-9_-]+):(\s*)(.*)$")
TESTIMONIAL_LINE_RE = re.compile(r"^(\s*(?:-\s+)?)(role|quote):(\s*)(.*)$")
FRONTMATTER_RE = re.compile(r"^---\n(.*?)\n---(?:\n(.*))?$", re.DOTALL)
FENCE_RE = re.compile(
    r"(^```[^\n]*\n.*?^```[ \t]*$|^~~~[^\n]*\n.*?^~~~[ \t]*$)",
    re.MULTILINE | re.DOTALL,
)
INLINE_CODE_RE = re.compile(r"`[^`\n]+`")
HTML_TAG_RE = re.compile(r"<[^>\n]+>")
LINK_URL_RE = re.compile(r"(?<=\]\()[^)\n]+(?=\))")
RAW_URL_RE = re.compile(r"https?://[^\s)\]>]+")
RULE_RE = re.compile(r"^\s*(?:-{3,}|\*{3,}|_{3,})\s*$")
TABLE_SEP_RE = re.compile(r"^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-+:?\s*\|?\s*$")
PREFIX_RE = re.compile(r"^(\s*(?:[-*+]\s+\[[ xX]\]|#{1,6}|>|[-*+]|\d+\.)\s+)(.*)$")


def load_cache() -> dict[str, str]:
    """Load cached translations from disk."""
    if not CACHE_PATH.exists():
        return {}
    try:
        data = json.loads(CACHE_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def save_cache(cache: dict[str, str]) -> None:
    """Persist translation cache deterministically to disk."""
    CACHE_PATH.write_text(
        json.dumps(cache, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
    )


def translate_with_gtx(text: str, retries: int = 3) -> str | None:
    """Translate text from Indonesian to English without an API key."""
    query = urllib.parse.urlencode(
        {"client": "gtx", "sl": "id", "tl": "en", "dt": "t", "q": text}
    )
    url = f"https://translate.googleapis.com/translate_a/single?{query}"
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})

    for attempt in range(retries):
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                data = json.loads(response.read().decode("utf-8"))
            if not data or not data[0]:
                return text
            return "".join(part[0] for part in data[0] if part and part[0])
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
            if attempt == retries - 1:
                print(f"warning: translation failed ({exc})", file=sys.stderr)
                return None
            time.sleep(0.5 * (attempt + 1))
    return None


class Translator:
    """Cached keyless Indonesian-to-English translator."""

    def __init__(self) -> None:
        self.cache = load_cache()
        self.requests_made = 0
        self.failures = 0

    def translate(self, text: str) -> str:
        """Translate a non-empty string using the local cache when available."""
        stripped = text.strip()
        if not stripped:
            return text

        key = hashlib.sha256(f"id:en:{stripped}".encode("utf-8")).hexdigest()
        if key in self.cache:
            return self.cache[key]

        translated = translate_with_gtx(stripped)
        if translated is None:
            self.failures += 1
            return text

        self.cache[key] = translated
        self.requests_made += 1
        time.sleep(0.15)
        return translated


def unquote_yaml(value: str) -> str:
    """Strip surrounding single or double YAML quotes from a scalar value."""
    raw = value.strip()
    if len(raw) >= 2 and raw[0] == '"' and raw[-1] == '"':
        try:
            decoded = json.loads(raw)
            return decoded if isinstance(decoded, str) else raw[1:-1]
        except json.JSONDecodeError:
            return raw[1:-1]
    if len(raw) >= 2 and raw[0] == "'" and raw[-1] == "'":
        return raw[1:-1].replace("''", "'")
    return raw


def protect_inline(text: str) -> tuple[str, list[str]]:
    """Replace inline code, HTML tags, and URLs with numeric placeholders."""
    tokens: list[str] = []

    def stash(match: re.Match[str]) -> str:
        index = len(tokens)
        tokens.append(match.group(0))
        return f"[[{index}]]"

    protected = INLINE_CODE_RE.sub(stash, text)
    protected = HTML_TAG_RE.sub(stash, protected)
    protected = LINK_URL_RE.sub(stash, protected)
    protected = RAW_URL_RE.sub(stash, protected)
    return protected, tokens


def restore_inline(text: str, tokens: list[str]) -> str:
    """Restore stashed inline tokens and repair spacing around Markdown links."""
    restored = text
    for index, original in enumerate(tokens):
        pattern = re.compile(rf"\[\[\s*{index}\s*\]\]")
        restored = pattern.sub(lambda _match, val=original: val, restored)
        restored = re.sub(r"!\s+\[", "![", restored)
    restored = re.sub(r"\]\s+\((?=/|https?://|mailto:|#|\.\.?/)", "](", restored)
    return restored


def translate_segment(text: str, translator: Translator) -> str:
    """Translate a Markdown text segment while preserving inline syntax."""
    if not text.strip():
        return text
    protected, tokens = protect_inline(text)
    if re.fullmatch(r"[\s\[\]\d]+", protected):
        return text
    translated = translator.translate(protected)
    return restore_inline(translated, tokens)


def translate_markdown_line(line: str, translator: Translator) -> str:
    """Translate a single non-code Markdown line."""
    stripped = line.strip()
    if not stripped or RULE_RE.match(line) or TABLE_SEP_RE.match(line):
        return line

    if stripped.startswith("|") and stripped.endswith("|"):
        parts = line.split("|")
        out = [parts[0]]
        for cell in parts[1:-1]:
            if not cell.strip():
                out.append(cell)
            else:
                lead = cell[: len(cell) - len(cell.lstrip())]
                trail = cell[len(cell.rstrip()) :]
                out.append(f"{lead}{translate_segment(cell.strip(), translator)}{trail}")
        out.append(parts[-1])
        return "|".join(out)

    prefix_match = PREFIX_RE.match(line)
    if prefix_match:
        prefix, content = prefix_match.group(1), prefix_match.group(2)
        if not content.strip():
            return line
        return f"{prefix}{translate_segment(content, translator)}"

    lead = line[: len(line) - len(line.lstrip())]
    trail = line[len(line.rstrip()) :]
    return f"{lead}{translate_segment(stripped, translator)}{trail}"


def translate_markdown_body(body: str, translator: Translator) -> str:
    """Translate Markdown body content while keeping fenced code blocks verbatim."""
    chunks = FENCE_RE.split(body)
    result: list[str] = []
    for index, chunk in enumerate(chunks):
        if index % 2 == 1:
            result.append(chunk)
        else:
            lines = chunk.split("\n")
            result.append("\n".join(translate_markdown_line(line, translator) for line in lines))
    return "".join(result)


def translate_frontmatter(raw_fm: str, translator: Translator) -> str:
    """Translate selected YAML frontmatter fields and prefix internal URLs with /en."""
    out_lines: list[str] = []
    for line in raw_fm.split("\n"):
        match = FM_LINE_RE.match(line)
        if not match:
            out_lines.append(line)
            continue

        key, spacing, raw_val = match.group(1), match.group(2), match.group(3)
        value = unquote_yaml(raw_val)

        if key == "url" and value.startswith("/") and not value.startswith("/en/"):
            prefixed = "/en/" if value == "/" else f"/en{value}"
            out_lines.append(f"{key}:{spacing}{json.dumps(prefixed, ensure_ascii=False)}")
        elif key in TRANSLATABLE_FM_KEYS and value and value not in {"|", ">", "|-", ">-"}:
            translated = translator.translate(value)
            out_lines.append(f"{key}:{spacing}{json.dumps(translated, ensure_ascii=False)}")
        else:
            out_lines.append(line)
    return "\n".join(out_lines)


def process_markdown_files(translator: Translator) -> int:
    """Generate .en.md translations for every Indonesian Markdown file in content/."""
    count = 0
    for path in sorted(CONTENT_DIR.rglob("*.md")):
        if path.name.endswith(".en.md") or path.name.endswith(".id.md"):
            continue
        raw = path.read_text(encoding="utf-8").replace("\r\n", "\n")
        match = FRONTMATTER_RE.match(raw)
        if match:
            fm_en = translate_frontmatter(match.group(1), translator)
            body_en = translate_markdown_body(match.group(2) or "", translator)
            rendered = f"---\n{fm_en}\n---\n{body_en}"
        else:
            rendered = translate_markdown_body(raw, translator)

        target = path.with_name(f"{path.stem}.en.md")
        if not target.exists() or target.read_text(encoding="utf-8") != rendered:
            target.write_text(rendered, encoding="utf-8")
            count += 1
    return count


def process_testimonials(translator: Translator) -> bool:
    """Generate data/en/testimonials.yaml from data/testimonials.yaml."""
    source = DATA_DIR / "testimonials.yaml"
    target = DATA_DIR / "en" / "testimonials.yaml"
    if not source.exists():
        if target.exists():
            target.unlink()
        return False

    raw = source.read_text(encoding="utf-8").replace("\r\n", "\n")
    out_lines: list[str] = []
    for line in raw.split("\n"):
        match = TESTIMONIAL_LINE_RE.match(line)
        if not match:
            out_lines.append(line)
            continue
        prefix, key, spacing, raw_val = (
            match.group(1),
            match.group(2),
            match.group(3),
            match.group(4),
        )
        value = unquote_yaml(raw_val)
        if not value:
            out_lines.append(line)
        else:
            translated = translator.translate(value)
            out_lines.append(f"{prefix}{key}:{spacing}{json.dumps(translated, ensure_ascii=False)}")

    rendered = "\n".join(out_lines)
    target.parent.mkdir(parents=True, exist_ok=True)
    if not target.exists() or target.read_text(encoding="utf-8") != rendered:
        target.write_text(rendered, encoding="utf-8")
        return True
    return False


def cleanup_orphans() -> int:
    """Remove generated .en.md files whose Indonesian source file no longer exists."""
    removed = 0
    for path in list(CONTENT_DIR.rglob("*.en.md")):
        source_name = path.name[: -len(".en.md")] + ".md"
        if not (path.parent / source_name).exists():
            path.unlink()
            removed += 1
    return removed


def main() -> None:
    """Run automated keyless Indonesian-to-English content translation."""
    translator = Translator()
    removed = cleanup_orphans()
    updated_md = process_markdown_files(translator)
    updated_testi = process_testimonials(translator)
    save_cache(translator.cache)
    print(
        f"translated_md={updated_md} "
        f"testimonials_updated={updated_testi} "
        f"removed_orphans={removed} "
        f"api_calls={translator.requests_made} "
        f"failures={translator.failures}"
    )


if __name__ == "__main__":
    main()