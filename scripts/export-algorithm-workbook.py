#!/usr/bin/env python3
"""Export the shared algorithm guides as a dependency-free, text-only XLSX.

All cell values are inline strings, including mathematics and long integers.
No workbook formulas, macros, private research files or downloaded papers are
embedded. The ZIP timestamps and XML ordering are deterministic. Python >=3.8.
"""
import argparse
from datetime import date
import io
import json
import math
from pathlib import Path, PurePosixPath
import re
import sys
import unicodedata
from urllib.parse import quote, urlsplit
import xml.etree.ElementTree as ET
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


ROOT = Path(__file__).resolve().parents[1]
REPOSITORY = "https://github.com/OmniCAS/integer-factorization-lab"
MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG = "http://schemas.openxmlformats.org/package/2006/relationships"
CT = "http://schemas.openxmlformats.org/package/2006/content-types"
XML = "http://www.w3.org/XML/1998/namespace"
ET.register_namespace("", MAIN)
ET.register_namespace("r", REL)
PRIVATE = re.compile(r"(?:/Users/|/home/|/private/|file://|[A-Za-z]:\\Users\\)")
ESCAPE = re.compile(r"_x[0-9a-fA-F]{4}_")
INVALID_NAME = re.compile(r"[\[\]:*?/\\]")
REQUIRED = ("id", "title", "chapter", "kind", "intuition", "math", "steps", "example",
            "correctness", "complexityNote", "pitfalls", "relatedIds", "sourceUrls", "reviewedAt")
KINDS = {"decision": "素性判定", "factoring": "整数分解", "structured": "条件分解／密钥恢复",
         "message": "消息恢复", "theory": "理论与研究", "quantum": "量子算法"}


def node(parent, tag, attrs=None, text=None, namespace=MAIN):
    result = ET.SubElement(parent, "{%s}%s" % (namespace, tag), attrs or {})
    if text is not None:
        result.text = text
    return result


def document(tag, attrs=None, namespace=MAIN):
    return ET.Element("{%s}%s" % (namespace, tag), attrs or {})


def xml_bytes(root):
    return ET.tostring(root, encoding="utf-8", xml_declaration=True)


def text_value(value):
    if isinstance(value, str):
        text = value
    elif value is None:
        text = "未登记"
    else:
        text = json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    if PRIVATE.search(text):
        raise ValueError("private filesystem paths must not enter the workbook")
    for char in text:
        code = ord(char)
        if not (code in (9, 10, 13) or 32 <= code <= 0xD7FF or 0xE000 <= code <= 0xFFFD
                or 0x10000 <= code <= 0x10FFFF):
            raise ValueError("text contains a character forbidden by XML 1.0")
    return text


def inline_text(text):
    # SpreadsheetML's _xHHHH_ escapes must not change literal source strings.
    return ESCAPE.sub(lambda match: "_x005F_" + match.group()[1:], text).replace("\r", "_x000D_")


def units(text):
    return sum(2 if unicodedata.east_asian_width(char) in ("W", "F") else 1 for char in text)


def utf16_length(text):
    return len(text.encode("utf-16-le")) // 2


def truncate_name(text, maximum):
    result = ""
    for char in text:
        if utf16_length(result + char) > maximum:
            break
        result += char
    return result


def sheet_names(guides):
    used, names = {"总目录".casefold()}, []
    for index, guide in enumerate(guides, 1):
        title = INVALID_NAME.sub("·", guide["title"]).strip(" '") or guide["id"]
        base = "%02d %s" % (index, title)
        name, attempt = truncate_name(base, 31).rstrip(" '"), 1
        while name.casefold() in used:
            attempt += 1
            suffix = " (%d)" % attempt
            name = truncate_name(base, 31 - utf16_length(suffix)) + suffix
        used.add(name.casefold())
        names.append(name)
    return names


def text_chunks(text, width=114, max_lines=17):
    """Keep every source character while bounding wrapped row height/Excel size."""
    text = text_value(text)
    if not text:
        return [""]
    result, current, column, lines, length = [], [], 0, 1, 0
    for char in text:
        cost = 2 if unicodedata.east_asian_width(char) in ("W", "F") else 1
        next_line = char == "\n" or column + cost > width
        if current and ((next_line and lines >= max_lines) or length + utf16_length(char) > 32000):
            result.append("".join(current))
            current, column, lines, length = [], 0, 1, 0
            next_line = char == "\n"
        current.append(char)
        length += utf16_length(char)
        if char == "\n":
            lines, column = lines + 1, 0
        elif column + cost > width:
            lines, column = lines + 1, cost
        else:
            column += cost
    if current:
        result.append("".join(current))
    return result


def row_height(text, width=114, minimum=30):
    lines = sum(max(1, math.ceil(units(line) / width)) for line in text.split("\n"))
    return min(409, max(minimum, lines * 18 + 12))


def public_url(value):
    if not isinstance(value, str):
        raise ValueError("hyperlink URLs must be strings")
    text_value(value)
    parsed = urlsplit(value)
    if parsed.scheme not in ("https", "http") or not parsed.netloc or parsed.username or parsed.password:
        raise ValueError("only public HTTP(S) hyperlinks are supported")
    if any(char.isspace() for char in value):
        raise ValueError("hyperlink URL contains whitespace")
    return value


def repository_link(path, anchor=None):
    value = PurePosixPath(path)
    if value.is_absolute() or ".." in value.parts or "\\" in path or ":" in path:
        raise ValueError("implementation paths must be relative repository paths")
    text_value(path)
    target = REPOSITORY + "/blob/main/" + quote(str(value), safe="/")
    return target + ("#" + quote(anchor, safe="-_") if anchor else "")


def normalize_guides(value, expected, source):
    guides = value.get("guides") if isinstance(value, dict) else value
    if not isinstance(guides, list) or len(guides) != expected:
        raise ValueError("%s must contain exactly %d guides" % (source, expected))
    for guide in guides:
        if not isinstance(guide, dict) or any(key not in guide for key in REQUIRED):
            raise ValueError("%s has an incomplete guide" % source)
        for key in ("id", "title", "chapter", "kind", "intuition", "correctness", "complexityNote", "reviewedAt"):
            if not isinstance(guide[key], str) or not guide[key].strip():
                raise ValueError("%s: nonempty string required: %s" % (source, key))
        if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", guide["id"]):
            raise ValueError("guide IDs must be stable lowercase slugs")
        date.fromisoformat(guide["reviewedAt"])
        for key in ("math", "steps", "pitfalls", "relatedIds", "sourceUrls"):
            if not isinstance(guide[key], list):
                raise ValueError("guide field must be an array: %s" % key)
        for relation in guide["math"]:
            if not isinstance(relation, dict) or any(key not in relation for key in ("label", "formula", "explanation")):
                raise ValueError("math requires label/formula/explanation")
        for step in guide["steps"]:
            if not isinstance(step, dict) or any(key not in step for key in ("title", "body")):
                raise ValueError("steps require title/body")
        example = guide["example"]
        if not isinstance(example, dict) or any(key not in example for key in ("input", "walkthrough", "result", "verification")):
            raise ValueError("example requires input/walkthrough/result/verification")
        if not isinstance(example["walkthrough"], list):
            raise ValueError("example walkthrough must be an array")
        for url in guide["sourceUrls"]:
            public_url(url)
        # Validate the complete guide, even fields not currently rendered.
        text_value(json.dumps(guide, ensure_ascii=False))
    return guides


def load_catalog(content):
    def read(name, default=None):
        path = content / name
        if not path.exists() and default is not None:
            return default
        with path.open(encoding="utf-8") as handle:
            return json.load(handle)
    algorithms = read("algorithms.json")
    primality = read("primality.json")
    factors = normalize_guides(read("algorithm-guides.json"), 31, "algorithm-guides.json")
    primes = normalize_guides(read("primality-guides.json"), 4, "primality-guides.json")
    guides = factors + primes
    ids = [guide["id"] for guide in guides]
    if len(set(ids)) != len(ids):
        raise ValueError("guide IDs must be unique across both catalogs")
    if {guide["id"] for guide in factors} != {item["id"] for item in algorithms}:
        raise ValueError("factorization guide IDs differ from algorithms.json")
    if {guide["id"] for guide in primes} != {item["id"] for item in primality}:
        raise ValueError("primality guide IDs differ from primality.json")
    for guide in guides:
        if any(related not in ids for related in guide["relatedIds"]):
            raise ValueError("unknown related guide in %s" % guide["id"])
    practice = read("algorithm-practices.json", {"methods": [], "cases": []})
    coverage = read("implementation-coverage.json", {"rows": []})
    chapters = read("handbook.json", {"chapters": []})["chapters"]
    chapter_order = {item["id"]: index for index, item in enumerate(chapters)}
    guides.sort(key=lambda guide: chapter_order.get(guide["chapter"], len(chapters)))
    metadata = {item["id"]: dict(item) for item in algorithms}
    for item in primality:
        metadata[item["id"]] = dict(item, _primality=True)
    return {"guides": guides, "metadata": metadata,
            "methods": {item["id"]: item for item in practice["methods"]},
            "cases": {item["id"]: item for item in practice["cases"]},
            "coverage": {item["id"]: item for item in coverage["rows"]},
            "chapters": {item["id"]: item for item in chapters},
            "practiceQualification": practice.get("qualification", "小例实践不代表通用性能或原题完成。")}


class Sheet:
    def __init__(self, name, toc=False):
        self.name, self.rows, self.merges, self.links = name, [], [], []
        self.toc = toc

    def row(self, values, style=5, height=30, merge=None):
        index = len(self.rows) + 1
        self.rows.append((values, style, height))
        if merge:
            self.merges.append("%s%d:%s%d" % (merge[0], index, merge[1], index))
        return index

    def full(self, text, style=5, height=None):
        text = text_value(text)
        return self.row([(0, text, style)], style, max(height or 0, row_height(text, width=137)), ("A", "F"))

    def section(self, text):
        self.row([], height=10)
        self.full(text, 3, 29)

    def detail(self, label, value, url=None, location=None):
        for index, chunk in enumerate(text_chunks(value)):
            caption = label if index == 0 else label + "（续）"
            row = self.row([(0, caption, 4), (1, chunk, 6 if url or location else 5)],
                           height=max(row_height(chunk), row_height(caption, width=23)), merge=("B", "F"))
            if url or location:
                self.links.append({"ref": "B%d" % row, "url": url, "location": location})

    def xml(self):
        root = document("worksheet")
        props = node(root, "sheetPr")
        node(props, "pageSetUpPr", {"fitToPage": "1"})
        node(root, "dimension", {"ref": "A1:F%d" % len(self.rows)})
        views = node(root, "sheetViews")
        view = node(views, "sheetView", {"showGridLines": "0", "workbookViewId": "0", "zoomScale": "90"})
        frozen = 5 if self.toc else 3
        node(view, "pane", {"ySplit": str(frozen), "topLeftCell": "A%d" % (frozen + 1),
                            "activePane": "bottomLeft", "state": "frozen"})
        node(view, "selection", {"pane": "bottomLeft", "activeCell": "A%d" % (frozen + 1), "sqref": "A%d" % (frozen + 1)})
        node(root, "sheetFormatPr", {"defaultRowHeight": "24"})
        cols = node(root, "cols")
        widths = [8, 43, 27, 19, 31, 24] if self.toc else [23, 24, 24, 24, 24, 24]
        for index, width in enumerate(widths, 1):
            node(cols, "col", {"min": str(index), "max": str(index), "width": str(width), "customWidth": "1"})
        data = node(root, "sheetData")
        for index, (values, default_style, height) in enumerate(self.rows, 1):
            row = node(data, "row", {"r": str(index), "ht": str(height), "customHeight": "1"})
            for col, value, style in values:
                value = text_value(value)
                if utf16_length(value) > 32767:
                    raise ValueError("a cell exceeds Excel's text limit")
                cell = node(row, "c", {"r": "%s%d" % (chr(65 + col), index), "s": str(style), "t": "inlineStr"})
                inline = node(cell, "is")
                node(inline, "t", {"{%s}space" % XML: "preserve"}, inline_text(value))
        if self.merges:
            merges = node(root, "mergeCells", {"count": str(len(self.merges))})
            for ref in self.merges:
                node(merges, "mergeCell", {"ref": ref})
        relationships = document("Relationships", namespace=PKG)
        if self.links:
            links = node(root, "hyperlinks")
            for link in self.links:
                attrs = {"ref": link["ref"]}
                if link.get("location"):
                    attrs["location"] = link["location"]
                else:
                    target = public_url(link["url"])
                    rid = "rId%d" % (len(relationships) + 1)
                    attrs["{%s}id" % REL] = rid
                    node(relationships, "Relationship", {"Id": rid, "Type": REL + "/hyperlink", "Target": target,
                                                          "TargetMode": "External"}, namespace=PKG)
                node(links, "hyperlink", attrs)
        node(root, "printOptions", {"horizontalCentered": "1"})
        node(root, "pageMargins", {"left": "0.3", "right": "0.3", "top": "0.5", "bottom": "0.5", "header": "0.2", "footer": "0.2"})
        node(root, "pageSetup", {"paperSize": "9", "orientation": "landscape", "fitToWidth": "1", "fitToHeight": "0"})
        footer = node(root, "headerFooter")
        node(footer, "oddFooter", text="&L整数分解研究室 · 原理手册&R第 &P / &N 页")
        return xml_bytes(root), xml_bytes(relationships) if len(relationships) else None


def location(name):
    return "'%s'!A1" % name.replace("'", "''")


def build_sheets(catalog, site_url=None):
    if site_url is not None:
        site_url = public_url(site_url)
        parsed = urlsplit(site_url)
        if parsed.query or parsed.fragment:
            raise ValueError("--site-url must be a base URL without query or fragment")
        site_url = site_url.rstrip("/") + "/"
    guides = catalog["guides"]
    names = sheet_names(guides)
    by_id = {guide["id"]: (guide, name) for guide, name in zip(guides, names)}
    if len(by_id) != len(guides) or any(related not in by_id for guide in guides for related in guide["relatedIds"]):
        raise ValueError("guide IDs must be unique and related guides must exist")
    toc = Sheet("总目录", toc=True)
    toc.full("整数分解与素性判断 · 算法原理手册", 1, 44)
    toc.full("总目录 · 31 种分解/相关方法 + 4 种素性方法 · 点击算法名称进入独立工作表", 2, 30)
    toc.full("教学讲解与网站共用指南；实现成熟度和实践范围另取既有登记。小例、消息恢复、机制核心均不等同于通用分解器。", 8, 36)
    toc.full("网站路由以文本保留；仅在显式提供 --site-url 时添加网页链接。文献快照与本轮教学校对日期分开登记。", 8, 30)
    toc.row([(i, value, 7) for i, value in enumerate(("序号", "算法 / 方法", "章节", "类型", "本库实现 / 保证", "已有实践案例"))], height=32)
    sheets = [toc]
    for index, (guide, name) in enumerate(zip(guides, names), 1):
        identifier = guide["id"]
        meta = catalog["metadata"].get(identifier, {})
        method = catalog["methods"].get(identifier, {})
        coverage = catalog["coverage"].get(identifier, {})
        chapter = catalog.get("chapters", {}).get(guide["chapter"])
        chapter_label = (chapter.get("number", "") + " " + chapter["title"] + " [" + guide["chapter"] + "]").strip() if chapter else guide["chapter"]
        kind_label = KINDS[guide["kind"]] + " [" + guide["kind"] + "]" if guide["kind"] in KINDS else guide["kind"]
        guarantee = meta.get("guarantee", "")
        implementation_label = coverage.get("implementationLabel") or guarantee or meta.get("maturity", "未单独登记")
        practice_count = str(method.get("completedCaseCount", "未独立登记"))
        toc_values = (str(index), guide["title"], chapter_label, kind_label, implementation_label, practice_count)
        toc_height = max(row_height(text_value(value), width=width, minimum=44)
                         for value, width in zip(toc_values, (8, 43, 27, 19, 31, 24)))
        row = toc.row([(i, value, 6 if i == 1 else 5) for i, value in enumerate(toc_values)], height=toc_height)
        toc.links.append({"ref": "B%d" % row, "location": location(name)})
        sheet = Sheet(name)
        sheet.full(guide["title"], 1, max(46, math.ceil(units(guide["title"]) / 78) * 30 + 16))
        sheet.full("%s · %s · %s" % (chapter_label, kind_label, identifier), 2)
        row = sheet.row([(0, "← 返回总目录", 6), (2, "#/algorithm/" + identifier, 6 if site_url else 8)], height=31, merge=("C", "F"))
        sheet.merges.append("A%d:B%d" % (row, row))
        sheet.links.append({"ref": "A%d" % row, "location": location("总目录")})
        if site_url:
            sheet.links.append({"ref": "C%d" % row, "url": site_url + "#/algorithm/" + quote(identifier, safe="-")})
        sheet.section("01  核心直觉与输入")
        sheet.detail("核心直觉", guide["intuition"])
        sheet.detail("输入类型 / 条件", guide.get("inputType") or meta.get("inputConditions") or ("整数 N；判定结论以完整执行与证书条件为准。" if meta.get("_primality") else meta.get("input", "见小例及限制")))
        if meta.get("input"):
            sheet.detail("数学输入", meta["input"])
        if meta.get("output"):
            sheet.detail("输出对象", meta["output"])
        sheet.section("02  数学对象与关系")
        for position, relation in enumerate(guide["math"], 1):
            sheet.detail("关系 %d" % position, relation["label"])
            sheet.detail("数学表达（文本）", relation["formula"])
            sheet.detail("含义", relation["explanation"])
        sheet.section("03  执行步骤")
        for position, step in enumerate(guide["steps"], 1):
            sheet.detail("步骤 %d" % position, step["title"])
            sheet.detail("操作与原因", step["body"])
        example = guide["example"]
        sheet.section("04  具体小例与精确回验")
        sheet.detail("例子输入", example["input"])
        for position, explanation in enumerate(example["walkthrough"], 1):
            sheet.detail("推演 %d" % position, explanation)
        sheet.detail("例子结果", example["result"])
        sheet.detail("验证", example["verification"])
        sheet.section("05  正确性、复杂度与边界")
        sheet.detail("正确性出口", guide["correctness"])
        sheet.detail("复杂度口径", guide["complexityNote"])
        for position, pitfall in enumerate(guide["pitfalls"], 1):
            sheet.detail("限制 %d" % position, pitfall)
        sheet.section("06  实现状态与实际实践")
        if meta.get("maturity"):
            sheet.detail("方法成熟度", meta["maturity"])
        sheet.detail("本库实现 / 保证", implementation_label)
        for label, value in (("实现范围", meta.get("implementationScope")), ("实现边界", coverage.get("reason")),
                             ("原题适用性", coverage.get("applicabilityLabel")), ("执行机制", meta.get("mechanism") if meta.get("_primality") else None),
                             ("判定限制", meta.get("limit")), ("文献核查日期", meta.get("checkedAt"))):
            if value:
                sheet.detail(label, value)
        paths = []
        if meta.get("implementation"):
            paths.append(meta["implementation"])
        paths.extend(route["path"] for route in coverage.get("routes", []) if route.get("path"))
        if meta.get("_primality"):
            # The registry describes executable browser/native methods. Only MR
            # also has the separate pure-Python primality module.
            paths.append("web/factor-worker.js")
            if identifier != "trial-prime":
                paths.append("server/engines.py")
            if identifier == "primality":
                paths.append("algorithms/primality.py")
        for path in dict.fromkeys(paths):
            sheet.detail("实现源码", path, url=repository_link(path))
        for route in coverage.get("routes", []):
            if route.get("url"):
                sheet.detail("实现 / 上游入口", route.get("label") or route["url"], url=route["url"])
        if method:
            sheet.detail("实践状态（登记值）", method.get("status", "未登记"))
            sheet.detail("已完成案例数", method.get("completedCaseCount", 0))
            for label, key in (("实践适用范围", "scope"), ("尚未复现的缺口", "gap"), ("剩余实现缺口", "remainingImplementationGap")):
                if method.get(key):
                    sheet.detail(label, method[key])
            for case_id in method.get("caseIds", []):
                case = catalog["cases"].get(case_id)
                if not case or identifier not in case.get("algorithmIds", []):
                    raise ValueError("practice case mapping is inconsistent for " + identifier)
                sheet.detail("实践案例", case["title"], url=repository_link("docs/algorithm-practices.md", identifier))
                sheet.detail("案例 ID / 输出类型", case_id + " · " + case.get("outputType", "未登记"))
                sheet.detail("案例验证范围", case.get("scope", "未登记"))
                complete = case.get("validation", {}).get("factorizationComplete")
                sheet.detail("完成分解声明", "未声明" if complete is None else ("是（仅此案例）" if complete else "否；完成案例不等于完成分解"))
            sheet.detail("实践资料", "逐算法实践：源码、实际结果和复跑命令", url=repository_link("docs/algorithm-practices.md", identifier))
        elif meta.get("_primality"):
            sheet.detail("判定完成条件", meta["guarantee"] + "；" + meta["mechanism"])
            sheet.detail("实验入口（文本）", "#/lab（选择 " + meta["name"] + "）")
        else:
            sheet.detail("实践状态", "未在 algorithm-practices.json 中登记；不推断已复现。")
        sheet.section("07  相关方法与原始来源")
        for related in guide["relatedIds"]:
            target, target_name = by_id[related]
            sheet.detail("相关方法", target["title"] + " · " + related, location=location(target_name))
        for url in guide["sourceUrls"]:
            sheet.detail("原始来源", url, url=url)
        sheet.detail("教学内容校对日期", guide["reviewedAt"])
        sheet.detail("指南数据", "content/%s" % ("primality-guides.json" if meta.get("_primality") else "algorithm-guides.json"),
                     url=repository_link("content/%s" % ("primality-guides.json" if meta.get("_primality") else "algorithm-guides.json")))
        sheets.append(sheet)
    return sheets


def style_xml():
    root = document("styleSheet")
    fonts = node(root, "fonts", {"count": "6"})
    for color, size, bold, underline in (("173F35", 11, False, False), ("FFFFFF", 19, True, False),
                                         ("526D62", 11, False, False), ("FFFFFF", 12, True, False),
                                         ("173F35", 11, True, False), ("17644D", 11, False, True)):
        font = node(fonts, "font")
        node(font, "sz", {"val": str(size)})
        node(font, "color", {"rgb": "FF" + color})
        node(font, "name", {"val": "Microsoft YaHei"})
        node(font, "family", {"val": "2"})
        node(font, "charset", {"val": "134"})
        if bold:
            node(font, "b")
        if underline:
            node(font, "u")
    fills = node(root, "fills", {"count": "5"})
    for pattern, color in (("none", None), ("gray125", None), ("solid", "173F35"), ("solid", "EAF3ED"), ("solid", "FFFFFF")):
        fill = node(fills, "fill")
        pat = node(fill, "patternFill", {"patternType": pattern})
        if color:
            node(pat, "fgColor", {"rgb": "FF" + color})
            node(pat, "bgColor", {"indexed": "64"})
    borders = node(root, "borders", {"count": "2"})
    for bordered in (False, True):
        border = node(borders, "border")
        for side in ("left", "right", "top", "bottom", "diagonal"):
            element = node(border, side, {"style": "hair"} if bordered and side == "bottom" else {})
            if bordered and side == "bottom":
                node(element, "color", {"rgb": "FFDCE7DF"})
    bases = node(root, "cellStyleXfs", {"count": "1"})
    node(bases, "xf", {"numFmtId": "0", "fontId": "0", "fillId": "0", "borderId": "0"})
    styles = node(root, "cellXfs", {"count": "9"})
    for font, fill, border in ((0, 0, 0), (1, 2, 0), (2, 3, 0), (3, 2, 0), (4, 3, 1),
                               (0, 4, 1), (5, 4, 1), (3, 2, 1), (2, 4, 0)):
        xf = node(styles, "xf", {"numFmtId": "49", "fontId": str(font), "fillId": str(fill), "borderId": str(border),
                                  "xfId": "0", "applyFont": "1", "applyFill": "1", "applyBorder": "1",
                                  "applyAlignment": "1", "applyNumberFormat": "1"})
        node(xf, "alignment", {"vertical": "top", "wrapText": "1"})
    named = node(root, "cellStyles", {"count": "1"})
    node(named, "cellStyle", {"name": "Normal", "xfId": "0", "builtinId": "0"})
    node(root, "dxfs", {"count": "0"})
    return xml_bytes(root)


def workbook_bytes(catalog, site_url=None):
    sheets = build_sheets(catalog, site_url)
    parts = {"xl/styles.xml": style_xml()}
    workbook = document("workbook")
    views = node(workbook, "bookViews")
    node(views, "workbookView", {"activeTab": "0"})
    sheet_nodes = node(workbook, "sheets")
    workbook_rels = document("Relationships", namespace=PKG)
    for index, sheet in enumerate(sheets, 1):
        rid = "rId%d" % index
        node(sheet_nodes, "sheet", {"name": sheet.name, "sheetId": str(index), "{%s}id" % REL: rid})
        node(workbook_rels, "Relationship", {"Id": rid, "Type": REL + "/worksheet", "Target": "worksheets/sheet%d.xml" % index}, namespace=PKG)
        contents, relationships = sheet.xml()
        parts["xl/worksheets/sheet%d.xml" % index] = contents
        if relationships:
            parts["xl/worksheets/_rels/sheet%d.xml.rels" % index] = relationships
    definitions = node(workbook, "definedNames")
    for index, sheet in enumerate(sheets):
        node(definitions, "definedName", {"name": "_xlnm.Print_Area", "localSheetId": str(index)},
             "'%s'!$A$1:$F$%d" % (sheet.name.replace("'", "''"), len(sheet.rows)))
    node(workbook_rels, "Relationship", {"Id": "rId%d" % (len(sheets) + 1), "Type": REL + "/styles", "Target": "styles.xml"}, namespace=PKG)
    parts["xl/workbook.xml"], parts["xl/_rels/workbook.xml.rels"] = xml_bytes(workbook), xml_bytes(workbook_rels)
    types = document("Types", namespace=CT)
    for ext, content_type in (("rels", "application/vnd.openxmlformats-package.relationships+xml"), ("xml", "application/xml")):
        node(types, "Default", {"Extension": ext, "ContentType": content_type}, namespace=CT)
    overrides = {"/xl/workbook.xml": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml",
                 "/xl/styles.xml": "application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml",
                 "/docProps/core.xml": "application/vnd.openxmlformats-package.core-properties+xml",
                 "/docProps/app.xml": "application/vnd.openxmlformats-officedocument.extended-properties+xml"}
    for index in range(1, len(sheets) + 1):
        overrides["/xl/worksheets/sheet%d.xml" % index] = "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"
    for path, content_type in overrides.items():
        node(types, "Override", {"PartName": path, "ContentType": content_type}, namespace=CT)
    parts["[Content_Types].xml"] = xml_bytes(types)
    relationships = document("Relationships", namespace=PKG)
    for index, target, kind in ((1, "xl/workbook.xml", REL + "/officeDocument"),
                                (2, "docProps/core.xml", PKG + "/metadata/core-properties"),
                                (3, "docProps/app.xml", REL + "/extended-properties")):
        node(relationships, "Relationship", {"Id": "rId%d" % index, "Type": kind, "Target": target}, namespace=PKG)
    parts["_rels/.rels"] = xml_bytes(relationships)
    cp, dc = "http://schemas.openxmlformats.org/package/2006/metadata/core-properties", "http://purl.org/dc/elements/1.1/"
    core = document("coreProperties", namespace=cp)
    node(core, "title", text="整数分解与素性判断 · 算法原理手册", namespace=dc)
    node(core, "creator", text="OmniCAS · Integer Factorization Lab", namespace=dc)
    node(core, "description", text="同源教学指南；每方法独立工作表。公式与整数均为纯文本。", namespace=dc)
    parts["docProps/core.xml"] = xml_bytes(core)
    app = document("Properties", namespace="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties")
    node(app, "Application", text="Integer Factorization Lab · Python standard library", namespace="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties")
    parts["docProps/app.xml"] = xml_bytes(app)
    output = io.BytesIO()
    with ZipFile(output, "w", compression=ZIP_DEFLATED, compresslevel=9) as archive:
        for name in sorted(parts):
            info = ZipInfo(name, date_time=(1980, 1, 1, 0, 0, 0))
            info.compress_type = ZIP_DEFLATED
            info.external_attr = 0o600 << 16
            archive.writestr(info, parts[name], compresslevel=9)
    return output.getvalue()


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path, help="output .xlsx path (generated artifact, not source)")
    parser.add_argument("--content-dir", type=Path, default=ROOT / "content", help="shared website content directory")
    parser.add_argument("--site-url", help="explicit website base URL; otherwise website routes remain plain text")
    args = parser.parse_args(argv)
    if args.output.suffix.lower() != ".xlsx":
        parser.error("--output must have an .xlsx extension")
    try:
        catalog = load_catalog(args.content_dir)
        contents = workbook_bytes(catalog, args.site_url)
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_bytes(contents)
    except (ValueError, OSError, KeyError, TypeError) as error:
        # Do not echo local absolute paths from a failed JSON/filesystem read.
        print("Workbook export failed: %s" % (error.strerror if isinstance(error, OSError) else error), file=sys.stderr)
        return 1
    print("Exported %d sheets (%d guides + directory), %d bytes." % (len(catalog["guides"]) + 1, len(catalog["guides"]), len(contents)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
