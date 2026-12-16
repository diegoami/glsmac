#!/usr/bin/env python3
"""Maps the rule tables of the original Sid Meier's Alpha Centauri (Alien Crossfire) data files
onto GLSMAC's sources.

For every named entry of the tables in alphax.txt it reports whether GLSMAC's game scripts
(GLSMAC_data/default/**.gls.js) or C++ sources (src/**) mention it:
  - "code"    : mentioned on a line that is not entirely a comment
  - "comment" : mentioned only inside comments
  - "none"    : not mentioned at all

A "code" mention is not proof of an implementation (a name can appear in a description
string); it only narrows down what has to be checked by hand.

Usage:
  trace_rules.py --smac-dir /path/to/SMAC [--repo-dir .] [--json out.json] [--markdown out.md]
"""

import argparse
import json
import os
import re
import sys

DATA_FILE = "alphax.txt"
SCRIPTS_DIR = os.path.join("GLSMAC_data", "default")
SOURCE_DIR = "src"


# ---------------------------------------------------------------- original data


def read_data_file(path):
    with open(path, "rb") as f:
        text = f.read().decode("cp1252", errors="replace")
    sections = {}
    current = None
    for number, raw in enumerate(text.splitlines(), start=1):
        line = raw.rstrip("\r")
        if line.startswith("#"):
            current = line.split()[0].upper()
            sections.setdefault(current, [])
            continue
        if current is None:
            continue
        data = line.split(";", 1)[0]
        if not data.strip():
            continue
        sections[current].append((number, [field.strip() for field in data.split(",")]))
    return sections


def is_name(value):
    return bool(value) and not value.isdigit() and value.lower() != "deleted" and bool(re.search(r"[A-Za-z]", value))


def clean_name(value):
    return value.lstrip("*").strip()


def table_rows(sections, name):
    return sections.get(name.upper(), [])


def entries_technologies(sections):
    # "Long name, ShortName, tier, ..."
    for _, fields in table_rows(sections, "#TECHNOLOGY"):
        if len(fields) > 2 and is_name(fields[0]) and is_name(fields[1]):
            yield fields[0]


def entries_first(sections, name):
    for _, fields in table_rows(sections, name):
        if fields and is_name(fields[0]):
            yield clean_name(fields[0])


# alphax.txt places these four orbital entries between the base facility block (41 entries plus
# "Empty Facility" placeholders) and "Stockpile Energy"; they are neither a facility slot nor one
# of the 37 numbered secret projects, so they are reported as a group of their own.
ORBITAL_ENTRIES = (
    "Sky Hydroponics Lab",
    "Nessus Mining Station",
    "Orbital Power Transmitter",
    "Orbital Defense Pod",
)


def entries_facilities(sections, group):
    seen_stockpile = False
    for _, fields in table_rows(sections, "#FACILITIES"):
        if not fields or not is_name(fields[0]):
            continue
        name = clean_name(fields[0])
        if name.lower().startswith("empty"):
            continue
        if name.lower() == "stockpile energy":
            seen_stockpile = True
            continue
        if seen_stockpile:
            row_group = "project"
        elif name in ORBITAL_ENTRIES:
            row_group = "orbital"
        else:
            row_group = "facility"
        if row_group == group:
            yield name


def entries_terraforming(sections):
    # "Land action, tech, Sea action, tech, ..."
    names = []
    for _, fields in table_rows(sections, "#TERRAIN"):
        for index in (0, 2):
            if len(fields) > index and is_name(fields[index]) and fields[index] not in (".", "..."):
                name = clean_name(fields[index])
                if name not in names:
                    names.append(name)
                    yield name


def entries_morale(sections, index):
    for _, fields in table_rows(sections, "#MORALE"):
        if len(fields) > index and is_name(fields[index]):
            yield clean_name(fields[index])


def entries_worldsizes(sections):
    for _, fields in table_rows(sections, "#WORLDSIZE"):
        if fields and is_name(fields[0]):
            yield clean_name(fields[0].split("|")[0])


TABLES = [
    ("Technologies", lambda s: entries_technologies(s)),
    ("Chassis", lambda s: entries_first(s, "#CHASSIS")),
    ("Reactors", lambda s: entries_first(s, "#REACTORS")),
    ("Weapons", lambda s: entries_first(s, "#WEAPONS")),
    ("Armors", lambda s: entries_first(s, "#DEFENSES")),
    ("Unit abilities", lambda s: entries_first(s, "#ABILITIES")),
    ("Predefined units", lambda s: entries_first(s, "#UNITS")),
    ("Unit orders", lambda s: entries_first(s, "#ORDERS")),
    ("Base facilities", lambda s: entries_facilities(s, "facility")),
    ("Orbital entries", lambda s: entries_facilities(s, "orbital")),
    ("Secret projects", lambda s: entries_facilities(s, "project")),
    ("Terraforming actions", entries_terraforming),
    ("Unit morale (regular)", lambda s: entries_morale(s, 0)),
    ("Unit morale (native)", lambda s: entries_morale(s, 1)),
    ("Citizen types", lambda s: entries_first(s, "#CITIZENS")),
    ("Square kinds", lambda s: entries_first(s, "#RESOURCEINFO")),
    ("Map sizes", entries_worldsizes),
]


# ---------------------------------------------------------------- GLSMAC sources


def iter_source_files(repo_dir):
    for root, _, files in os.walk(os.path.join(repo_dir, SCRIPTS_DIR)):
        for name in sorted(files):
            if name.endswith(".gls.js"):
                yield os.path.join(root, name)
    for root, _, files in os.walk(os.path.join(repo_dir, SOURCE_DIR)):
        if os.path.basename(root) == "tmp":
            continue
        for name in sorted(files):
            if name.endswith((".cpp", ".h")):
                yield os.path.join(root, name)


def split_code_and_comment(text):
    """Returns (code_text, comment_text) with string literals kept in code."""
    code = []
    comment = []
    in_block = False
    quote = None
    i = 0
    n = len(text)
    while i < n:
        ch = text[i]
        nxt = text[i + 1] if i + 1 < n else ""
        if in_block:
            end = text.find("*/", i)
            if end == -1:
                comment.append(text[i:])
                break
            comment.append(text[i:end + 2])
            i = end + 2
            in_block = False
            continue
        if quote:
            end = text.find(quote, i)
            if end == -1:
                code.append(text[i:])
                break
            code.append(text[i:end + 1])
            i = end + 1
            quote = None
            continue
        if ch == "/" and nxt == "/":
            comment.append(text[i:])
            break
        if ch == "/" and nxt == "*":
            in_block = True
            continue
        if ch in "'\"":
            quote = ch
        code.append(ch)
        i += 1
    return "".join(code), "".join(comment)


def normalize(text):
    text = text.replace("\u2019", "'").replace("\u2018", "'")
    return re.sub(r"\s+", " ", text).strip().lower()


def load_sources(repo_dir):
    sources = []
    for path in iter_source_files(repo_dir):
        rel = os.path.relpath(path, repo_dir)
        in_block = False
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            for number, line in enumerate(f, start=1):
                if in_block:
                    code, comment = "", ""
                    end = line.find("*/")
                    if end == -1:
                        comment = line
                    else:
                        comment = line[:end + 2]
                        code, tail_comment = split_code_and_comment(line[end + 2:])
                        comment += tail_comment
                        in_block = False
                else:
                    code, comment = split_code_and_comment(line)
                    # a block comment left open on this line
                    stripped = line.split("//", 1)[0]
                    if stripped.count("/*") > stripped.count("*/"):
                        in_block = True
                sources.append((rel, number, normalize(code), normalize(comment)))
    return sources


def find_mentions(name, sources):
    pattern = re.compile(r"(?<![a-z0-9])" + re.escape(normalize(name)) + r"(?![a-z0-9])")
    mentions = []
    for rel, number, code, comment in sources:
        if pattern.search(code):
            mentions.append({"where": "%s:%d" % (rel, number), "kind": "code"})
        elif pattern.search(comment):
            mentions.append({"where": "%s:%d" % (rel, number), "kind": "comment"})
    return mentions


def classify(mentions):
    if any(m["kind"] == "code" for m in mentions):
        return "code"
    if mentions:
        return "comment"
    return "none"


# ---------------------------------------------------------------- reporting


def build_report(smac_dir, repo_dir):
    sections = read_data_file(os.path.join(smac_dir, DATA_FILE))
    sources = load_sources(repo_dir)
    tables = []
    for title, iterate in TABLES:
        entries = []
        for name in dict.fromkeys(iterate(sections)):
            mentions = find_mentions(name, sources)
            entries.append({"name": name, "status": classify(mentions), "mentions": mentions})
        counts = {status: sum(1 for e in entries if e["status"] == status) for status in ("code", "comment", "none")}
        tables.append({"table": title, "count": len(entries), "counts": counts, "entries": entries})
    return {"data_file": DATA_FILE, "tables": tables}


def render_markdown(report):
    out = []
    out.append("# Rule coverage: original data tables vs GLSMAC sources")
    out.append("")
    out.append("Generated by `tools/oracle/trace_rules.py` from `%s` of an Alien Crossfire installation." % report["data_file"])
    out.append("")
    out.append("Status meanings: **code** = mentioned on a non-comment line of a GLSMAC script or C++ source, "
               "**comment** = mentioned only in comments, **none** = not mentioned. "
               "A *code* mention is not proof of an implementation.")
    out.append("")
    out.append("| Table | Entries | code | comment | none |")
    out.append("|---|---|---|---|---|")
    total = {"entries": 0, "code": 0, "comment": 0, "none": 0}
    for table in report["tables"]:
        counts = table["counts"]
        out.append("| %s | %d | %d | %d | %d |" % (table["table"], table["count"], counts["code"], counts["comment"], counts["none"]))
        total["entries"] += table["count"]
        for status in ("code", "comment", "none"):
            total[status] += counts[status]
    out.append("| **Total** | **%d** | **%d** | **%d** | **%d** |" % (total["entries"], total["code"], total["comment"], total["none"]))
    out.append("")
    for table in report["tables"]:
        out.append("## %s" % table["table"])
        out.append("")
        mentioned = [e for e in table["entries"] if e["status"] != "none"]
        if mentioned:
            out.append("| Entry | Status | Mentions |")
            out.append("|---|---|---|")
            for entry in mentioned:
                where = ", ".join("`%s`%s" % (m["where"], "" if m["kind"] == "code" else " (comment)") for m in entry["mentions"][:6])
                out.append("| %s | %s | %s |" % (entry["name"], entry["status"], where))
            out.append("")
        else:
            out.append("No entry of this table is mentioned anywhere in GLSMAC.")
            out.append("")
        missing = [e["name"] for e in table["entries"] if e["status"] == "none"]
        if missing:
            out.append("Not mentioned (%d): %s." % (len(missing), ", ".join(missing)))
            out.append("")
    return "\n".join(out) + "\n"


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--smac-dir", required=True, help="directory containing %s" % DATA_FILE)
    parser.add_argument("--repo-dir", default=".", help="GLSMAC checkout to search (default: current directory)")
    parser.add_argument("--json", help="write the full result to this file")
    parser.add_argument("--markdown", help="write a Markdown report to this file")
    args = parser.parse_args()

    report = build_report(args.smac_dir, args.repo_dir)
    if args.json:
        with open(args.json, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=1, ensure_ascii=False)
    markdown = render_markdown(report)
    if args.markdown:
        with open(args.markdown, "w", encoding="utf-8") as f:
            f.write(markdown)
    if not args.json and not args.markdown:
        sys.stdout.write(markdown)
    return 0


if __name__ == "__main__":
    sys.exit(main())
