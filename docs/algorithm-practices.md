# 算法实践：代码、样例与实际结果

实测整理日期：2026-11-28。每个成功案例均实际执行，并核对输出满足其输入条件下的精确等式；原题对照仍见[2018统一实测](benchmark-2018-comparison.md)。
31种方法中，24种已有条件明确且验证通过的执行实践，共37个成功案例。尚未复现的条目逐项保留缺口，不能把来源链接或成本估算计为可运行求解器。

合成例用于验证机制和工程入口，不形成一般性能排名：平台、输入、是否包含导入/启动/验证开销各不相同。未记录的时间保留为空，不能记作零。量子模拟、受限泄露攻击、消息恢复和成熟后端分别标明范围。

## 如何复跑

标准库小例使用Python≥3.10；下列命令以3.12为例。格实践另需固定的SymPy/FLINT依赖；外部后端需按各自版本与许可准备。路径变量由调用者指向本次project目录，N取当前案例inputs.n，不传入预期因子。

```sh
python3.12 -m practices --all --seconds 5 --output "$EXPERIMENT_DIR/standard-practices.json"
python3.12 -m pip install -r algorithms/coppersmith-requirements.txt
python3.12 -m practices --plugin algorithms.coppersmith_practices --case coppersmith-modn --seconds 5 --json
```

[运行器与字段说明](../practices/SCHEMA.md)、[成熟后端构建](../integrations/README.md)、[完整实践JSON](../content/algorithm-practices.json)。每例以下列独立命令复跑，源码文件可在站内阅读。

| 方法 | 已验证案例数 | 实践状态 |
|---|---:|---|
| 小素数试除与完美幂/素性预处理 | 2 | 已有条件化实践；见具体范围 |
| Pollard rho | 1 | 已有条件化实践；见具体范围 |
| ECM | 2 | 已有条件化实践；见具体范围 |
| QS/MPQS/SIQS | 3 | 已有条件化实践；见具体范围 |
| GNFS | 1 | 已有条件化实践；见具体范围 |
| SNFS | 1 | 已有条件化实践；见具体范围 |
| Lenstra-Pomerance随机分解 | 0 | 未复现；见下方缺口 |
| Fermat接近平方差 | 1 | 已有条件化实践；见具体范围 |
| Pollard p−1 | 3 | 已有条件化实践；见具体范围 |
| Williams p+1 | 1 | 已有条件化实践；见具体范围 |
| 共享素因子的两两/批量GCD | 2 | 已有条件化实践；见具体范围 |
| Coppersmith：已知模N的一元小根 | 1 | 已有条件化实践；见具体范围 |
| Coppersmith/Howgrave-Graham/May：未知因子模数 | 1 | 已有条件化实践；见具体范围 |
| 已知p或q的一段连续高位/低位 | 2 | 已有条件化实践；见具体范围 |
| 部分私钥d的低位泄露 | 1 | 已有条件化实践；见具体范围 |
| 随机私钥比特：分支剪枝恢复 | 1 | 已有条件化实践；见具体范围 |
| Wiener小私钥连分数 | 1 | 已有条件化实践；见具体范围 |
| Boneh–Durfee小私钥格攻击 | 1 | 已有条件化实践；见具体范围 |
| ROCA等素数构造漏洞 | 1 | 已有条件化实践；见具体范围 |
| CRT签名分量泄露/故障后的GCD | 1 | 已有条件化实践；见具体范围 |
| 无需分解的RSA明文恢复 | 3 | 已有条件化实践；见具体范围 |
| 完整d/φ(N)到分解的标准归约 | 3 | 已有条件化实践；见具体范围 |
| Cogentic随机L[1/3] | 0 | 未复现；见下方缺口 |
| Cogentic确定性亚指数 | 0 | 未复现；见下方缺口 |
| Fan Factories | 0 | 未复现；见下方缺口 |
| Shor与容错算术优化 | 2 | 已有条件化实践；见具体范围 |
| Regev及Streaming Regev | 1 | 已有条件化实践；见具体范围 |
| AI辅助GPU NFS | 0 | 未复现；见下方缺口 |
| 张量网络Schnorr sieving | 0 | 未复现；见下方缺口 |
| 直接神经因子候选+小根收尾 | 0 | 未复现；见下方缺口 |
| Harvey/Hittmeir指数五分之一确定性分解 | 1 | 已有条件化实践；见具体范围 |

## trial-division

小素数试除与完美幂/素性预处理

原题仅N即可运行；完全幂只作预处理。原题承诺无平方因子，不能将阴性检测计作分解完成。

### Trial division: bounded small factor

Synthetic small integer; one proper split, with no claim that both parts are prime or that performance scales.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024637`；CPU秒：`0.023503`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/trial.py](../algorithms/trial.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case trial-small --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1260503"
  },
  "parameters": {
    "max_divisor": 2000
  },
  "outputs": {
    "factor": "1019",
    "cofactor": "1237",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

### Exact perfect-power preprocessing

Synthetic exact fifth power; root need not be prime and this is preprocessing, not general factoring.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024115`；CPU秒：`0.023074`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/perfect_power.py](../algorithms/perfect_power.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case perfect-power --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "2582249878086908589655993931549269106182589619454694508896078772694750893178435458838395679093082814649972057370144031143"
  },
  "parameters": {
    "max_exponent": 5
  },
  "outputs": {
    "base": "1208925819614629174706183",
    "exponent": 5,
    "basePrimeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial_power",
        "passed": true
      },
      {
        "name": "exact_power",
        "passed": true
      }
    ]
  }
}
```

来源：[原始来源1](https://cacr.uwaterloo.ca/hac/about/chap3.pdf)


## pollard-rho

Pollard rho

无需额外泄露；未知因子大小决定可期待成本。原生多进程入口已存在，单核比较必须固定workers=1。

### Brent rho: fixed-seed split

Synthetic small integer; one proper split, with no claim that both parts are prime or that performance scales.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024672`；CPU秒：`0.023463`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/rho.py](../algorithms/rho.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case rho-small --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "100440259"
  },
  "parameters": {
    "max_steps": 20000
  },
  "outputs": {
    "factor": "10007",
    "cofactor": "10037",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

来源：[原始来源1](https://pages.cs.wisc.edu/~cs812-1/pollardrho.pdf)


## ecm

ECM

无需提前知道p；按未知因子规模配置预算。教学版只有第一阶段，不能把它的时间当GMP-ECM完整性能。

### Affine ECM: seeded stage-one curves

Synthetic small modulus; affine Weierstrass stage one, without Montgomery arithmetic or a second stage.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024897`；CPU秒：`0.023821`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/ecm.py](../algorithms/ecm.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case ecm-stage1 --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1022117"
  },
  "parameters": {
    "b1": 50,
    "curves": 30
  },
  "outputs": {
    "factor": "1009",
    "cofactor": "1013",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

### gmp-ecm

GMP-ECM actual small-factor acceptance; stage 1

状态：`completed`；独立验证：`True`。外层墙钟秒：`未记录`；CPU秒：`未记录`。计时范围：Backend acceptance run, not the original-N performance table; missing measurements remain null。

源码：[benchmarks/worker.py](../benchmarks/worker.py)

```sh
printf "%s\n" "$N" | "$ECM_BIN" -sigma 6 -c 1 20 0
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1022117"
  },
  "parameters": {
    "arguments": [
      "-sigma",
      "6",
      "-c",
      "1",
      "20",
      "0"
    ],
    "stageObserved": 1
  },
  "outputs": {
    "factors": [
      "1013",
      "1009"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "primality": "not claimed by this export"
  }
}
```

Original acceptance did not record wall/CPU. Actual original-N measurements are linked separately.

上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。

来源：[原始来源1](https://pages.cs.wisc.edu/~cs812-1/Lenstra1987.pdf)、[原始来源2](https://github.com/sethtroisi/gmp-ecm/tree/8ea5e214fdf2f0ddf9415141b8dc039ed6f5874e)


## quadratic-sieve

QS/MPQS/SIQS

YAFU3.1.9已在122bit／37位数上完成真正的主SIQS流程，超过115bit的tinyqs路由阈值。原题432位超出上游文档推荐的低于105位范围，只作有资源限制的调用；教学QS和FLINT自动组合不能冒充独立SIQS。

### Quadratic sieve: relations and GF(2) dependency

Synthetic small modulus; complete smooth relations/GF(2)/square-root gcd, not MPQS or SIQS. Statistics show the executed stages.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024722`；CPU秒：`0.023731`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/qs.py](../algorithms/qs.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case qs-relations --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1022117"
  },
  "parameters": {
    "bound": 50,
    "max_candidates": 4096,
    "block_size": 128
  },
  "outputs": {
    "factor": "1009",
    "cofactor": "1013",
    "primeStatus": "not-claimed",
    "statistics": {
      "candidates": 1024,
      "relations": 2,
      "dependencies": 1,
      "negative_relations": 1,
      "factor_base": [
        -1,
        2,
        17,
        31,
        47
      ]
    }
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

### yafu-siqs-seed1-1

Actual main SIQS, 122-bit synthetic N above the tinyqs routing threshold; two runs check actual seed handling

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.695861`；CPU秒：`未记录`。计时范围：Backend acceptance run, not the original-N performance table; missing measurements remain null。

源码：[integrations/adapter.py](../integrations/adapter.py)

```sh
printf "siqs(%s)\n" "$N" | "$YAFU_BIN" -threads 1 -siqsT 30 -seed 1
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "2658455991569831839194255993715294703"
  },
  "parameters": {
    "threads": 1,
    "seed": "1",
    "observedSessionSeeds": [
      "1"
    ],
    "observedSiqsLcgStates": [
      "9396908728118811419"
    ]
  },
  "outputs": {
    "factors": [
      "1152921504606847009",
      "2305843009213693967"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "primality": "not claimed by this export"
  }
}
```

上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。

### yafu-siqs-seed1-2

Actual main SIQS, 122-bit synthetic N above the tinyqs routing threshold; two runs check actual seed handling

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.567481`；CPU秒：`未记录`。计时范围：Backend acceptance run, not the original-N performance table; missing measurements remain null。

源码：[integrations/adapter.py](../integrations/adapter.py)

```sh
printf "siqs(%s)\n" "$N" | "$YAFU_BIN" -threads 1 -siqsT 30 -seed 1
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "2658455991569831839194255993715294703"
  },
  "parameters": {
    "threads": 1,
    "seed": "1",
    "observedSessionSeeds": [
      "1"
    ],
    "observedSiqsLcgStates": [
      "9396908728118811419"
    ]
  },
  "outputs": {
    "factors": [
      "1152921504606847009",
      "2305843009213693967"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "primality": "not claimed by this export"
  }
}
```

上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。

来源：[原始来源1](https://github.com/bbuhrow/yafu)、[原始来源2](https://github.com/bbuhrow/yafu/tree/v3.1.9)


## gnfs

GNFS

CADO-NFS2.3已在29位／94bit数完成多项式选择、筛选、过滤、线性代数与平方根。默认参数最大320位，原题432位缺少匹配配置，前置检查返回unsupported_input_size、algorithm_started=false、算法耗时null；不能把准备耗时或拒绝当60秒分解失败。

### cado-gnfs-complete

Actual generic NFS full pipeline on a 29-digit synthetic N; not the 432-digit default-profile rejection

状态：`completed`；独立验证：`True`。外层墙钟秒：`33.294535`；CPU秒：`未记录`。计时范围：Backend acceptance run, not the original-N performance table; missing measurements remain null。

源码：[integrations/adapter.py](../integrations/adapter.py)

```sh
"$CADO_BIN" -t 1 --client-threads 1 --slaves 1 "$N" server.address=127.0.0.1 server.whitelist=127.0.0.1 server.ssl=no "workdir=$EXPERIMENT_DIR/cado-run"
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "10000000000111800000000033697"
  },
  "parameters": {
    "threads": 1,
    "stagesObserved": [
      "polynomial selection",
      "factor base/free relations",
      "lattice sieving:66748 relations",
      "filtering/merging",
      "block Wiedemann",
      "characters",
      "square root",
      "loopback HTTP shutdown"
    ]
  },
  "outputs": {
    "factors": [
      "100000000000031",
      "100000000001087"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "primality": "not claimed by this export"
  }
}
```

上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。

来源：[原始来源1](https://pub.math.leidenuniv.nl/~lenstrahw/PUBLICATIONS/1993e/art.pdf)、[原始来源2](https://github.com/cado-nfs/cado-nfs/tree/2acb184f417f8629946a0ca2db36dbdbd1741d11)


## snfs

SNFS

Complete special-polynomial NFS relation/filter/linear-algebra/square-root pipeline on a specially constructed integer

### CADO SNFS full workflow with explicit small-coefficient polynomial, 2^101-1

Complete special-polynomial NFS relation/filter/linear-algebra/square-root pipeline on a specially constructed integer; input2^101-1, f=2*x^5-1, g=x-1048576. Input is intentionally special-form2^101-1; no applicability to arbitrary original432digit N is asserted

状态：`completed`；独立验证：`True`。外层墙钟秒：`22.513542`；CPU秒：`2.897554`。计时范围：Standalone external CADO call including child spawn/wait/reap; not build or post-validation. CPU is reaped-child process-tree usage.。

源码：[integrations/snfs_example.py](../integrations/snfs_example.py)、[integrations/test_snfs_example.py](../integrations/test_snfs_example.py)

```sh
python3.12 -m integrations.snfs_example --prefix-root "$PREFIX_ROOT" --directory "$FRESH_EXPERIMENT_DIRECTORY" --cpu 2 --seconds 60
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "2535301200456458802993406410751",
    "specialForm": "2^101-1"
  },
  "parameters": {
    "cpu": 2,
    "threads": 1,
    "nice": 19,
    "seconds": 60,
    "polynomialDegree": 5,
    "polynomialSelection": "explicit special-polynomial import; search disabled",
    "specialQSide": "rational",
    "sievingProfile": "official params.c30",
    "slavesHostnames": "localhost"
  },
  "outputs": {
    "factors": [
      "341117531003194129",
      "7432339208719"
    ],
    "factorPrimality": [
      "prime",
      "prime"
    ],
    "polynomials": {
      "f": "2*x^5-1",
      "g": "x-1048576"
    },
    "polynomialRoot": "1048576",
    "stagesObserved": [
      "Imported explicit2*x^5-1 and x-2^20; automatic GNFS polynomial search skipped",
      "factor base and free relations",
      "lattice sieving with rational special-q",
      "duplicate/singleton filtering and merging",
      "block Wiedemann",
      "characters and square root",
      "loopback HTTP workunit server shutdown"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "polynomialIdentityVerified": true,
    "commonRootVerified": true,
    "primality": "Deterministic seven-base Miller-Rabin on both factors below2^64",
    "cleanupComplete": true
  }
}
```

Input is intentionally special-form2^101-1; no applicability to arbitrary original432digit N is asserted This is SNFS using an explicitly constructed small-coefficient polynomial, not an automatic search for hidden special structure The small input uses officialc30 sieving defaults plus explicitly documented degree/import/rational-q changes; no tuned large-input claim 4GiB cap is per-process address space; whole-group simultaneous RSS was not sampled Standalone bounded controller owns its temporary child group and is not intended as an NDJSON nested benchmark adapter

来源：[原始来源1](https://github.com/cado-nfs/cado-nfs/tree/2acb184f417f8629946a0ca2db36dbdbd1741d11)、[原始来源2](https://github.com/cado-nfs/cado-nfs/blob/2acb184f417f8629946a0ca2db36dbdbd1741d11/README)、[原始来源3](https://github.com/cado-nfs/cado-nfs/blob/2acb184f417f8629946a0ca2db36dbdbd1741d11/parameters/factor/parameters.F9)


## lenstra-pomerance

Lenstra-Pomerance随机分解

尚未完成此论文/上游方法的忠实执行；没有用其他分解器或无关玩具替代。

**当前未复现。** The rigorous randomized class-group algorithm has no complete author program located in the checked original sources. Running ordinary QS/ECM would not reproduce it.

来源：[原始来源1](https://math.dartmouth.edu/~carlp/PDF/paper85.pdf)


## fermat

Fermat接近平方差

仅需N即可搜索；因子是否接近是效率条件而非必需泄露输入。没有发现因子只能说预算内未找到。

### Fermat: close odd factors above binary64 exact range

Synthetic small integer; one proper split, with no claim that both parts are prime or that performance scales.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024442`；CPU秒：`0.023410`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/fermat.py](../algorithms/fermat.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case fermat-close --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1000000016000000063"
  },
  "parameters": {
    "max_steps": 4
  },
  "outputs": {
    "factor": "1000000007",
    "cofactor": "1000000009",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

来源：[原始来源1](https://cacr.uwaterloo.ca/hac/about/chap3.pdf)、[原始来源2](https://arxiv.org/pdf/2611.10202)


## pollard-p-minus-1

Pollard p−1

p−1光滑性是未知的有利条件；无需题目额外披露p。教学stage1与完整B1/B2分别计时，素数幂和gcd=N情况保留。

### Pollard p-1: stage-one smoothness

Synthetic modulus with a smooth p-1; stage one only, not a general success guarantee.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024282`；CPU秒：`0.023304`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/pminus1.py](../algorithms/pminus1.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case pminus1-smooth --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "98843"
  },
  "parameters": {
    "b1": 32,
    "bases": [
      2,
      3,
      5
    ]
  },
  "outputs": {
    "factor": "97",
    "cofactor": "1019",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

### gmp-pminus1

GMP-ECM actual small-factor acceptance; stage 1

状态：`completed`；独立验证：`True`。外层墙钟秒：`未记录`；CPU秒：`未记录`。计时范围：Backend acceptance run, not the original-N performance table; missing measurements remain null。

源码：[benchmarks/worker.py](../benchmarks/worker.py)

```sh
printf "%s\n" "$N" | "$ECM_BIN" -pm1 -x0 2 -c 1 25 0
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "10807"
  },
  "parameters": {
    "arguments": [
      "-pm1",
      "-x0",
      "2",
      "-c",
      "1",
      "25",
      "0"
    ],
    "stageObserved": 1
  },
  "outputs": {
    "factors": [
      "101",
      "107"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "primality": "not claimed by this export"
  }
}
```

Original acceptance did not record wall/CPU. Actual original-N measurements are linked separately.

上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。

### gmp-pminus1-stage2

GMP-ECM actual small-factor acceptance; stage 2

状态：`completed`；独立验证：`True`。外层墙钟秒：`未记录`；CPU秒：`未记录`。计时范围：Backend acceptance run, not the original-N performance table; missing measurements remain null。

源码：[benchmarks/worker.py](../benchmarks/worker.py)

```sh
printf "%s\n" "$N" | "$ECM_BIN" -pm1 -x0 2 -c 1 10 100
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "8051"
  },
  "parameters": {
    "arguments": [
      "-pm1",
      "-x0",
      "2",
      "-c",
      "1",
      "10",
      "100"
    ],
    "stageObserved": 2
  },
  "outputs": {
    "factors": [
      "83",
      "97"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "primality": "not claimed by this export"
  }
}
```

Original acceptance did not record wall/CPU. Actual original-N measurements are linked separately.

上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。

来源：[原始来源1](https://cacr.uwaterloo.ca/hac/about/chap3.pdf)、[原始来源2](https://people.csail.mit.edu/rivest/pubs/RS01.pdf)、[原始来源3](https://github.com/sethtroisi/gmp-ecm/tree/8ea5e214fdf2f0ddf9415141b8dc039ed6f5874e)


## williams-p-plus-1

Williams p+1

只给N也可尝试；Lucas参数与阶条件影响成功。本轮已有GMP-ECM7.0.6小例验收，不把其他输入的成功当成本题完成。

### gmp-pplus1

GMP-ECM actual small-factor acceptance; stage 1

状态：`completed`；独立验证：`True`。外层墙钟秒：`未记录`；CPU秒：`未记录`。计时范围：Backend acceptance run, not the original-N performance table; missing measurements remain null。

源码：[benchmarks/worker.py](../benchmarks/worker.py)

```sh
printf "%s\n" "$N" | "$ECM_BIN" -pp1 -x0 3 -c 1 10 0
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "8051"
  },
  "parameters": {
    "arguments": [
      "-pp1",
      "-x0",
      "3",
      "-c",
      "1",
      "10",
      "0"
    ],
    "stageObserved": 1
  },
  "outputs": {
    "factors": [
      "83",
      "97"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "primality": "not claimed by this export"
  }
}
```

Original acceptance did not record wall/CPU. Actual original-N measurements are linked separately.

上述源码是仓库中的复跑适配入口；本例原始验收直接调用对应上游CLI，未把适配器源码登记为当时的执行源码。

来源：[原始来源1](https://people.csail.mit.edu/rivest/pubs/RS01.pdf)、[原始来源2](https://members.loria.fr/PZimmermann/records/Pplus1.html)、[原始来源3](https://github.com/sethtroisi/gmp-ecm/tree/8ea5e214fdf2f0ddf9415141b8dc039ed6f5874e)


## batch-gcd

共享素因子的两两/批量GCD

原题仅一个N。重复N、N²等人为派生的整模共享不能提供新因子；不得把多模数信息混入单N比较。

### Pair gcd: shared-factor collection

Synthetic multiple-modulus collection including an exact duplicate; shared information is supplied, not inferred from a lone N. No prime status is claimed.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024540`；CPU秒：`0.023444`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/structured.py](../algorithms/structured.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case pair-gcd --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "moduli": [
      "11413",
      "12827",
      "17947",
      "20711",
      "11413"
    ]
  },
  "parameters": {},
  "outputs": {
    "rows": [
      {
        "modulus": "11413",
        "factor": "101",
        "cofactor": "113",
        "status": "factor-found",
        "shared_gcd": "11413",
        "duplicate_count": 1
      },
      {
        "modulus": "12827",
        "factor": "101",
        "cofactor": "127",
        "status": "factor-found",
        "shared_gcd": "101",
        "duplicate_count": 0
      },
      {
        "modulus": "17947",
        "factor": null,
        "cofactor": null,
        "status": "no-shared-factor",
        "shared_gcd": "1",
        "duplicate_count": 0
      },
      {
        "modulus": "20711",
        "factor": null,
        "cofactor": null,
        "status": "no-shared-factor",
        "shared_gcd": "1",
        "duplicate_count": 0
      },
      {
        "modulus": "11413",
        "factor": "101",
        "cofactor": "113",
        "status": "factor-found",
        "shared_gcd": "11413",
        "duplicate_count": 1
      }
    ]
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "direct_pairwise_gcd_and_all_products",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed"
  }
}
```

### Batch gcd: shared-factor collection

Synthetic multiple-modulus collection including an exact duplicate; shared information is supplied, not inferred from a lone N. No prime status is claimed.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024129`；CPU秒：`0.023226`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/structured.py](../algorithms/structured.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case batch-gcd --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "moduli": [
      "11413",
      "12827",
      "17947",
      "20711",
      "11413"
    ]
  },
  "parameters": {},
  "outputs": {
    "rows": [
      {
        "modulus": "11413",
        "factor": "101",
        "cofactor": "113",
        "status": "factor-found",
        "shared_gcd": "11413",
        "duplicate_count": 1
      },
      {
        "modulus": "12827",
        "factor": "101",
        "cofactor": "127",
        "status": "factor-found",
        "shared_gcd": "101",
        "duplicate_count": 0
      },
      {
        "modulus": "17947",
        "factor": null,
        "cofactor": null,
        "status": "no-shared-factor",
        "shared_gcd": "1",
        "duplicate_count": 0
      },
      {
        "modulus": "20711",
        "factor": null,
        "cofactor": null,
        "status": "no-shared-factor",
        "shared_gcd": "1",
        "duplicate_count": 0
      },
      {
        "modulus": "11413",
        "factor": "101",
        "cofactor": "113",
        "status": "factor-found",
        "shared_gcd": "11413",
        "duplicate_count": 1
      }
    ]
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "direct_pairwise_gcd_and_all_products",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed"
  }
}
```

来源：[原始来源1](https://factorable.net/weakkeys12.extended.pdf)、[原始来源2](https://factorable.net/resources.html)


## coppersmith

Coppersmith：已知模N的一元小根

真正构造HG/May格、FLINT LLL、精确整数根；不是枚举根区间。需方程及小根模型，仅N不够。

### 模N一元小根：Sage官方三次示例

Genuine HG/May univariate scaled lattice and FLINT LLL, exact polynomial root extraction and equation checks; finite parameters, no general guarantee or 2018 claim. Optional SymPy1.14.0/python-flint0.9.0.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.130559`；CPU秒：`0.128821`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/coppersmith.py](../algorithms/coppersmith.py)、[algorithms/coppersmith_practices.py](../algorithms/coppersmith_practices.py)、[algorithms/coppersmith-requirements.txt](../algorithms/coppersmith-requirements.txt)

```sh
python3.12 -m practices --case coppersmith-modn --seconds 5.0 --budget 1000000 --json --plugin algorithms.coppersmith_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "10001",
    "coefficients": [
      "-222",
      "5000",
      "10",
      "1"
    ],
    "X": "10",
    "beta": "1"
  },
  "parameters": {
    "max_polynomials": 2
  },
  "outputs": {
    "roots": [
      "4"
    ],
    "gcds": [
      "10001"
    ],
    "statistics": {
      "degree": 3,
      "dimension": 9,
      "m": 3,
      "t": 0,
      "beta": "1",
      "epsilon": "1/8",
      "X": "10",
      "sympy_version": "1.14.0",
      "lll_delta": "3/4",
      "basis_sha256": "a1dd1e0a03ee830b789f7a3a005d7fdd31060248cd9fdd480d3ad4d5cd318e62",
      "python_flint_version": "0.9.0",
      "flint_version": "3.6.0",
      "unimodular_transformation_verified": true,
      "lll_seconds": 9.895907714962959e-05,
      "wall_seconds": 0.00039829208981245756,
      "row_certificates": [
        {
          "row": 0,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "-1971557136",
            "-8880888",
            "177607759",
            "18161816",
            "-3960396",
            "-800080",
            "-40004",
            "0",
            "0"
          ],
          "accepted_roots": [
            "4"
          ]
        },
        {
          "row": 1,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "42437323308",
            "91139113",
            "-1822792261",
            "-181878186",
            "-3960396",
            "-800080",
            "-40004",
            "0",
            "0"
          ],
          "accepted_roots": [
            "4"
          ]
        }
      ],
      "work_units": 102,
      "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
    },
    "sourceUrls": [
      "https://doi.org/10.1007/3-540-68339-9_14",
      "https://doi.org/10.1007/BFb0024458",
      "https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html",
      "https://python-flint.readthedocs.io/en/latest/fmpz_mat.html"
    ],
    "dependencyVersions": {
      "sympy": "1.14.0",
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    },
    "outputMeaning": "verified small modular roots; modulus-N roots need not factor N"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nonempty_verified_roots",
        "passed": true
      },
      {
        "name": "strict_root_bound",
        "passed": true
      },
      {
        "name": "original_equation_or_divisor",
        "passed": true
      },
      {
        "name": "reported_gcds_exact",
        "passed": true
      },
      {
        "name": "unimodular_transform",
        "passed": true
      }
    ]
  }
}
```

来源：[原始来源1](https://cr.yp.to/bib/2001/coppersmith.pdf)、[原始来源2](https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html)


## coppersmith-unknown-factor

Coppersmith/Howgrave-Graham/May：未知因子模数

未知因子beta模型，精确验证LLL变换和gcd阈值；beta和根界按案例给定，不把模因子界写成模N界。

### 未知因子模数的一元小根

Genuine HG/May univariate scaled lattice and FLINT LLL, exact polynomial root extraction and equation checks; finite parameters, no general guarantee or 2018 claim. Optional SymPy1.14.0/python-flint0.9.0. Target divisor must be >=sqrt(N); balanced alone is insufficient.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.133688`；CPU秒：`0.128122`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/coppersmith.py](../algorithms/coppersmith.py)、[algorithms/coppersmith_practices.py](../algorithms/coppersmith_practices.py)、[algorithms/coppersmith-requirements.txt](../algorithms/coppersmith-requirements.txt)

```sh
python3.12 -m practices --case coppersmith-unknown-divisor --seconds 5.0 --budget 1000000 --json --plugin algorithms.coppersmith_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1000000016000000063",
    "coefficients": [
      "999999992",
      "1"
    ],
    "X": "64",
    "beta": "1/2"
  },
  "parameters": {
    "max_polynomials": 2
  },
  "outputs": {
    "roots": [
      "17"
    ],
    "gcds": [
      "1000000009"
    ],
    "statistics": {
      "degree": 1,
      "dimension": 8,
      "m": 4,
      "t": 4,
      "beta": "1/2",
      "epsilon": "1/16",
      "X": "64",
      "sympy_version": "1.14.0",
      "lll_delta": "3/4",
      "basis_sha256": "11ba5e86f007d86db4236da846d38fbb766c4becec7a2966f6319031894bd569",
      "python_flint_version": "0.9.0",
      "flint_version": "3.6.0",
      "unimodular_transformation_verified": true,
      "lll_seconds": 0.004872084013186395,
      "wall_seconds": 0.005151749937795103,
      "row_certificates": [
        {
          "row": 0,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "16581374867349000",
            "-6242399933479425",
            "978434985930120",
            "-81727998367741",
            "3836999887576",
            "-95999995395",
            "999999896",
            "1"
          ],
          "accepted_roots": [
            "17"
          ]
        },
        {
          "row": 1,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "-812487364271850375",
            "289296219750726825",
            "-41700913911257355",
            "3026236875696229",
            "-106284991551317",
            "866999657787",
            "47000007655",
            "-1000000073"
          ],
          "accepted_roots": [
            "17"
          ]
        }
      ],
      "work_units": 67,
      "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
    },
    "sourceUrls": [
      "https://doi.org/10.1007/3-540-68339-9_14",
      "https://doi.org/10.1007/BFb0024458",
      "https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html",
      "https://python-flint.readthedocs.io/en/latest/fmpz_mat.html"
    ],
    "dependencyVersions": {
      "sympy": "1.14.0",
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    },
    "outputMeaning": "verified small modular roots; modulus-N roots need not factor N"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nonempty_verified_roots",
        "passed": true
      },
      {
        "name": "strict_root_bound",
        "passed": true
      },
      {
        "name": "original_equation_or_divisor",
        "passed": true
      },
      {
        "name": "reported_gcds_exact",
        "passed": true
      },
      {
        "name": "unimodular_transform",
        "passed": true
      }
    ]
  }
}
```

来源：[原始来源1](https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html)、[原始来源2](https://cic.iacr.org/p/1/1/28/pdf)


## partial-prime-bits

已知p或q的一段连续高位/低位

高位/低位已知部分分别归约到真实未知因子小根。原题未提供这些连续位，不可从N凭空构造泄露。

### 连续因子高位→一元未知因子格

Genuine HG/May univariate scaled lattice and FLINT LLL, exact polynomial root extraction and equation checks; finite parameters, no general guarantee or 2018 claim. Optional SymPy1.14.0/python-flint0.9.0. Explicit contiguous high bits, not scattered bits.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.129522`；CPU秒：`0.128101`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/coppersmith.py](../algorithms/coppersmith.py)、[algorithms/coppersmith_practices.py](../algorithms/coppersmith_practices.py)、[algorithms/coppersmith-requirements.txt](../algorithms/coppersmith-requirements.txt)

```sh
python3.12 -m practices --case partial-prime-high --seconds 5.0 --budget 1000000 --json --plugin algorithms.coppersmith_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1000000016000000063",
    "leak": "high",
    "high": "3906250",
    "unknownBits": "8"
  },
  "parameters": {
    "max_polynomials": 2
  },
  "outputs": {
    "factor": "1000000009",
    "cofactor": "1000000007",
    "statistics": {
      "degree": 1,
      "dimension": 8,
      "m": 4,
      "t": 4,
      "beta": "1/2",
      "epsilon": "1/16",
      "X": "256",
      "sympy_version": "1.14.0",
      "lll_delta": "3/4",
      "basis_sha256": "933b3d67aef9716d05d5dbedb88fabc815988046f7bc21585b576818f87457c6",
      "python_flint_version": "0.9.0",
      "flint_version": "3.6.0",
      "unimodular_transformation_verified": true,
      "lll_seconds": 0.00013066700194031,
      "wall_seconds": 0.0004087919369339943,
      "row_certificates": [
        {
          "row": 0,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "250047000000000",
            "-190511999749953",
            "60290999809488",
            "-10143999939709",
            "956999989856",
            "-47999999043",
            "999999952",
            "1"
          ],
          "accepted_roots": [
            "9"
          ]
        },
        {
          "row": 1,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "-11752208984247039",
            "8704016972244783",
            "-2643164984199411",
            "416476995562595",
            "-34834999300637",
            "1298999936685",
            "1000003087",
            "-1000000063"
          ],
          "accepted_roots": [
            "9"
          ]
        }
      ],
      "work_units": 67,
      "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
    },
    "primeStatus": "not-claimed",
    "sourceUrls": [
      "https://doi.org/10.1007/3-540-68339-9_14",
      "https://doi.org/10.1007/BFb0024458",
      "https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html",
      "https://python-flint.readthedocs.io/en/latest/fmpz_mat.html"
    ],
    "dependencyVersions": {
      "sympy": "1.14.0",
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    }
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      },
      {
        "name": "provided_high_bits",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

### 连续因子低位→monic未知因子格

Genuine HG/May univariate scaled lattice and FLINT LLL, exact polynomial root extraction and equation checks; finite parameters, no general guarantee or 2018 claim. Optional SymPy1.14.0/python-flint0.9.0. N must be odd so 2^k is invertible mod N.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.128225`；CPU秒：`0.126486`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/coppersmith.py](../algorithms/coppersmith.py)、[algorithms/coppersmith_practices.py](../algorithms/coppersmith_practices.py)、[algorithms/coppersmith-requirements.txt](../algorithms/coppersmith-requirements.txt)

```sh
python3.12 -m practices --case partial-prime-low --seconds 5.0 --budget 1000000 --json --plugin algorithms.coppersmith_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1000000016000000063",
    "leak": "low",
    "low": "10144265",
    "knownBits": "24",
    "X": "64"
  },
  "parameters": {
    "max_polynomials": 2
  },
  "outputs": {
    "factor": "1000000009",
    "cofactor": "1000000007",
    "statistics": {
      "degree": 1,
      "dimension": 8,
      "m": 4,
      "t": 4,
      "beta": "1/2",
      "epsilon": "1/16",
      "X": "64",
      "sympy_version": "1.14.0",
      "lll_delta": "3/4",
      "basis_sha256": "7b698a94495ee935fa0c3064e431f0bae63e3bf34adc310e4465fe01b51062f5",
      "python_flint_version": "0.9.0",
      "flint_version": "3.6.0",
      "unimodular_transformation_verified": true,
      "lll_seconds": 0.00031866610515862703,
      "wall_seconds": 0.0006790830520913005,
      "row_certificates": [
        {
          "row": 0,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "651788819099877747745358510",
            "15892711800056445085274",
            "-251407697123742580466951",
            "1824349386729943777007",
            "30917153303791218046",
            "-3524311234697806084",
            "52730474624359751",
            "-93013215014841"
          ],
          "accepted_roots": [
            "59"
          ]
        },
        {
          "row": 1,
          "hg_norm_sufficient": true,
          "integer_polynomial": [
            "-1119107215582767535698764849",
            "49399342137042811337214682",
            "166203829985128634677513",
            "-15760405179870449807544",
            "71808057576153790219",
            "-2357869999005165619",
            "27549566029165879",
            "207488175435643"
          ],
          "accepted_roots": [
            "59"
          ]
        }
      ],
      "work_units": 63,
      "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
    },
    "primeStatus": "not-claimed",
    "sourceUrls": [
      "https://doi.org/10.1007/3-540-68339-9_14",
      "https://doi.org/10.1007/BFb0024458",
      "https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html",
      "https://python-flint.readthedocs.io/en/latest/fmpz_mat.html"
    ],
    "dependencyVersions": {
      "sympy": "1.14.0",
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    }
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      },
      {
        "name": "provided_low_bits",
        "passed": true
      },
      {
        "name": "provided_high_part_bound",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

来源：[原始来源1](https://cic.iacr.org/p/1/1/28/pdf)、[原始来源2](https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html)


## partial-private-exponent

部分私钥d的低位泄露

明确小e=3、连续d低位：枚举k<e、二次同余2-adic提升，再执行未知因子Coppersmith；不覆盖任意e或随机散布d位。

### 小e连续d低位：2-adic提升再接因子小根

Genuine HG/May univariate scaled lattice and FLINT LLL, exact polynomial root extraction and equation checks; finite parameters, no general guarantee or 2018 claim. Optional SymPy1.14.0/python-flint0.9.0. Explicit small-e, phi(N) convention, contiguous LSB and factor-size subcase; not general partial-d/Boneh–Durfee.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.132407`；CPU秒：`0.130650`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/coppersmith.py](../algorithms/coppersmith.py)、[algorithms/coppersmith_practices.py](../algorithms/coppersmith_practices.py)、[algorithms/coppersmith-requirements.txt](../algorithms/coppersmith-requirements.txt)

```sh
python3.12 -m practices --case partial-d-low-small-e --seconds 5.0 --budget 1000000 --json --plugin algorithms.coppersmith_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1000000104000000679",
    "leak": "private-low",
    "e": "3",
    "dLow": "21547",
    "knownBits": "20",
    "factorBits": "30"
  },
  "parameters": {
    "max_polynomials": 1
  },
  "outputs": {
    "factor": "1000000097",
    "cofactor": "1000000007",
    "statistics": {
      "lifting_nodes": 418,
      "attempts": [
        {
          "k": "1",
          "factor_low_candidate": "436417",
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "1/2",
            "epsilon": "1/16",
            "X": "1024",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "2e6624dffb611335bab9673b6cdafda3a2a58ca13dcfa573b50781532dd4ff75",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.0006348749157041311,
            "wall_seconds": 0.0008497079834342003,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "111418052307002138976494607334886",
                  "507009578690155041114719690255",
                  "330770512035157707684898946",
                  "-189658541874519842156534",
                  "25547876370836760070",
                  "556304993812613157",
                  "-51583401893643",
                  "23297863557"
                ],
                "accepted_roots": []
              }
            ],
            "work_units": 204,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "factor_returned": null
        },
        {
          "k": "1",
          "factor_low_candidate": "960705",
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "1/2",
            "epsilon": "1/16",
            "X": "1024",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "f33e773bbf61e69de503ef51a8f99fef3f0716cd2bcb649e54c3ec3a982252f6",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.00027774996124207973,
            "wall_seconds": 0.0004184999270364642,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "269559034970707622919606958590180",
                  "556341186859426712385293475401",
                  "121168136048179625738919326",
                  "-16485659952975288678119",
                  "2543202734512248368",
                  "92685569287535111",
                  "-382026683457371",
                  "322374089001"
                ],
                "accepted_roots": []
              }
            ],
            "work_units": 264,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "factor_returned": null
        },
        {
          "k": "1",
          "factor_low_candidate": "421223",
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "1/2",
            "epsilon": "1/16",
            "X": "1024",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "b5259b22e630c800a3e212958a0aff8580767e2ce7abba278ff6e0798a028333",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.00022795796394348145,
            "wall_seconds": 0.00036025000736117363,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "326366948247925955163955172336007",
                  "-198522107910748304999713427765",
                  "-436372475416742000952203010",
                  "113077979625931893405929",
                  "372573432918075465759",
                  "2287935038341743",
                  "150330675392474",
                  "-532172700465"
                ],
                "accepted_roots": []
              }
            ],
            "work_units": 324,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "factor_returned": null
        },
        {
          "k": "1",
          "factor_low_candidate": "945511",
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "1/2",
            "epsilon": "1/16",
            "X": "1024",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "20bf9786caf8c3fb749c0be56a72d333e6d5753c5f625d30d28889dcefea4227",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.0005088750040158629,
            "wall_seconds": 0.0006295830244198442,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "198846100327604711426248673170489",
                  "-675937250891847063168754034239",
                  "-367129274677486972949934317",
                  "-396244360286403408501163",
                  "218835932435867446697",
                  "487000916923498283",
                  "139377770697438",
                  "275349332198"
                ],
                "accepted_roots": []
              }
            ],
            "work_units": 384,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "factor_returned": null
        },
        {
          "k": "2",
          "factor_low_candidate": "182881",
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "1/2",
            "epsilon": "1/16",
            "X": "1024",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "cf9f2081f66597a3ffabc02002ed833ffa681f02759c94491cfc7d17d2ae026a",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.00018320803064852953,
            "wall_seconds": 0.0003238749923184514,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "-80331551225430034008552432605538",
                  "140647075843873256898405495676",
                  "-369324558027853439998751695",
                  "581358077796576922936604",
                  "49500773293513021225",
                  "-224788181161476125",
                  "-78053293129598",
                  "-37772706704"
                ],
                "accepted_roots": []
              }
            ],
            "work_units": 719,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "factor_returned": null
        },
        {
          "k": "2",
          "factor_low_candidate": "707169",
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "1/2",
            "epsilon": "1/16",
            "X": "1024",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "98e69a9a24ed9d3ce3e9d1495fc275bcc536a2c571606d1f55c3b9140ec10ce5",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.000502333976328373,
            "wall_seconds": 0.0006276669446378946,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "-83321600677506769744347704193749",
                  "-141803353985098050477398568706",
                  "31310019287167127255565139",
                  "78505168302065198643309",
                  "-30467865287894489021",
                  "188083637702850386",
                  "-126858049435178",
                  "132217009524"
                ],
                "accepted_roots": [
                  "953"
                ]
              }
            ],
            "work_units": 780,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "factor_returned": "1000000097"
        }
      ],
      "subcase": "small e; phi(N) convention; contiguous d LSBs; factor-size bound"
    },
    "primeStatus": "not-claimed",
    "sourceUrls": [
      "https://doi.org/10.1007/3-540-68339-9_14",
      "https://doi.org/10.1007/BFb0024458",
      "https://doc.sagemath.org/html/en/reference/polynomial_rings/sage/rings/polynomial/polynomial_modn_dense_ntl.html",
      "https://python-flint.readthedocs.io/en/latest/fmpz_mat.html",
      "https://theory.stanford.edu/~dabo/abstracts/bits_of_d.html"
    ],
    "dependencyVersions": {
      "sympy": "1.14.0",
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    }
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      },
      {
        "name": "inverse_exists",
        "passed": true
      },
      {
        "name": "provided_private_lsb",
        "passed": true
      },
      {
        "name": "provided_factor_size_bound",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

来源：[原始来源1](https://crypto.stanford.edu/~dabo/papers/bits_of_d.ps)、[原始来源2](https://cic.iacr.org/p/1/1/28/pdf)、[原始来源3](https://crypto.stanford.edu/~dabo/papers/RSA-survey.pdf)


## random-private-bits

随机私钥比特：分支剪枝恢复

作者HS09代码固定包与NTL版本，255bit合成模数、五字段请求半数已知位。输出掩码/固定seed/终端整除验证补丁，不复现27%边界性能。原题没有该泄露。

### HS09 author implementation: five-field random-bit reconstruction

Author HS09 five-field reconstruction, synthetic damaged key; 50% mask, not a test of the 27% threshold

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.035790`；CPU秒：`0.005179`。计时范围：C++ subprocess spawn/run/reap; excludes build, fixture creation, Python imports and independent Python mask/primality validation。

源码：[integrations/hs09.py](../integrations/hs09.py)

```sh
python3.12 -m integrations.hs09 --binary "$HS09_PREFIX/rsa-fixed" --work-dir "$EXPERIMENT_DIR/hs09-run" --cpu 3 --seconds 10 --output "$EXPERIMENT_DIR/hs09.json"
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "57896044618658097711785492504343953899242261795684735710927136105699223797919",
    "e": "17",
    "leaks": {
      "p": {
        "mask": "162461137377602647842773072416394769235",
        "value": "162461137377602647842773072416394769235"
      },
      "q": {
        "mask": "174384085943807404458980399757141928622",
        "value": "174384085943807404458980399757141928480"
      },
      "d": {
        "mask": "30701594886071167473466508806432058435883642169774601058623099911015180677277",
        "value": "29344573382979610371101021900817364688268726786778871696026334841377406455953"
      },
      "dp1": {
        "mask": "116133805479002105714944656802274895431",
        "value": "109464205991135302976573661790891164225"
      },
      "dq1": {
        "mask": "42269697217111445403258775604096778634",
        "value": "17342437015448515826084587287626449152"
      }
    }
  },
  "parameters": {
    "knownFraction": 0.5,
    "ntlSeed": "1",
    "panicWidth": 100000,
    "memoryMiB": 4096,
    "cpu": 3,
    "seconds": 10.0
  },
  "outputs": {
    "factors": [
      "170141183460469231731687303715884105727",
      "340282366920938463463374607431768211297"
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "knownBitsMatch": true,
    "rigorousPrimeCheck": true,
    "leakFields": [
      "d",
      "dp1",
      "dq1",
      "p",
      "q"
    ],
    "knownBitCount": 381,
    "privateFieldBitCount": 763,
    "terminalSelectionUses": "candidate p divides public N; not equality with the hidden fixture p"
  }
}
```

Full fixture is available only to generate masked test input and validate. Only masked bits constrain search. No runtime/security-threshold extrapolation.

来源：[原始来源1](https://eprint.iacr.org/2008/510)、[原始来源2](https://cseweb.ucsd.edu/~nadiah/papers/rsa-recovery/rsa-presentation-crypto.pdf)、[原始来源3](https://cic.iacr.org/p/1/1/28/pdf)


## wiener

Wiener小私钥连分数

原题没有e。不能人为挑选e并把攻击新造的密钥算成原题分解；小d是成功条件。

### Wiener: balanced RSA and a small private exponent

Synthetic balanced two-prime RSA with d=5 in the sufficient small-d range; only N,e are sent to the splitter.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024445`；CPU秒：`0.023515`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/structured.py](../algorithms/structured.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case wiener-small-d --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1022117",
    "e": "816077"
  },
  "parameters": {},
  "outputs": {
    "factor": "1009",
    "cofactor": "1013",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

来源：[原始来源1](https://crypto.stanford.edu/~dabo/papers/RSA-survey.pdf)


## boneh-durfee

Boneh–Durfee小私钥格攻击

u=xy+1线性化、x/y shifts、FLINT LLL、resultant和精确phi/因子校验。有限维成功不构成0.292界的普遍保证，原题没有e。

### Boneh–Durfee/Herrmann–May：11维格与resultant

Actual HM shifts, u=xy+1 quotient linearization, FLINT LLL, pairwise resultants and exact phi/factor checks. Balanced RSA phi(N) convention; finite synthetic instance, not a claim of .292 coverage or superiority to Wiener. The original HM asymptotic analysis has a 2025 correction.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.150978`；CPU秒：`0.149239`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/coppersmith.py](../algorithms/coppersmith.py)、[algorithms/coppersmith_practices.py](../algorithms/coppersmith_practices.py)、[algorithms/coppersmith-requirements.txt](../algorithms/coppersmith-requirements.txt)、[algorithms/boneh_durfee.py](../algorithms/boneh_durfee.py)

```sh
python3.12 -m practices --case boneh-durfee-hm --seconds 5.0 --budget 1000000 --json --plugin algorithms.coppersmith_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1000000016000000063",
    "e": "248469097932315241",
    "X": "131072",
    "Y": "1073741824"
  },
  "parameters": {
    "m": 3,
    "t": 1
  },
  "outputs": {
    "factor": "1000000009",
    "cofactor": "1000000007",
    "statistics": {
      "m": 3,
      "t": 1,
      "X": "131072",
      "Y": "1073741824",
      "U": "140737488355329",
      "rows": 11,
      "columns": 11,
      "unimodular_transformation_verified": true,
      "sympy_version": "1.14.0",
      "python_flint_version": "0.9.0",
      "flint_version": "3.6.0",
      "pairs": [
        {
          "rows": [
            0,
            1
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            0,
            2
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            0,
            3
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            0,
            4
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            0,
            5
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            1,
            2
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            1,
            3
          ],
          "nonzero_resultant": false
        },
        {
          "rows": [
            1,
            4
          ],
          "nonzero_resultant": false
        },
        {
          "rows": [
            1,
            5
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            2,
            3
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            2,
            4
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            2,
            5
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            3,
            4
          ],
          "nonzero_resultant": false
        },
        {
          "rows": [
            3,
            5
          ],
          "nonzero_resultant": true
        },
        {
          "rows": [
            4,
            5
          ],
          "nonzero_resultant": true
        }
      ],
      "hg_norm_sufficient": [
        false,
        false,
        false,
        false,
        false,
        false
      ],
      "scope": "finite HM/BD modular lattice; resultant independence is heuristic; no .292 coverage claim",
      "x_root": "19882",
      "y_root": "-1000000008",
      "recovered_d": "40009",
      "recovered_phi": "1000000014000000048",
      "selected_rows": [
        4,
        5
      ],
      "wall_seconds": 0.020149166928604245
    },
    "primeStatus": "not-claimed",
    "dependencyVersions": {
      "sympy": "1.14.0",
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    },
    "sourceUrls": [
      "https://cs.stanford.edu/people/dabo/pubs/abstracts/lowRSAexp.html",
      "https://www.cits.ruhr-uni-bochum.de/imperia/md/content/may/paper/pkc10_rsa_unraveled.pdf",
      "https://www.nature.com/articles/s41598-025-10019-9"
    ]
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      },
      {
        "name": "distinct_prime_model",
        "passed": true
      },
      {
        "name": "phi_key_equation",
        "passed": true
      },
      {
        "name": "half_sum_relation",
        "passed": true
      },
      {
        "name": "public_root_bounds",
        "passed": true
      },
      {
        "name": "independent_d_inverse",
        "passed": true
      },
      {
        "name": "real_LLL_transform",
        "passed": true
      },
      {
        "name": "exact_nonzero_resultant",
        "passed": true
      }
    ]
  }
}
```

来源：[原始来源1](https://crypto.stanford.edu/~dabo/papers/lowRSAexp.ps)、[原始来源2](https://staff.emu.edu.tr/alexanderchefranov/Documents/CMSE491/Fall2019/BonehIEEETIT2000%20Cryptanalysis%20of%20RSA.pdf)

### 有限参数探测（含未找到因子的结果）

以下单独保留参数探测，不并入成功案例计数；相同算法在一个有限参数组下返回空值，不证明所有参数均失败。

| m / t | 格维数 | 实际返回因子 | 外层墙钟秒 | 结论 |
|---|---:|---|---:|---|
| 2 / 1 | 7 | None | 0.141419 | no-factor-returned |
| 3 / 1 | 11 | 1000000009 | 0.147610 | proper-factor |
| 2 / 1 | 7 | 1000000009 | 0.142380 | proper-factor |

完整N/e/X/Y、源码指纹、限时和格验证标志见实践JSON的parameterExploration。


## roca

ROCA等素数构造漏洞

自造44bit结构数，M30030、65537生成子群的实际阶12；枚举群剩余后真正调用未知因子格恢复。不是Infineon真密钥或生产ROCA优化攻击。

### ROCA-style小primorial：群指纹后真实格恢复

Synthetic 44-bit N, two 22-bit primes p=kM+g^a modM, M=30030. Enumerates the actual 12-element subgroup and runs genuine unknown-divisor HG/May LLL; no a/p/q hints or root-interval brute force. X uses the stated p,q<2sqrt(N) fixture condition. Requires an interpreter with optional SymPy1.14.0/python-flint0.9.0. This is not an Infineon 512/2048-bit key, optimized M' search, or the official ROCA implementation; tiny-group membership does not establish provenance.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.130671`；CPU秒：`0.128645`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/roca_toy.py](../algorithms/roca_toy.py)、[algorithms/roca_practices.py](../algorithms/roca_practices.py)、[algorithms/coppersmith.py](../algorithms/coppersmith.py)

```sh
python3.12 -m practices --case roca-small-primorial --seconds 5.0 --budget 1000000 --json --plugin algorithms.roca_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "10333826672731",
    "M": "30030",
    "g": "65537",
    "X": "216"
  },
  "parameters": {
    "beta": "49/100",
    "max_order": 60,
    "max_candidates": 60,
    "max_polynomials": 1
  },
  "outputs": {
    "factor": "3008477",
    "cofactor": "3434903",
    "primeStatus": "not-claimed-by-search",
    "statistics": {
      "fingerprint": {
        "matches": true,
        "residue": "9571",
        "order": 12,
        "exponent": 8,
        "groupResidues": [
          "1",
          "5477",
          "27589",
          "24023",
          "12541",
          "8447",
          "18019",
          "11483",
          "9571",
          "18017",
          "529",
          "14453"
        ],
        "qualification": "necessary membership for this toy structure only; not an Infineon provenance test or a factorization"
      },
      "attempts": [
        {
          "exponentCandidate": 0,
          "residue": "1",
          "monicPolynomial": [
            "6018258231082",
            "1"
          ],
          "roots": [],
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "49/100",
            "epsilon": "49/800",
            "X": "216",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "a2f945ca2f7d5f8544f641e9e3626d46f0fb7bb24f1799646ea8f78bc0c5ec14",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.00023429200518876314,
            "wall_seconds": 0.0005348329432308674,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "-896820029414775448871697",
                  "-2798338013403917377672",
                  "7692760014529252297",
                  "-107471608804516821",
                  "-116878232049959",
                  "165158795453",
                  "4362242269",
                  "24955342"
                ],
                "accepted_roots": []
              }
            ],
            "work_units": 72,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "acceptedFactor": null
        },
        {
          "exponentCandidate": 1,
          "residue": "5477",
          "monicPolynomial": [
            "7427072296955",
            "1"
          ],
          "roots": [
            "100"
          ],
          "lattice": {
            "degree": 1,
            "dimension": 8,
            "m": 4,
            "t": 4,
            "beta": "49/100",
            "epsilon": "49/800",
            "X": "216",
            "sympy_version": "1.14.0",
            "lll_delta": "3/4",
            "basis_sha256": "458262616d980ab810b0d5b12b67f7f9f41de6905c81ca5a841ef0f1bd2b3691",
            "python_flint_version": "0.9.0",
            "flint_version": "3.6.0",
            "unimodular_transformation_verified": true,
            "lll_seconds": 0.00012154097203165293,
            "wall_seconds": 0.00029975001234561205,
            "row_certificates": [
              {
                "row": 0,
                "hg_norm_sufficient": true,
                "integer_polynomial": [
                  "1019649864047000000",
                  "5533292018053590000",
                  "-313241166385035900",
                  "7352413407078453",
                  "-91867320041475",
                  "644848153425",
                  "-2411475125",
                  "3753750"
                ],
                "accepted_roots": [
                  "100"
                ]
              }
            ],
            "work_units": 135,
            "completion_claim": "finite lattice attempt; every returned root verified; no claim all roots found"
          },
          "acceptedFactor": "3008477"
        }
      ],
      "actualLllCalls": 2,
      "searchOrder": "ascending subgroup exponents from zero; no exponent hint",
      "rootIntervalEnumerated": false,
      "expectedFactorSupplied": false,
      "model": "small-primorial ROCA-style structure; not optimized official ROCA",
      "recoveredQuotient": "100"
    },
    "dependencyVersions": {
      "sympy": "1.14.0",
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    },
    "sourceUrls": [
      "https://crocs.fi.muni.cz/_media/public/papers/nemec_roca_ccs17_preprint.pdf"
    ],
    "sourceScope": "authors' preprint sections 2.1/2.2/2.3.2/2.5.2; independently written toy code, not the official ROCA implementation"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "exact_nontrivial_product",
        "passed": true
      },
      {
        "name": "toy_subgroup_order_recomputed",
        "passed": true
      },
      {
        "name": "modulus_fingerprint",
        "passed": true
      },
      {
        "name": "both_recovered_factors_have_toy_form",
        "passed": true
      },
      {
        "name": "original_polynomial_and_root_bound",
        "passed": true
      },
      {
        "name": "divisor_size_condition",
        "passed": true
      },
      {
        "name": "actual_lll_recovery",
        "passed": true
      },
      {
        "name": "unimodular_lll_transforms",
        "passed": true
      },
      {
        "name": "root_present_in_reduced_polynomial_certificate",
        "passed": true
      },
      {
        "name": "no_exponent_hint_or_root_enumeration",
        "passed": true
      },
      {
        "name": "both_tiny_factors_prime_by_exhaustive_division",
        "passed": true
      }
    ],
    "factorizationComplete": true,
    "primeCertification": "independent exhaustive trial division of each <=24-bit output; not a primality assertion by the search"
  }
}
```

来源：[原始来源1](https://crocs.fi.muni.cz/public/papers/rsa_ccs17)、[原始来源2](https://crocs.fi.muni.cz/_media/public/papers/nemec_roca_ccs17_preprint.pdf)


## crt-signature-gcd

CRT签名分量泄露/故障后的GCD

原题无e、消息或签名泄露。此信息能改变难度模型，不可伪造后混入单N实验。

### CRT signature component: nontrivial gcd

Synthetic signature correct modulo one prime only; extra signature/message/exponent data are required. A fully correct signature would give gcd=N.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024511`；CPU秒：`0.023501`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/structured.py](../algorithms/structured.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case crt-signature-component --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "11413",
    "e": "17",
    "message": "42",
    "signatureComponent": "46"
  },
  "parameters": {},
  "outputs": {
    "factor": "101",
    "cofactor": "113",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

来源：[原始来源1](https://nsucrypto.nsu.ru/archive/)


## rsa-message-recovery

无需分解的RSA明文恢复

无回绕整数根、同消息广播CRT+根、同模互素指数Bezout，分别回验。输出是消息，不能当作原题因子分解。

### RSA message: integer root without wraparound

Unpadded synthetic message with m^e<N; message recovery only, with no factors output.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024167`；CPU秒：`0.023069`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/rsa_messages.py](../algorithms/rsa_messages.py)、[algorithms/perfect_power.py](../algorithms/perfect_power.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case rsa-exact-root --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1000000016000000063",
    "e": "3",
    "ciphertext": "1881365963625"
  },
  "parameters": {},
  "outputs": {
    "message": "12345",
    "outputIsFactorization": false
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "known_synthetic_message",
        "passed": true
      },
      {
        "name": "exact_encryption_equations",
        "passed": true
      },
      {
        "name": "not_a_factorization",
        "passed": true
      }
    ],
    "outputIsFactorization": false
  }
}
```

### RSA message: broadcast CRT and exact root

The same unpadded synthetic message, three coprime moduli, and m^3 below their product; no modulus is factored.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024337`；CPU秒：`0.023279`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/rsa_messages.py](../algorithms/rsa_messages.py)、[algorithms/perfect_power.py](../algorithms/perfect_power.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case rsa-broadcast --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "moduli": [
      "11413",
      "13589",
      "14279"
    ],
    "e": "3",
    "ciphertexts": [
      "10345",
      "7573",
      "7341"
    ]
  },
  "parameters": {},
  "outputs": {
    "message": "1234",
    "outputIsFactorization": false
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "known_synthetic_message",
        "passed": true
      },
      {
        "name": "exact_encryption_equations",
        "passed": true
      },
      {
        "name": "not_a_factorization",
        "passed": true
      }
    ],
    "outputIsFactorization": false
  }
}
```

### RSA message: coprime-exponent Bezout recovery

Same unpadded synthetic message and modulus, coprime exponents, invertible ciphertexts. This is message recovery, not factoring.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.023985`；CPU秒：`0.023056`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/rsa_messages.py](../algorithms/rsa_messages.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case rsa-common-modulus --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "11413",
    "e1": "11",
    "e2": "17",
    "c1": "4447",
    "c2": "8065"
  },
  "parameters": {},
  "outputs": {
    "message": "42",
    "outputIsFactorization": false
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "known_synthetic_message",
        "passed": true
      },
      {
        "name": "exact_encryption_equations",
        "passed": true
      },
      {
        "name": "not_a_factorization",
        "passed": true
      }
    ],
    "outputIsFactorization": false
  }
}
```

来源：[原始来源1](https://crypto.stanford.edu/~dabo/papers/RSA-survey.pdf)、[原始来源2](https://cr.yp.to/bib/2001/coppersmith.pdf)


## totient-reduction

完整d/φ(N)到分解的标准归约

原题无这些群阶/私钥信息，也不承诺两个不同素数的pq模型。φ的二次方程仅该模型；一般已知φ也可作为阶倍数输入，但需要明确完全幂等预处理。不能从N!隐藏指数长度。

### Known phi: two-prime quadratic equation

Synthetic distinct-prime pq with phi supplied. The quadratic formula assumes this model, not arbitrary multi-prime N.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024178`；CPU秒：`0.023195`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/structured.py](../algorithms/structured.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case known-phi --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "12091",
    "phi": "11872"
  },
  "parameters": {},
  "outputs": {
    "factor": "107",
    "cofactor": "113",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

### Supplied lambda multiple: repeated squaring

Synthetic modulus with a valid group-exponent multiple supplied; the routine does not compute that information from N.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024139`；CPU秒：`0.023160`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/structured.py](../algorithms/structured.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case known-order-multiple --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "10403",
    "multiple": "5100"
  },
  "parameters": {
    "attempts": 32
  },
  "outputs": {
    "factor": "103",
    "cofactor": "101",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

### Known e,d: use ed-1 as a lambda multiple

Synthetic known full private exponent. ed-1 is a supplied multiple of lambda, not asserted to equal phi.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.024719`；CPU秒：`0.023621`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/structured.py](../algorithms/structured.py)、[practices/cases.py](../practices/cases.py)

```sh
python3.12 -m practices --case known-private-exponent --seconds 5.0 --budget 1000000 --json
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "3233",
    "e": "17",
    "d": "2753"
  },
  "parameters": {
    "attempts": 32
  },
  "outputs": {
    "factor": "53",
    "cofactor": "61",
    "primeStatus": "not-claimed"
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial",
        "passed": true
      },
      {
        "name": "exact_divisibility",
        "passed": true
      },
      {
        "name": "exact_product",
        "passed": true
      }
    ],
    "primeStatus": "not-claimed",
    "factorizationComplete": false
  }
}
```

来源：[原始来源1](https://cacr.uwaterloo.ca/hac/about/chap3.pdf)、[原始来源2](https://cic.iacr.org/p/1/1/28/pdf)


## cogentic-randomized

Cogentic随机L[1/3]

尚未完成此论文/上游方法的忠实执行；没有用其他分解器或无关玩具替代。

**当前未复现。** Checked official directory contains README and paper.pdf, but no released solver, benchmark implementation or Lean project. README says Lean material will be released; theory claims are not treated as an executed algorithm.

来源：[原始来源1](https://github.com/google-research/google-research/tree/ff7ba34ff3028a22bd7ff3b7a89b6fdcc306b690/cogentic_research_papers/integer_factorization)


## cogentic-deterministic

Cogentic确定性亚指数

尚未完成此论文/上游方法的忠实执行；没有用其他分解器或无关玩具替代。

**当前未复现。** Checked official directory contains README and paper.pdf, but no released solver, benchmark implementation or Lean project. README says Lean material will be released; theory claims are not treated as an executed algorithm.

来源：[原始来源1](https://github.com/google-research/google-research/tree/ff7ba34ff3028a22bd7ff3b7a89b6fdcc306b690/cogentic_research_papers/deterministic_factoring_l34)


## fan-factories

Fan Factories

尚未完成此论文/上游方法的忠实执行；没有用其他分解器或无关玩具替代。

**当前未复现。** Original paper states on actual PDF pages13-14 that a fan factory has not been implemented. Full details/Lean source point to an unavailable full version. Multiple ordinary CADO runs are not a fan factory.

来源：[原始来源1](https://storage.googleapis.com/deepmind-media/papers/Fan_Factories_Multiple_Number_Fields_in_Factorization_Factories_and_Batch_NFS.pdf)


## shor

Shor与容错算术优化

Order-finding phase-estimation mechanism plus exact classical CF/LCM/gcd postprocessing; no quantum hardware

### Shor actual statevector phase estimation, N=15

Actual noiseless joint-state evolution: H, controlled modular permutations, inverse QFT, measured control register, continued fractions and gcd. Dense simulation stores2^(counting+target) amplitudes; default b-bit input uses3b simulated qubits and2^(3b) amplitudes

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.140508`；CPU秒：`0.140504`。计时范围：Local Mac single-thread dense classical statevector plus CF/LCM/gcd, with tracemalloc enabled; not quantum hardware time。

源码：[algorithms/quantum_toy.py](../algorithms/quantum_toy.py)、[tests/test_quantum_toy.py](../tests/test_quantum_toy.py)

```sh
python3.12 -m algorithms.quantum_toy 15 --base 2 --seed 0 --shots 8
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "15",
    "base": "2"
  },
  "parameters": {
    "base": "2",
    "seed": 0,
    "shots": 8,
    "max_qubits": 18
  },
  "outputs": {
    "factors": [
      "3",
      "5"
    ],
    "verifiedPeriodMultiple": "4",
    "quantumCircuit": {
      "counting_qubits": 8,
      "target_qubits": 4,
      "total_qubits": 12,
      "amplitudes": "4096",
      "gates": {
        "hadamard": 16,
        "controlled_modular_multiply": 8,
        "controlled_phase": 28,
        "swap": 4
      },
      "measurements": [
        {
          "measurement": "192",
          "denominator_candidates": [
            "4"
          ],
          "verified_period_multiple": "4"
        }
      ],
      "largest_probabilities": [
        {
          "measurement": "0",
          "probability": 0.25
        },
        {
          "measurement": "64",
          "probability": 0.25
        },
        {
          "measurement": "128",
          "probability": 0.25
        },
        {
          "measurement": "192",
          "probability": 0.25
        },
        {
          "measurement": "1",
          "probability": 0.0
        },
        {
          "measurement": "2",
          "probability": 0.0
        },
        {
          "measurement": "3",
          "probability": 0.0
        },
        {
          "measurement": "4",
          "probability": 0.0
        }
      ],
      "work_units": 102401
    }
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "periodMultipleVerified": true,
    "stateNorm": 0.9999999999999976,
    "primality": "All returned factors are below8 and prime by exact trial division"
  }
}
```

Dense simulation stores2^(counting+target) amplitudes; default b-bit input uses3b simulated qubits and2^(3b) amplitudes Default cap18qubits, absolute cap20; original1434bit N would need4302qubits in this representation and was not run Complex floating-point amplitudes approximate a noiseless circuit; integer modular arithmetic and returned factors are exact Controlled modular multiplication is an ideal reversible permutation, not an elementary fault-tolerant arithmetic circuit; gate counts are not hardware resource estimates No classical exhaustive order finder or precomputed periodic probability distribution is used; shots can legitimately fail Timings include tracemalloc instrumentation and are not quantum speed measurements

### Shor actual statevector phase estimation, N=21

Actual noiseless joint-state evolution: H, controlled modular permutations, inverse QFT, measured control register, continued fractions and gcd. Dense simulation stores2^(counting+target) amplitudes; default b-bit input uses3b simulated qubits and2^(3b) amplitudes

状态：`completed`；独立验证：`True`。外层墙钟秒：`1.581349`；CPU秒：`1.581158`。计时范围：Local Mac single-thread dense classical statevector plus CF/LCM/gcd, with tracemalloc enabled; not quantum hardware time。

源码：[algorithms/quantum_toy.py](../algorithms/quantum_toy.py)、[tests/test_quantum_toy.py](../tests/test_quantum_toy.py)

```sh
python3.12 -m algorithms.quantum_toy 21 --base 2 --seed 0 --shots 8
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "21",
    "base": "2"
  },
  "parameters": {
    "base": "2",
    "seed": 0,
    "shots": 8,
    "max_qubits": 18
  },
  "outputs": {
    "factors": [
      "7",
      "3"
    ],
    "verifiedPeriodMultiple": "6",
    "quantumCircuit": {
      "counting_qubits": 10,
      "target_qubits": 5,
      "total_qubits": 15,
      "amplitudes": "32768",
      "gates": {
        "hadamard": 20,
        "controlled_modular_multiply": 10,
        "controlled_phase": 45,
        "swap": 5
      },
      "measurements": [
        {
          "measurement": "852",
          "denominator_candidates": [
            "5",
            "6"
          ],
          "verified_period_multiple": "6"
        }
      ],
      "largest_probabilities": [
        {
          "measurement": "0",
          "probability": 0.16666793823242185
        },
        {
          "measurement": "512",
          "probability": 0.16666793823242185
        },
        {
          "measurement": "341",
          "probability": 0.11398712783323173
        },
        {
          "measurement": "853",
          "probability": 0.11398712783323173
        },
        {
          "measurement": "171",
          "probability": 0.1139871278332317
        },
        {
          "measurement": "683",
          "probability": 0.1139871278332317
        },
        {
          "measurement": "170",
          "probability": 0.0284973746466341
        },
        {
          "measurement": "682",
          "probability": 0.0284973746466341
        }
      ],
      "work_units": 1097729
    }
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "periodMultipleVerified": true,
    "stateNorm": 0.9999999999999964,
    "primality": "All returned factors are below8 and prime by exact trial division"
  }
}
```

Dense simulation stores2^(counting+target) amplitudes; default b-bit input uses3b simulated qubits and2^(3b) amplitudes Default cap18qubits, absolute cap20; original1434bit N would need4302qubits in this representation and was not run Complex floating-point amplitudes approximate a noiseless circuit; integer modular arithmetic and returned factors are exact Controlled modular multiplication is an ideal reversible permutation, not an elementary fault-tolerant arithmetic circuit; gate counts are not hardware resource estimates No classical exhaustive order finder or precomputed periodic probability distribution is used; shots can legitimately fail Timings include tracemalloc instrumentation and are not quantum speed measurements

来源：[原始来源1](https://arxiv.org/abs/quant-ph/9508027v2)


## regev

Regev及Streaming Regev

研究者公开的Qiskit实现之有限规模Gaussian变体：保持该实现的Grover–Rudolph制备、完整Häner模算术/QFT、真实测量type1及LLL后处理；只覆盖CPU后端、单线程和显式种子配置。不是Regev原论文作者的官方源码，也不是量子硬件或渐近定理的完整复现。

### 研究者公开Qiskit实现：Regev Gaussian CPU小例N=15

研究者公开的Qiskit实现之有限规模Gaussian变体：保持该实现的Grover–Rudolph制备、完整Häner模算术/QFT、真实测量type1及LLL后处理；只覆盖CPU后端、单线程和显式种子配置。不是Regev原论文作者的官方源码，也不是量子硬件或渐近定理的完整复现。

状态：`completed`；独立验证：`True`。外层墙钟秒：`24.474881`；CPU秒：`24.373662`。计时范围：Successful second bounded worker call, including interpreter/imports, circuit/transpile/simulation, author LLL and reap; excludes environment installation and earlier failed cold attempt。

源码：[integrations/regev_example.py](../integrations/regev_example.py)、[integrations/regev_cpu_driver.py](../integrations/regev_cpu_driver.py)、[integrations/regev-requirements.txt](../integrations/regev-requirements.txt)、[integrations/regev-source.json](../integrations/regev-source.json)、[integrations/test_regev_example.py](../integrations/test_regev_example.py)

```sh
python3.12 -m venv "$REGEV_VENV"
"$REGEV_VENV/bin/python" -m pip install --only-binary=:all: -r integrations/regev-requirements.txt
python3.12 -m integrations.regev_example --python "$REGEV_VENV/bin/python" --upstream "$REGEV_SOURCE" --directory "$FRESH_EXPERIMENT_DIRECTORY" --cache-directory "$REGEV_MPL_CACHE" --cpu 2 --seconds 30
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "15",
    "observed_b_i": [
      "2",
      "7"
    ],
    "observed_a_i": [
      "4",
      "49"
    ],
    "observed_a_i_mod_n": [
      "4",
      "4"
    ],
    "basisSelection": "Implementation selects primes coprime toN and squares them; these are observed internally selected bases, not expected factor hints"
  },
  "parameters": {
    "shots": 32,
    "combinations": 8,
    "d_ceil": true,
    "qd_ceil": true,
    "gaussian_initialization": true,
    "grover_rudolph_gate": true,
    "measure_output_register": true,
    "R_variant": "authors empirical small-R",
    "classical_test_type": 1,
    "random_seed": "1",
    "numpy_seed": "1",
    "seed_simulator": "1",
    "seed_transpiler": "1",
    "backendOverrides": {
      "device": "CPU",
      "method": "statevector",
      "precision": "double",
      "max_parallel_threads": 1,
      "max_parallel_experiments": 1,
      "max_parallel_shots": 1,
      "max_memory_mb": 2048,
      "blocking_enable": false
    }
  },
  "outputs": {
    "factors": [
      "3",
      "5"
    ],
    "latticeVector": [
      "1",
      "-1"
    ],
    "nontrivialSquareRootOfOne": "11",
    "quantumCircuit": {
      "qubits": 17,
      "classical_bits": 12,
      "original_gate_count": 19,
      "original_depth": 5,
      "transpiled_gate_count": 13045,
      "transpiled_depth": 9866,
      "transpiled_operations": {
        "ccx": 6352,
        "cx": 3264,
        "x": 3071,
        "u3": 156,
        "u": 114,
        "cswap": 32,
        "ry": 16,
        "cp": 12,
        "measure": 12,
        "h": 8,
        "cry": 4,
        "swap": 4,
        "barrier": 3
      },
      "transpile_wall_seconds": 2.3203610498458147,
      "simulation_wall_seconds": 5.744164817035198,
      "simulator_success": true,
      "backend_metadata": {
        "time_taken": 5.498618703,
        "num_bind_params": 1,
        "parallel_state_update": 1,
        "parallel_shots": 1,
        "required_memory_mb": 2,
        "input_qubit_map": [
          [
            16,
            16
          ],
          [
            15,
            15
          ],
          [
            14,
            14
          ],
          [
            13,
            13
          ],
          [
            0,
            0
          ],
          [
            1,
            1
          ],
          [
            2,
            2
          ],
          [
            3,
            3
          ],
          [
            4,
            4
          ],
          [
            5,
            5
          ],
          [
            6,
            6
          ],
          [
            7,
            7
          ],
          [
            8,
            8
          ],
          [
            9,
            9
          ],
          [
            10,
            10
          ],
          [
            11,
            11
          ],
          [
            12,
            12
          ]
        ],
        "method": "statevector",
        "device": "CPU",
        "num_qubits": 17,
        "sample_measure_time": 0.000628674,
        "active_input_qubits": [
          0,
          1,
          2,
          3,
          4,
          5,
          6,
          7,
          8,
          9,
          10,
          11,
          12,
          13,
          14,
          15,
          16
        ],
        "num_clbits": 12,
        "remapped_qubits": false,
        "runtime_parameter_bind": false,
        "max_memory_mb": 2048,
        "noise": "ideal",
        "measure_sampling": true,
        "batched_shots_optimization": false,
        "fusion": {
          "applied": true,
          "time_taken": 0.127636552,
          "cost_factor": 1.8,
          "parallelization": 1,
          "max_fused_qubits": 5,
          "method": "unitary",
          "threshold": 14,
          "enabled": true
        }
      }
    },
    "quantumDistinctMeasurements": 28,
    "quantumMeasuredVectors": [
      [
        [
          6,
          6
        ],
        "0110 0110",
        1
      ],
      [
        [
          0,
          8
        ],
        "0000 1000",
        1
      ],
      [
        [
          4,
          8
        ],
        "0100 1000",
        1
      ],
      [
        [
          8,
          4
        ],
        "1000 0100",
        1
      ],
      [
        [
          12,
          2
        ],
        "1100 0010",
        1
      ],
      [
        [
          2,
          10
        ],
        "0010 1010",
        1
      ],
      [
        [
          6,
          0
        ],
        "0110 0000",
        1
      ],
      [
        [
          4,
          12
        ],
        "0100 1100",
        1
      ],
      [
        [
          12,
          3
        ],
        "1100 0011",
        1
      ],
      [
        [
          4,
          0
        ],
        "0100 0000",
        1
      ],
      [
        [
          13,
          4
        ],
        "1101 0100",
        1
      ],
      [
        [
          6,
          10
        ],
        "0110 1010",
        1
      ],
      [
        [
          4,
          2
        ],
        "0100 0010",
        1
      ],
      [
        [
          0,
          0
        ],
        "0000 0000",
        1
      ],
      [
        [
          10,
          4
        ],
        "1010 0100",
        1
      ],
      [
        [
          3,
          12
        ],
        "0011 1100",
        1
      ],
      [
        [
          6,
          8
        ],
        "0110 1000",
        1
      ],
      [
        [
          8,
          12
        ],
        "1000 1100",
        1
      ],
      [
        [
          11,
          10
        ],
        "1011 1010",
        1
      ],
      [
        [
          8,
          6
        ],
        "1000 0110",
        1
      ],
      [
        [
          4,
          6
        ],
        "0100 0110",
        1
      ],
      [
        [
          12,
          4
        ],
        "1100 0100",
        1
      ],
      [
        [
          8,
          14
        ],
        "1000 1110",
        1
      ],
      [
        [
          6,
          11
        ],
        "0110 1011",
        1
      ],
      [
        [
          0,
          12
        ],
        "0000 1100",
        2
      ],
      [
        [
          0,
          6
        ],
        "0000 0110",
        2
      ],
      [
        [
          0,
          10
        ],
        "0000 1010",
        2
      ],
      [
        [
          4,
          4
        ],
        "0100 0100",
        2
      ]
    ]
  },
  "validation": {
    "passed": true,
    "exactProduct": true,
    "basisB": [
      "2",
      "7"
    ],
    "basisA": [
      "4",
      "49"
    ],
    "basisAModN": [
      "4",
      "4"
    ],
    "baseGcds": [
      "1",
      "1"
    ],
    "squaredBaseGcds": [
      "1",
      "1"
    ],
    "nontrivialSquareRootOfOne": "11",
    "squareRootSquaredModN": "1",
    "gcdMinus": "5",
    "gcdPlus": "3",
    "latticeVector": [
      "1",
      "-1"
    ],
    "quantumType1Samples": true,
    "returnedSmallPrimesVerified": true,
    "primality": "3 and5 verified independently by exact trial division",
    "simulatorDevice": "CPU",
    "simulatorMethod": "statevector",
    "parallelStateUpdate": 1,
    "parallelShots": 1
  }
}
```

首次冷启动在30秒硬墙钟处超时，16.154CPU秒，RSS370.8MB，全部保留；第二次暖例24.475秒只是该次运行，不是两次合计。两次运行的墙钟和已回收CPU成本另按算术求和。N15本来经典易分；基础选择会跳过3/5等非单位，但返回因子由真实量子采样后的LLL向量[1,-1]产生，不由这一步返回。实际合法b_i=[2,7]，a_i=[4,49]，各gcd为1；见证11² mod15=1，gcd(11−1,15)=5、gcd(11+1,15)=3均独立核验。使用该实现的empirical smallR=3，不能据小例宣称一般输入理论性能或量子优势。字体缓存、依赖安装与硬件平台影响开销。

#### 各次尝试与累计成本

| 尝试 | 状态 | 墙钟秒 | 进程树CPU秒 | 阶段 |
|---|---|---:|---:|---|
| regev-cpu-N15-attempt1 | timeout | 30.026414 | 16.154309 | cold invocation; only Matplotlib font-cache message observed; finer algorithm stage not flushed |
| regev-cpu-N15-attempt2 | completed | 24.474881 | 24.373662 | 17qubit Gaussian circuit, transpile13045gates, real32shots, type1LLL, exactgcd recovery |

各次墙钟区间求和`54.501295`秒，进程树CPU求和`40.527971`秒；这不是一次完整连续总时钟，不含安装与两次间隔。成功案例上方计时只对应成功的那次尝试。

来源：[原始来源1](https://github.com/Wlitkopa/regev-quantum-algorithm/tree/2b500c4e0aaa61db0d4d90b1429b8149f2289fd4)、[原始来源2](https://arxiv.org/abs/2308.06572)


## gpu-nfs

AI辅助GPU NFS

尚未完成此论文/上游方法的忠实执行；没有用其他分解器或无关玩具替代。

**当前未复现。** Official Cognition CADO fork is available, but its GPU path requires CUDA>=12.4, NCCL/MPI and NVIDIA compute capability>=9.0. This branch used CPU-only bounded jobs and did not launch GPU work. CPU stubs cannot count as GPU acceleration. Root separately inspected Recall hardware: RTX2080Ti compute7.5/11264MiB and GTX TITANX compute5.2/12288MiB; both are below this fork's documented compute9.0 requirement. No GPU computation was launched.

来源：[原始来源1](https://github.com/cognition-research/cado-nfs-public/tree/60b0498049af500be42eae933bf3d57d05593b24)、[原始来源2](https://github.com/cognition-research/cado-nfs-public/tree/b5ca9c4fd3e331edc8978f93830f8de1e8dda70c)


## tensor-network-sieve

张量网络Schnorr sieving

尚未完成此论文/上游方法的忠实执行；没有用其他分解器或无关玩具替代。

**当前未复现。** The TN-Schnorr/TNSS paper references QuantumTEA/qtealeaves, but no complete author lattice-to-TTN/OPES/relation/GF2/gcd application was located. Data are available on request in the paper; a tensor library install would not reproduce factorization.

来源：[原始来源1](https://journals.aps.org/pra/abstract/10.1103/d9dl-ctt4)、[原始来源2](https://www.quantumtea.it/)、[原始来源3](https://zenodo.org/records/14883066)


## neural-factor-candidates

直接神经因子候选+小根收尾

尚未完成此论文/上游方法的忠实执行；没有用其他分解器或无关玩具替代。

**当前未复现。** No official trained checkpoint or complete training/inference code was located in the paper and checked Research/DeepMind repositories. The reported68bit experiment uses a12B model and109Ktraining steps; FP16 weights alone are about24GB, outside4GiB.

来源：[原始来源1](https://arxiv.org/abs/2611.10202)


## harvey-hittmeir

Harvey/Hittmeir指数五分之一确定性分解

Harvey–Hittmeir Prop3.3/Algorithms4.3 and4.1 finite main-search core: rank-2 Gauss vectors, full residue/interval giant steps, product tree and actual Bluestein convolution batch gcd. Explicit small parameters and publicly verified order condition. Not the complete Algorithm4.6 or an N^(1/5) complexity implementation.

**完整实现仍有缺口。** Full Algorithm4.6 remains unimplemented: Hit18 deterministic high-order-element construction/primality alternatives, general integers to prime/distinct-semiprime preprocessing, asymptotic parameter choice and the unspecified small-N cutoff N0. The finite core does not claim their bit-complexity bound; a None result is inconclusive.

### Harvey–Hittmeir有限主搜索：格与批量碰撞

Harvey–Hittmeir Prop3.3/Algorithms4.3 and4.1 finite main-search core: rank-2 Gauss vectors, full residue/interval giant steps, product tree and actual Bluestein convolution batch gcd. Explicit small parameters and publicly verified order condition. Not the complete Algorithm4.6 or an N^(1/5) complexity implementation.

状态：`completed`；独立验证：`True`。外层墙钟秒：`0.050479`；CPU秒：`0.048401`。计时范围：outer wall includes interpreter/imports, run, validation and reap; reaped direct-child user+system CPU; child interval excludes imports; no sampling profiler。

源码：[algorithms/harvey_hittmeir_core.py](../algorithms/harvey_hittmeir_core.py)、[algorithms/harvey_hittmeir_practices.py](../algorithms/harvey_hittmeir_practices.py)

```sh
python3.12 -m practices --case harvey-hittmeir-finite-core --seconds 5.0 --budget 1000000 --json --plugin algorithms.harvey_hittmeir_practices
```

实际输入、参数与输出：

```json
{
  "inputs": {
    "n": "1010707"
  },
  "parameters": {
    "m": 6,
    "m0": 30,
    "beta": 2
  },
  "outputs": {
    "factor": "101",
    "cofactor": "10007",
    "primeStatus": "not-claimed",
    "statistics": {
      "lambda": 2,
      "kappa": 5,
      "alpha": "497099",
      "order_lower_bound_publicly_verified": true,
      "baby_values": [
        "1",
        "497099",
        "672078",
        "102872",
        "847663"
      ],
      "short_vectors": 248,
      "short_vector_checks_passed": true,
      "lattice_samples": [
        {
          "sigma": "1",
          "sigma0": "1",
          "a": "0",
          "b": "6",
          "c": "0",
          "d": "180",
          "coordinate_bound_squared": "727709040"
        },
        {
          "sigma": "1",
          "sigma0": "2",
          "a": "0",
          "b": "6",
          "c": "0",
          "d": "720",
          "coordinate_bound_squared": "2910836160"
        },
        {
          "sigma": "1",
          "sigma0": "3",
          "a": "0",
          "b": "6",
          "c": "0",
          "d": "1620",
          "coordinate_bound_squared": "6549381360"
        },
        {
          "sigma": "1",
          "sigma0": "4",
          "a": "0",
          "b": "6",
          "c": "0",
          "d": "2880",
          "coordinate_bound_squared": "11643344640"
        },
        {
          "sigma": "1",
          "sigma0": "5",
          "a": "0",
          "b": "6",
          "c": "0",
          "d": "4500",
          "coordinate_bound_squared": "18192726000"
        },
        {
          "sigma": "1",
          "sigma0": "6",
          "a": "0",
          "b": "6",
          "c": "0",
          "d": "6480",
          "coordinate_bound_squared": "26197525440"
        }
      ],
      "full_modulus_matches": 17,
      "batch": {
        "called": true,
        "product_tree_degree": 231,
        "product_coefficients": [
          "383561",
          "360158",
          "281439",
          "634688",
          "683952",
          "973911",
          "692191",
          "686069",
          "326818",
          "595699",
          "842205",
          "479955",
          "804995",
          "206651",
          "731158",
          "968328",
          "48176",
          "701241",
          "5256",
          "400922",
          "531851",
          "980600",
          "797699",
          "112168",
          "278649",
          "36704",
          "858310",
          "682464",
          "260638",
          "255129",
          "770584",
          "382057",
          "542432",
          "295506",
          "748319",
          "95348",
          "73996",
          "222692",
          "337208",
          "100764",
          "225758",
          "877118",
          "113883",
          "440739",
          "655881",
          "217372",
          "274587",
          "890187",
          "805664",
          "12119",
          "282078",
          "597994",
          "654331",
          "1005680",
          "341025",
          "182536",
          "383936",
          "287515",
          "600094",
          "983908",
          "928382",
          "65465",
          "762965",
          "454719",
          "597435",
          "711529",
          "663861",
          "724723",
          "631273",
          "45556",
          "725853",
          "633354",
          "75981",
          "96786",
          "49263",
          "287149",
          "624518",
          "926201",
          "144917",
          "872438",
          "939739",
          "881873",
          "925294",
          "439169",
          "747665",
          "924050",
          "653813",
          "702627",
          "749411",
          "673856",
          "787494",
          "376988",
          "72446",
          "705044",
          "358115",
          "414558",
          "826035",
          "747885",
          "999098",
          "447552",
          "639810",
          "871686",
          "196655",
          "56142",
          "506373",
          "563748",
          "635584",
          "437296",
          "2729",
          "479332",
          "901012",
          "514901",
          "487289",
          "967117",
          "33876",
          "640021",
          "786227",
          "179637",
          "910967",
          "365013",
          "124452",
          "581635",
          "219791",
          "997165",
          "837144",
          "537833",
          "573971",
          "241037",
          "904267",
          "245797",
          "239468",
          "760906",
          "149114",
          "304810",
          "954038",
          "724043",
          "956260",
          "980709",
          "540002",
          "213851",
          "235286",
          "110686",
          "817091",
          "708736",
          "9583",
          "478972",
          "879891",
          "991664",
          "945126",
          "672241",
          "207569",
          "147868",
          "689260",
          "973994",
          "508189",
          "668343",
          "782878",
          "910728",
          "783719",
          "200748",
          "809301",
          "326421",
          "416897",
          "1003272",
          "181584",
          "909956",
          "368833",
          "207106",
          "255455",
          "244650",
          "344113",
          "60433",
          "474423",
          "443348",
          "844197",
          "838253",
          "585118",
          "51973",
          "591497",
          "912686",
          "601969",
          "67296",
          "762133",
          "957439",
          "138038",
          "105477",
          "642832",
          "12203",
          "509655",
          "895981",
          "545932",
          "217214",
          "354966",
          "563873",
          "235712",
          "241526",
          "778407",
          "435268",
          "67614",
          "334589",
          "102633",
          "537789",
          "579190",
          "817831",
          "729011",
          "978110",
          "478327",
          "265589",
          "251643",
          "441926",
          "735636",
          "803481",
          "1003831",
          "308730",
          "190426",
          "853997",
          "1003482",
          "234930",
          "941171",
          "346423",
          "738598",
          "647623",
          "520425",
          "657064",
          "167922",
          "541499",
          "178519",
          "314160",
          "891940",
          "315671",
          "150076",
          "1"
        ],
        "evaluation_points": [
          "1",
          "497099",
          "672078",
          "102872",
          "847663"
        ],
        "evaluations": [
          "173417",
          "617716",
          "359560",
          "234724",
          "396021"
        ],
        "gcds": [
          "101",
          "101",
          "101",
          "101",
          "101"
        ],
        "giant_values": [
          "4096",
          "4096",
          "4096",
          "4096",
          "4096",
          "4096",
          "6936",
          "13149",
          "15242",
          "15242",
          "19227",
          "19227",
          "19227",
          "19227",
          "20095",
          "23015",
          "25127",
          "32357",
          "47203",
          "66536",
          "81321",
          "85066",
          "90532",
          "90532",
          "90532",
          "90532",
          "90532",
          "90532",
          "120310",
          "120854",
          "132607",
          "132607",
          "147364",
          "151483",
          "156081",
          "160367",
          "163555",
          "163555",
          "182026",
          "188821",
          "188821",
          "188821",
          "188821",
          "211865",
          "211865",
          "211865",
          "240273",
          "240879",
          "241010",
          "246445",
          "249103",
          "249103",
          "255218",
          "255324",
          "256927",
          "263386",
          "266900",
          "273230",
          "273230",
          "273230",
          "276872",
          "277323",
          "277572",
          "277572",
          "277572",
          "284917",
          "296796",
          "297431",
          "297431",
          "297431",
          "308942",
          "308942",
          "308942",
          "313298",
          "321589",
          "329025",
          "329059",
          "329059",
          "333489",
          "336689",
          "339640",
          "341607",
          "358909",
          "358909",
          "368467",
          "368467",
          "368467",
          "392603",
          "392603",
          "392603",
          "392603",
          "392603",
          "392603",
          "394990",
          "394990",
          "420319",
          "420319",
          "420319",
          "420319",
          "426781",
          "437758",
          "441394",
          "454299",
          "460276",
          "477081",
          "477081",
          "485578",
          "494160",
          "519009",
          "519009",
          "520989",
          "520989",
          "520989",
          "523286",
          "523286",
          "523286",
          "540952",
          "540952",
          "549619",
          "549619",
          "549619",
          "553606",
          "553606",
          "553606",
          "553606",
          "553606",
          "559938",
          "559938",
          "559938",
          "565111",
          "591231",
          "591231",
          "596396",
          "599895",
          "603856",
          "603856",
          "604176",
          "610624",
          "610624",
          "610624",
          "610624",
          "610624",
          "610624",
          "611591",
          "616318",
          "616318",
          "619449",
          "625672",
          "626786",
          "626786",
          "626786",
          "626786",
          "626786",
          "626786",
          "631025",
          "642519",
          "646755",
          "647718",
          "647718",
          "647952",
          "647952",
          "661103",
          "689093",
          "698844",
          "698897",
          "708248",
          "708248",
          "708248",
          "710919",
          "716020",
          "717179",
          "719750",
          "719750",
          "724691",
          "732536",
          "732536",
          "732880",
          "739299",
          "739299",
          "739299",
          "739299",
          "739299",
          "739299",
          "750253",
          "775300",
          "776273",
          "776273",
          "777855",
          "784121",
          "786164",
          "786164",
          "787412",
          "792120",
          "792120",
          "792120",
          "792120",
          "800395",
          "807794",
          "807794",
          "807794",
          "809203",
          "837472",
          "839987",
          "840912",
          "851316",
          "857486",
          "867468",
          "870906",
          "879055",
          "879055",
          "891405",
          "900813",
          "904534",
          "910296",
          "912704",
          "912704",
          "920800",
          "943175",
          "944135",
          "956120",
          "956363",
          "959672",
          "959672",
          "965597",
          "965597",
          "965597",
          "990174",
          "990174",
          "990174",
          "1001092",
          "1001092"
        ],
        "bluestein_convolutions": 1,
        "whole_modulus_fallback": false,
        "collision_index": 0,
        "factor": "101"
      },
      "scope": "Prop3.3 + Algorithms4.3/4.1 finite core; full Algorithm4.6 omitted",
      "interval_starts": [
        "1",
        "2",
        "3",
        "4",
        "5",
        "6",
        "7",
        "8",
        "9",
        "10",
        "11",
        "12",
        "13",
        "14",
        "15",
        "16",
        "17",
        "18",
        "19",
        "20",
        "21",
        "22",
        "23",
        "24",
        "25",
        "26",
        "27",
        "28",
        "29",
        "30",
        "31",
        "33",
        "35",
        "37",
        "39",
        "41",
        "43",
        "45",
        "47",
        "49",
        "51",
        "53",
        "55",
        "57",
        "59",
        "61",
        "64",
        "67",
        "70",
        "73",
        "76",
        "79",
        "82",
        "85",
        "88",
        "91",
        "95",
        "99",
        "103",
        "107",
        "111",
        "115",
        "119",
        "123",
        "128",
        "133",
        "138",
        "143",
        "148",
        "153",
        "159",
        "165",
        "171",
        "177",
        "183",
        "190",
        "197",
        "204",
        "211",
        "219",
        "227",
        "235",
        "243",
        "252",
        "261",
        "270",
        "279",
        "289",
        "299",
        "309",
        "320",
        "331",
        "343",
        "355",
        "367",
        "380",
        "393",
        "407",
        "421",
        "436",
        "451",
        "467",
        "483",
        "500",
        "517",
        "535",
        "553",
        "572",
        "592",
        "612",
        "633",
        "655",
        "677",
        "700",
        "724",
        "749",
        "774",
        "800",
        "827",
        "855",
        "884",
        "914",
        "945",
        "977"
      ],
      "giant_count": 248,
      "giant_records_sha256": "5989147869dfb37d86bbeed105d198e7f3f8486cd879619d6cd45cf54b14d510",
      "path": "lattice + product-tree + Bluestein batch gcd",
      "factor": "101",
      "work_units": 2211
    },
    "sourceUrls": [
      "https://arxiv.org/html/2105.11105v1",
      "https://arxiv.org/abs/2010.05450",
      "https://python-flint.readthedocs.io/en/latest/fmpz_mod_poly.html"
    ],
    "dependencyVersions": {
      "python-flint": "0.9.0",
      "FLINT": "3.6.0"
    },
    "remainingGap": "Full Algorithm4.6 remains unimplemented: Hit18 deterministic high-order-element construction/primality alternatives, general integers to prime/distinct-semiprime preprocessing, asymptotic parameter choice and the unspecified small-N cutoff N0. The finite core does not claim their bit-complexity bound; a None result is inconclusive."
  },
  "validation": {
    "passed": true,
    "checks": [
      {
        "name": "nontrivial_exact_product",
        "passed": true
      },
      {
        "name": "prime_or_distinct_semiprime_fixture",
        "passed": true
      },
      {
        "name": "public_order_condition",
        "passed": true
      },
      {
        "name": "integer_lambda_bounds",
        "passed": true
      },
      {
        "name": "rank2_congruence_and_norm",
        "passed": true
      },
      {
        "name": "integer_interval_cover",
        "passed": true
      },
      {
        "name": "bulk_full_modulus_exclusion",
        "passed": true
      },
      {
        "name": "balanced_product_tree_matches_independent_product",
        "passed": true
      },
      {
        "name": "bluestein_matches_independent_horner",
        "passed": true
      },
      {
        "name": "batch_gcd_values",
        "passed": true
      },
      {
        "name": "actual_lattice_and_bulk_success_path",
        "passed": true
      }
    ],
    "primeCertification": "independent exhaustive division of the two tiny outputs only",
    "factorizationComplete": true,
    "scope": "finite core fixture; no full Algorithm4.6 claim"
  }
}
```

来源：[原始来源1](https://arxiv.org/html/2105.11105v1)、[原始来源2](https://arxiv.org/abs/2010.05450)、[原始来源3](https://python-flint.readthedocs.io/en/latest/fmpz_mod_poly.html)

### 核心路径的有限参数探测

各组使用不同小输入，只为检查实际走过的路径，不作算法排名，也不额外计入成功案例数。提前返回没有被标为完成批量碰撞。

| N | m / m0 / beta | 实际路径 | Gauss向量数 | 调用bulk | 因子 | 墙钟秒 |
|---|---|---|---:|---|---|---:|
| 1022117 | 6 / 8 / 11 | baby-gcd; no lattice/bulk claim | 0 | False | 1013 | 0.019201 |
| 1111 | 6 / 5 / 2 | full-modulus match; no bulk claim | 28 | False | 101 | 0.019358 |
| 100160063 | 6 / 20 / 5 | full-modulus match; no bulk claim | 278 | False | 10007 | 0.020078 |
| 1010707 | 6 / 30 / 2 | lattice + product-tree + Bluestein batch gcd | 248 | True | 101 | 0.043739 |

完整输入、5秒硬限与源码指纹保留在JSON的finiteCoreParameterProbes。
