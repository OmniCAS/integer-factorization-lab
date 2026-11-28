"""Export checked benchmark results without private paths or historical hints.

The series JSON lists actual runner documents, labels and algorithm IDs. It is
experiment bookkeeping, never a worker request or a source of expected factors.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
from pathlib import Path


def load(path):
    return json.loads(Path(path).read_text())


def number(value):
    return "—" if value is None else f"{value:.3f}"


def product_verified(run):
    result = 1
    for item in run["factors"]:
        result *= int(item["value"]) ** item["exponent"]
    for value in run["remaining"]:
        result *= int(value)
    if result != int(run["n"]):
        raise ValueError("reported factor partition does not multiply to original N")


FIELDS = (
    "run_id", "algorithmId", "label", "method", "seed", "parameters", "status", "start_mode", "history_factors_injected",
    "n", "input_bits", "input_digits", "inputDecimalSha256",
    "factorization_status", "resource_comparison_eligible", "total_wall_seconds",
    "backend_wall_seconds", "algorithm_wall_seconds", "backend_cpu_seconds", "classification_wall_seconds",
    "classification_cpu_seconds", "controller_cpu_seconds", "total_cpu_seconds", "first_split_seconds", "factor_set_observed_seconds", "first_proven_prime_factor_seconds",
    "proven_factor_count", "max_proven_factor_bits", "largest_unresolved_bits", "unresolved_count",
    "residual_bits", "residual_digits", "residual_product", "factors", "remaining", "verified_blocks",
    "verified_product", "max_rss_bytes", "observed_compute_group_peak_rss_bytes", "backend_cpu_wall_ratio", "load_average_start",
    "load_average_end", "limits", "shared_host", "cpu_coverage", "observation",
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--series", type=Path, required=True)
    parser.add_argument("--target", type=Path, required=True)
    parser.add_argument("--environment", type=Path, required=True)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    series, target, environment = load(args.series), load(args.target), load(args.environment)
    if hashlib.sha256(target["n"].encode()).hexdigest() != target["inputDecimalSha256"]:
        raise ValueError("target fingerprint mismatch")
    rows, seen = [], set()
    for descriptor in series["experiments"]:
        source = args.series.parent / descriptor["file"]
        document = load(source)
        if descriptor.get("expectedRuns") is not None and len(document["runs"]) != descriptor["expectedRuns"]:
            raise ValueError("series is not complete")
        for run in document["runs"]:
            definition = {**descriptor, **descriptor.get("methods", {}).get(run["method"], {})}
            if run["n"] != target["n"]:
                raise ValueError("mixed input in original-N comparison")
            if run["run_id"] in seen:
                raise ValueError("duplicate run identifier")
            seen.add(run["run_id"])
            product_verified(run)
            if run.get("history_factors_injected") or run["start_mode"] != "independent-original-input":
                raise ValueError("comparison includes a resumed or hinted input")
            row = {key: run.get(key) for key in FIELDS}
            row.update(n=target["n"], input_bits=int(target["n"]).bit_length(),
                       input_digits=len(target["n"]), inputDecimalSha256=target["inputDecimalSha256"])
            row.update(algorithmId=definition["algorithmId"], label=definition["label"],
                       notes=definition.get("notes", ""), evidenceFile=source.name,
                       evidenceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),
                       codeRevision=definition.get("solverRevision", series["solverRevision"]), implementation=definition.get("implementation", ""))
            row["effectiveParameters"] = {**definition.get("defaultParameters", {}), **run.get("parameters", {})}
            row["parameterScope"] = "frozen implementation defaults plus explicit request; derived GMP automatic B2 was not exposed by quiet output"
            row["algorithmStarted"] = run.get("backend_result", {}).get("algorithm_started")
            row["measurementKind"] = "preflight-only" if row["algorithmStarted"] is False else "bounded-backend-call"
            cpu_parts = [run.get(key) for key in ("backend_cpu_seconds", "classification_cpu_seconds", "controller_cpu_seconds")]
            row["total_cpu_seconds"] = sum(cpu_parts) if all(value is not None for value in cpu_parts) else None
            observed_rss = [run.get(phase, {}).get("observed_group_peak_rss_bytes")
                            for phase in ("backend_execution", "proof_execution") if run.get(phase)]
            row["observed_compute_group_peak_rss_bytes"] = max((value for value in observed_rss if value is not None), default=None)
            row["memoryObservationScope"] = "max_rss_bytes is maximum individual lifetime RSS; observed_compute_group_peak is sampled simultaneous worker-tree RSS; controller RSS not included"
            row["factor_set_observed_seconds"] = max((item["discovery_observed_seconds"] for item in run["factors"]
                                                       if item["primality"] == "prime" and item.get("discovery_observed_seconds") is not None), default=None)
            row["rawLogEvidence"] = []
            for phase in ("search", "proof"):
                for name in ("stdout.ndjson", "stderr.log"):
                    log = source.parent / (source.stem + "-logs") / run["run_id"] / phase / name
                    if log.is_file():
                        row["rawLogEvidence"].append({"phase": phase, "file": name, "bytes": log.stat().st_size,
                                                      "sha256": hashlib.sha256(log.read_bytes()).hexdigest()})
            row["upstreamLogObservation"] = {}
            for name in ("upstream.stdout.log", "upstream.stderr.log", "upstream/factor.log", "upstream/session.log"):
                log = source.parent / (source.stem + "-logs") / run["run_id"] / "work" / name
                if log.is_file():
                    raw = log.read_bytes()
                    row["rawLogEvidence"].append({"phase": "upstream", "file": name, "bytes": len(raw),
                                                  "sha256": hashlib.sha256(raw).hexdigest()})
                    if name.endswith("factor.log") or name.endswith("session.log"):
                        text = raw.decode(errors="replace")
                        row["upstreamLogObservation"][name] = {
                            "randomSeeds": re.findall(r"(?:random seed:|seed\s*=)\s*([0-9]+)", text, re.I),
                            "siqsEntryDigits": re.findall(r"starting SIQS on c([0-9]+)", text),
                        }
            row["software"] = []
            if definition.get("backendSoftware"):
                row["software"].append(definition["backendSoftware"])
            for metadata in run.get("metadata", []):
                version = metadata.get("versions")
                if version:
                    row["software"].append({key: version.get(key) for key in
                                            ("python", "python_flint", "flint", "gmp", "sources")})
                if metadata.get("external_binary"):
                    row["software"].append(metadata["external_binary"])
                if metadata.get("external_backend"):
                    row["software"].append({key: metadata[key] for key in
                                            ("external_backend", "version", "source_commit", "binary_sha256",
                                             "threads", "requested_seed", "backend_seed_argument", "seed_policy",
                                             "observed_rng_seeds", "rng_scope") if key in metadata})
            rows.append(row)
    if not rows:
        raise ValueError("no measured results")
    # This is an arithmetic union after the independent runs, never a solver
    # checkpoint or a claim of one algorithm's completion time.
    union = {}
    for row in rows:
        for factor in row["factors"]:
            if factor["primality"] != "prime":
                continue
            item = union.setdefault(factor["value"], {"value": factor["value"], "exponent": 0,
                                                     "primality": "prime", "evidenceRunIds": []})
            item["exponent"] = max(item["exponent"], factor["exponent"])
            item["evidenceRunIds"].append(row["run_id"])
    residual = int(target["n"])
    for value, factor in union.items():
        divisor = int(value) ** factor["exponent"]
        if residual % divisor:
            raise ValueError("inconsistent independently proven factors")
        residual //= divisor
    witness = pow(2, residual - 1, residual) if residual > 2 else None
    combined = {"kind": "posthoc-union-of-independent-runs", "historyFactorsInjected": False,
                "factors": sorted(union.values(), key=lambda x: int(x["value"])),
                "remaining": str(residual), "residual_bits": residual.bit_length(),
                "residual_digits": len(str(residual)), "total_wall_seconds": None,
                "remainingStatus": "complete" if residual == 1 else "composite" if residual > 2 and witness != 1 else "unclassified",
                "fermatCompositeWitness": {"base": "2", "residue": str(witness)} if residual > 2 and witness != 1 else None,
                "qualification": "Arithmetic union after all runs; not a timed portfolio run and never fed back to the independent solvers"}
    result = {"schemaVersion": 1, "id": "cmsecc-2018-02-comparison", "observedAt": series["observedAt"],
              "solverRevision": series["solverRevision"], "input": target,
              "environment": environment, "scope": "one original N; independent starts; shared host; descriptive observations",
              "runs": rows, "combinedProgress": combined,
              "qualification": "Independent post-search classification; no factor/remaining hints sent to solvers. Opaque native calls can hide internal progress."}
    encoded = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    if "/Users/" in encoded or "/home/" in encoded or "file://" in encoded:
        raise ValueError("private filesystem path in public comparison export")
    out = repo / "content/data/cmsecc-2018-02-comparison.json"
    out.write_text(encoded)
    with out.with_suffix(".csv").open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(FIELDS) + ["effectiveParameters", "parameterScope", "software",
                                "algorithmStarted", "measurementKind", "rawLogEvidence", "upstreamLogObservation", "notes", "codeRevision", "evidenceSha256"],
                                quoting=csv.QUOTE_ALL, lineterminator="\n")
        writer.writeheader()
        for row in rows:
            writer.writerow({key: json.dumps(row[key], ensure_ascii=False, separators=(",", ":"))
                             if isinstance(row.get(key), (list, dict)) else row.get(key)
                             for key in writer.fieldnames})
    statuses = {"timeout": "搜索窗口到期", "returned": "实现自行返回", "budget": "工作预算结束",
                "error": "执行错误", "protocol_error": "输出校验拒绝", "unavailable": "后端不可用",
                "unsupported_input_size": "默认参数不覆盖输入规模", "cancelled": "已取消",
                "upstream_error": "上游程序异常退出", "memory_limit": "内存限额中止", "output_limit": "输出限额中止"}
    lines = ["# 2018题二：统一实现与时间对照", "",
             f"实测日期：{series['observedAt']}。所有行从同一432位十进制、1434 bit的原始N开始，求解器不接收历史因子。",
             "本表衡量指定实现、参数与观察窗口内能对外返回并核验的分区；不构成算法渐近复杂度或一般输入的排名。", "",
             "## 输入、实现版本与资源", "",
             f"输入十进制SHA-256：`{target['inputDecimalSha256']}`。首轮求解代码基线为`{series['solverRevision']}`；后续修正行在逐行数据中另记实际源码版本，每行另有代码与外部二进制哈希。原数与来源见[原题实例](cmsecc-2018-02-example.md)。",
             f"同一Linux机器：{environment['cpuModel']}，{environment['logicalCpus']}个逻辑核。计算worker限制到CPU31、一个worker、nice+10；观察控制器在该限制之外，机器共享，没有独占CPU。",
             "搜索硬墙钟60秒、独立证素最多5秒；进程启动、版本探测、算法执行和回收均进入实测连续总墙钟。提前返回如实记实际时间，不能当成使用了完整预算。表内参数配置可在JSON/CSV复核。",
             "内存是每进程4GiB地址空间硬限，另有采样进程组RSS检查；单进程峰值与组采样峰值不混称。共享负载会影响墙钟，CPU时间和CPU/墙钟占用需一起看。", "",
             "本版观察器逐轮扫描/proc，其额外CPU成本较高，某些60秒行约另耗一核。下面单列观察器CPU，并把计算、分类与观察器CPU相加列出；‘单核’只描述计算worker，不能把整套测量称为总计只用一核。该监测开销与共享负载是本轮效率解释的限制。", "",
             "## 从原N独立开始的对照", "",
             "首次分裂是控制器收到并验证非平凡完整分区的时刻；‘本行末因子’是本行最终证素成功的因子集合中最后一个值首次出现的观察时刻，素性分类实际稍后单独执行。它不把后验确认伪装为当时已完成证明。严格素因子数取独立证素后的结果，其他复合/未知块仍保留。", "",
             "| 实现与参数组 | 请求种子 | 已证素因子数 | 最大已证因子bit | 未解总bit；最大块bit / 数 | 首次分裂 / 本行末因子秒 | 后端外层墙钟秒 | 后端CPU秒 | 观察器CPU秒 | 全流程CPU秒 | 连续总墙钟秒 | 结束状态 |",
             "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|"]
    for row in rows:
        status = statuses.get(row["status"], row["status"])
        if not row.get("resource_comparison_eligible", False):
            status += "；资源口径未满足"
        wall = number(row['backend_wall_seconds']) if row['measurementKind'] != 'preflight-only' else f"未启动；前检{number(row['backend_wall_seconds'])}"
        cpu = number(row['backend_cpu_seconds']) if row['measurementKind'] != 'preflight-only' else "—"
        lines.append(f"| {row['label']} | {row['seed']} | {row['proven_factor_count']} | {row['max_proven_factor_bits']} | "
                     f"{row['residual_bits']}；{row['largest_unresolved_bits']} / {row['unresolved_count']} | {number(row['first_split_seconds'])} / {number(row['factor_set_observed_seconds'])} | "
                     f"{wall} | {cpu} | {number(row['controller_cpu_seconds'])} | {number(row['total_cpu_seconds'])} | {number(row['total_wall_seconds'])} | {status} |")
    lines += ["", "## 合并已发现的因子", "",
              f"所有独立运行结束后，去重合并可确认{len(union)}个不同素因子，余数为{combined['residual_digits']}位十进制、{combined['residual_bits']} bit。精确数值、各因子的原运行证据及余数合数见证保留在JSON的combinedProgress，可核对不同方法的发现是否互补。",
              "这是事后算术合并，没有把其他方法的发现传回独立求解器，也没有运行一个可计时的组合算法；因此合并进度不填写虚假的单次完成时间，原题仍未完全分解。", "",
              "## 如何解释这些数字", "",
              "- 教学ECM只有第一阶段，教学QS不是SIQS；它们与成熟C实现的差异含算法阶段、参数、数据结构和语言，不能把整条时间差解释成语言加速。",
              "- FLINT自动分解是组合入口。阻塞的原生调用被限时终止时，内部已取得但尚未返回的因子不可观测；表中的外部零因子不表示内部没有进展。",
              "- p−1等方法可能先拆出复合块。最大未解块和块数保留这种进展，不只统计已经证素的因子。",
              "- CADO默认参数若拒绝432位输入，是这个版本/配置的适用范围限制，不是GNFS的不可行性定理；未启动算法的准备耗时不能用于排名。",
              "- YAFU使用修复后的非零十进制种子1；其余行请求种子0，不表示不同软件的随机序列相同。旧快照曾按过时帮助传入0,0，实际触发自动随机；该旧行保留在私有档案并排除本表，没有覆盖或伪装成固定种子结果。",
              "- 只是一道题与有限种子，未知因子分布、参数和共享负载都影响结果。本轮不给未完成分解编造完成耗时或完整分解速度比。", "",
              "## 实际参数与逐行说明", ""]
    for row in rows:
        lines += [f"- **{row['label']}，seed={row['seed']}**：请求覆盖`{json.dumps(row['parameters'], ensure_ascii=False)}`，冻结实现默认与覆盖合并为`{json.dumps(row['effectiveParameters'], ensure_ascii=False)}`。{row['notes']}"]
    lines += ["", "## 数据与复算", "",
              "[完整JSON](../content/data/cmsecc-2018-02-comparison.json)保留精确因子、余数、资源口径、逐行状态、版本/哈希；[CSV总表](../content/data/cmsecc-2018-02-comparison.csv)便于另行分析。原始NDJSON、stderr与完整执行参数留在研究实验档案，公开结果登记运行JSON及可取得原日志的SHA。",
              "复跑命令和进程控制见[统一实验协议](benchmark-protocol.md)，逐项实现及缺少输入的原因见[31方法覆盖](implementation-coverage.md)。对同一份数据做表格导入时，大整数列按文本处理。", ""]
    (repo / "docs/benchmark-2018-comparison.md").write_text("\n".join(lines))
    manifest = load(repo / "content/manifest.json")
    protocol = {"id": "benchmark-protocol", "title": "统一实验接口与计时协议",
                "path": "docs/benchmark-protocol.md", "summary": "精确分区、资源上限、进程回收、独立证素与时间口径。"}
    entry = {"id": "benchmark-2018-comparison", "title": "2018原题：统一算法实测对照",
             "path": "docs/benchmark-2018-comparison.md", "observedAt": series["observedAt"],
             "summary": "同原数、受限worker与明确预算的真实分解进展和计时；附精确结果与实现条件。"}
    manifest["reports"] = [item for item in manifest["reports"] if item["id"] not in {entry["id"], protocol["id"]}] + [protocol, entry]
    (repo / "content/manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    print(json.dumps({"runs": len(rows), "json": str(out.relative_to(repo))}))


if __name__ == "__main__":
    main()
