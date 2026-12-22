"""Chuyển nội dung Markdown trong learning-hub/ thành english-demo/data.js.

Chạy lại mỗi khi sửa/thêm tài liệu:
    python english-demo/build_data.py
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HUB = ROOT / "learning-hub"
OUT = Path(__file__).resolve().parent / "data.js"

DEMO_FILES = [
    ("01-schedule-consultation.md", 6),
    ("02-invoice-payment-audit.md", 7),
    ("03-boarding.md", 6),
    ("04-inventory-purchasing.md", 6),
    ("05-tasks-reminders-audit.md", 6),
]


def clean_heading(text):
    text = text.lstrip("#").strip()
    text = text.replace("🔹", "").strip()
    return text


def unquote(line):
    """'  > \"Hi.\"' -> 'Hi.'"""
    line = line.strip()
    if line.startswith(">"):
        line = line[1:].strip()
    if len(line) >= 2 and line[0] == '"' and line[-1] == '"':
        line = line[1:-1].strip()
    return line


def strip_quickread(line):
    line = unquote(line).strip("*").strip()
    line = re.sub(r"^🔊\s*\**Đọc nhanh:\**\s*", "", line)
    return line.strip().strip("*").strip()


def parse_step(title, group, lines):
    step = {"title": title, "group": group, "action": "", "en": [], "quickRead": "", "vi": []}
    mode = None
    for raw in lines:
        s = raw.strip()
        if not s or s == "---":
            continue
        if "🖱️" in s and "Thao tác" in s:
            mode = "action"
            step["action"] = re.sub(r"^\*\s*\*\*🖱️ Thao tác:\*\*\s*", "", s)
            continue
        if "🎙️" in s:
            mode = "en"
            continue
        if "🇻🇳" in s:
            mode = "vi"
            m = re.search(r"\*\((.*)\)\*\s*$", s)
            if m:
                step["vi"].append(m.group(1).strip())
                mode = None
            continue
        if "🔊" in s and "Đọc nhanh" in s:
            step["quickRead"] = strip_quickread(s)
            continue
        if mode == "action" and re.match(r"^\d+\.", s):
            step["action"] += " " + s
            continue
        if mode in ("en", "vi") and s.startswith(">"):
            text = unquote(s)
            if not text:
                continue
            if mode == "vi":
                step["vi"].append(text)
            else:
                step["en"].append(text)
    if not step["en"]:
        return None
    return step


def parse_demo(path, minutes, order):
    text = path.read_text(encoding="utf-8")
    lines = text.splitlines()
    title = clean_heading(lines[0])
    title = re.sub(r"^Chặng \d+\s*[—-]\s*", "", title)
    steps = []
    group = ""
    cur_title, cur_lines = None, []

    def flush():
        if cur_title is not None:
            st = parse_step(cur_title, group, cur_lines)
            if st:
                steps.append(st)

    for line in lines[1:]:
        if re.match(r"^#{2,3} ", line):
            flush()
            level = len(line) - len(line.lstrip("#"))
            heading = clean_heading(line)
            if level == 2:
                group = heading
            cur_title, cur_lines = heading, []
        elif cur_title is not None:
            cur_lines.append(line)
        else:
            cur_title, cur_lines = "Mở đầu", [line]
    flush()
    return {"id": f"c{order}", "order": order, "title": title, "minutes": minutes, "steps": steps}


def parse_opening():
    text = (HUB / "05-demo-scripts" / "README.md").read_text(encoding="utf-8")
    m = re.search(r"## Mở đầu buổi Demo\n(.*?)(\n## |\Z)", text, re.S)
    if not m:
        return None
    st = parse_step("Mở đầu buổi Demo", "Mở đầu", m.group(1).splitlines())
    return st


def parse_error_groups():
    text = (HUB / "02-pronunciation-log" / "README.md").read_text(encoding="utf-8")
    groups = []
    for line in text.splitlines():
        m = re.match(r"^\|\s*\*\*(\d)\*\*\s*\|(.*)\|(.*)\|(.*)\|\s*$", line)
        if not m:
            continue
        gid, issue, fix, words = m.groups()
        name = re.search(r"\*\*(.+?)\*\*", issue)
        groups.append({
            "id": int(gid),
            "title": name.group(1) if name else issue.strip(),
            "example": re.sub(r"\*\*.+?\*\*\s*", "", issue).strip().strip("()"),
            "fix": fix.strip(),
            "words": [w.strip() for w in words.split(",") if w.strip()],
        })
    return groups


def parse_session(path, groups):
    text = path.read_text(encoding="utf-8")
    date = path.name[:10]
    title = clean_heading(text.splitlines()[0])
    title = re.sub(r"^Buổi [\d/]+\s*[—-]\s*", "", title)

    words = []
    part_a = text.split("## Phần A", 1)[1].split("## Phần B", 1)[0]
    for line in part_a.splitlines():
        if not line.startswith("| **"):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) < 8:
            continue
        term = cells[0].strip("*").strip()
        err = int(re.sub(r"\D", "", cells[6]) or 1)
        gids = [g["id"] for g in groups if any(w.lower() in term.lower() for w in g["words"])]
        words.append({
            "term": term,
            "easy": cells[1],
            "ipa": cells[2],
            "stress": cells[3],
            "tip": cells[4],
            "example": cells[5].strip("*").strip(),
            "errorCount": err,
            "groups": gids,
            "session": date,
        })

    fixes, phrases = [], []
    part_b = text.split("## Phần B", 1)[1]
    blocks = re.split(r"\n### ", part_b)
    for block in blocks[1:]:
        head, _, body = block.partition("\n")
        code, _, name = head.partition(".")
        fix = {"code": code.strip(), "title": name.strip(), "said": "", "better": [], "alt": [], "why": [], "quickRead": ""}
        mode = None
        for raw in body.splitlines():
            s = raw.strip()
            if not s:
                continue
            if "❌" in s:
                fix["said"] = unquote(re.sub(r"^\*\s*❌\s*\*\*Đã nói:\*\*\s*", "", s).strip("*").strip())
                mode = None
            elif "✅" in s:
                mode = "better"
                rest = re.sub(r"^\*\s*✅\s*\*\*Nói lại[^*]*\*\*\s*", "", s).strip()
                if rest:
                    fix["better"].append(unquote(rest.strip("*").strip()))
            elif "💡" in s:
                mode = "why"
            elif "🔊" in s:
                fix["quickRead"] = strip_quickread(s.lstrip("* "))
                mode = None
            elif mode == "better" and s.startswith(">"):
                fix["better"].append(unquote(unquote(s).strip("*").strip()))
            elif mode == "better" and s.startswith("* Hoặc"):
                fix["alt"].append(re.sub(r"^\*\s*Hoặc:\s*", "", s))
            elif mode == "why" and s.startswith("*"):
                fix["why"].append(s.lstrip("* ").strip())
            elif s.startswith("* *") and not fix["said"]:
                m = re.match(r"^\*\s*\*\"(.*)\"\*\s*[—-]\s*(.*)$", s)
                if m:
                    phrases.append({"en": m.group(1), "vi": m.group(2)})
        if fix["said"]:
            fixes.append(fix)
    return {"date": date, "title": title, "words": words, "fixes": fixes, "phrases": phrases}


def main():
    demos = [parse_demo(HUB / "05-demo-scripts" / f, mins, i + 1) for i, (f, mins) in enumerate(DEMO_FILES)]
    opening = parse_opening()
    groups = parse_error_groups()
    sessions = [parse_session(p, groups) for p in sorted((HUB / "02-pronunciation-log").glob("20*.md"))]
    data = {"opening": opening, "demos": demos, "errorGroups": groups, "sessions": sessions}
    OUT.write_text("window.DATA = " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"Demo: {len(demos)} chặng, {sum(len(d['steps']) for d in demos)} bước")
    for d in demos:
        print(f"  {d['order']}. {d['title']}: {len(d['steps'])} bước")
    for s in sessions:
        print(f"Log {s['date']}: {len(s['words'])} từ, {len(s['fixes'])} câu sửa, {len(s['phrases'])} câu ngắn")
    print(f"Nhóm lỗi: {len(groups)}")


if __name__ == "__main__":
    main()
