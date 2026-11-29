# 成熟外部分解后端

本目录登记明确上游实现的版本、直接调用方式和适用边界；Python 教学实现仍在 `algorithms/`。`backends.json` 使用相对于工具安装前缀根目录的可执行文件路径，不包含个人目录、凭据或运行结果。执行主机必须实际检查二进制、SHA256、动态库和小样本，不能从登记表推断“已安装”。

本轮构建在独立项目的 `playground/tools/{src,build,prefix,logs}` 中进行，Linux 用户权限、不修改系统包或已有服务。每次编译最多两线程、低优先级；没有把下载的第三方源码或二进制复制进此仓库。各上游代码及其许可证应留在安装项目，不受本仓库 MIT 许可重新授权。

## 统一执行约定

- 以完整十进制字符串传入 N，避免 shell 表达式解析或浮点转换；通过参数数组启动子进程。
- 每次运行使用全新的工作目录；保留请求参数、实际输出参数、版本、二进制 SHA256、stdout、stderr 和退出码。
- 外层限制墙钟、内存、进程组和 CPU affinity。算法自己的筛时、曲线数、B1/B2 都不替代整进程限制。停止时回收所有子进程和临时作业服务。
- 只接受满足 `1 < d < N` 且 `N % d == 0` 的因子。递归时保留所有未解决余数，最后检查因子幂与余数乘积等于原 N。
- 工具的 prime/PRP 字样与独立素性证明分别记录。结果未完整分解时报告进展和剩余值，不计算完整分解的虚假速度比。
- 独立比较从原 N 开始；复用其他方法已发现因子、参数或中间状态的运行单独登记。

## GMP-ECM：ECM、p−1 与 p+1

固定的[贡献者镜像](https://github.com/sethtroisi/gmp-ecm/tree/8ea5e214fdf2f0ddf9415141b8dc039ed6f5874e) 自报 7.0.6；这不是对当前上游最新版本的声明。该源码的 `AUTHORS` 列出镜像维护者 Seth Troisi。主程序与库分别附带 GPL/LGPL 许可文件。

用 `ECM` 表示可执行文件的绝对路径，`N` 为十进制字符串：

```sh
printf '%s\n' "$N" | "$ECM" -sigma 6 -c 1 -one -maxmem 512 50000 5000000
printf '%s\n' "$N" | "$ECM" -pm1 -x0 2 -c 1 -one -maxmem 512 50000 5000000
printf '%s\n' "$N" | "$ECM" -pp1 -x0 3 -c 1 -one -maxmem 512 50000 5000000
```

上例显式设置两个阶段的界限。末参数为 0 时禁用第二阶段；省略它则由程序选择第二阶段界限。程序可能将请求的 B2 向适合其算法的值取整，应记录实际 `Using B1=…, B2=…` 行。固定曲线的 sigma 或 p±1 起点以保证可复算，不把无界自动重试混入短时测量。

普通输出中的 `Factor found in step 1: …` / `step 2: …` 是候选因子入口；出现“找到整个 N”时不能算进展。退出码包含因子及余数状态，成功发现因子也可为非零，不能简单以退出码 0 判成功。7.0.6 的可选 `Lchain_codes.dat` 缺失会提示回退到 PRAC；这与构建失败不同，需保留提示。

## YAFU：直接 SIQS

固定[官方 v3.1.9](https://github.com/bbuhrow/yafu/tree/v3.1.9)，采用 GMP、AVX2，关闭 AVX512。Makefile 对 `USE_NATIVE` 使用 `ifdef`：设置为 `0` 仍会开启 native 分支，需不传或传空值。该版本 driver 无条件包含 `ecm.h`，构建时应提供明确的 GMP-ECM 头及库路径。作者部分代码为 public-domain 声明，第三方组件的许可分别保留。

```sh
printf 'siqs(%s)\n' "$N" | "$YAFU" -threads 1 -siqsT 60 -seed 1
```

直接 `siqs(N)` 避开 `factor(N)` 的自动分解计划；`factor` 即使设置 `plan none` 仍可能做试除、ρ 等。SIQS 入口仍会检查奇偶、素性、平方和幂；小于 115 bit 的输入转给 tinyqs。因此 8051 只验证命令链，不能证明主 SIQS 路径。主路径验证应使用大于等于 115 bit 的自造已知乘积，并检查关系收集、线性代数、平方根阶段。

非 TTY 的 stdin 会使该版本进入批处理模式。仅把 `siqs(N)` 放在 argv、同时令 stdin 为 `/dev/null`，可能直接读到 EOF 并正常退出而没有分解；自动运行应按上例向 stdin 写入明确表达式。

v3.1.9 的实际源码 `cmdOptions.c` 用 `strtoull` 解析**一个 64 bit 无符号十进制种子**；`driver.c` 把 0 作为自动随机种子哨兵。旧 `docfile.txt` 所写的两个 32 bit 整数已过时。适配器要求 `1..2**64−1`，显式拒绝 0 与溢出，不截断位数。`session.log` 记录输入种子，`factor.log` 记录由其派生的 SIQS LCG 状态，两者不要求数值相同。固定种子也不使墙钟中断或多线程调度变成确定性行为。

初版冻结快照 `9b922d9` 曾传 `-seed 0,0`，上游读到 0 后实际自动随机；该次旧原题结果和日志保留为历史，不可标为实际固定种子 0 的可复现行。修复后需用新的明确代码版本与非零种子另跑，不覆盖历史结果。

`-siqsT` 只限制筛阶段；必须另加全作业超时。上游文档建议低于 105 位十进制数，432 位明显超出该测试范围。保留算法的拒绝、资源限制或初始化情况，不将其扩大成正常 SIQS 性能结论。

## CADO-NFS：实际 GNFS 流程

固定[官方 2.3.0 发布提交](https://github.com/cado-nfs/cado-nfs/tree/2acb184f417f8629946a0ca2db36dbdbd1741d11)，作为现有 GCC 9 / CMake 3.16 环境的兼容版本；并非最新版本。2026-11-28 核到的[当前 GitLab 源码](https://gitlab.com/cado-nfs/cado-nfs/-/tree/24c9ca89c08bff4e41e316f81e6b906e701d1532) 要求更高的 C++20 工具链、CMake 及 Python，本次未修改系统以满足它。

```sh
"$CADO" -t 1 --client-threads 1 --slaves 1 "$N" \
  server.address=127.0.0.1 server.whitelist=127.0.0.1 server.ssl=no \
  "workdir=$RUN_DIRECTORY"
```

GNFS 流程包含多项式选择、关系筛选、过滤、线性代数和平方根。运行时会临时启动 workunit HTTP 服务，必须显式仅绑定回环地址，作业结束后回收；这不是部署服务。小例也遵循相同限制。

2.3.0 的参数解析不支持在 N 后交错加入 `-t` 等 flag 后又继续追加 `key=value`；应按上例先放所有 flag，再放连续的 N 和 `key=value` 参数。

该版本默认参数按十进制位数或最接近的 5 的倍数匹配，参数集不覆盖 432 位数。原 N 的默认拒绝记为 `unsupported_input_size`，没有可比较的分解耗时。人为指定较小规模参数并不代表适合 432 位的 GNFS 配置。完整小样本成功时 stdout 最后一行是空格分隔的因子；仍需整除、素性及完整乘积的独立检查。

## 对接统一 benchmark runner

`python3 -m integrations.adapter --backend yafu-siqs --prefix-root "$PREFIX_ROOT"` 或 `--backend cado-nfs` 接收 runner 的一份 stdin JSON spec，输出 `benchmarks.PROTOCOL` 定义的 NDJSON。由 `benchmarks` 的 `command` 模式传入这一 argv 数组；不经过 shell。`PREFIX_ROOT` 下按注册表查找二进制，主机上的具体路径只出现在私有作业结果中。

适配器强制后端单线程并继承父进程组。它不会设置独立 session、启动守护服务或更改服务配置。YAFU 仅解析 `P/PRP/C数字 = 整数` 的明确因子行；CADO 仅在成功退出后检查其最终 stdout 因子列表。每次 checkpoint 都经过严格的乘积检查，素性状态由外层控制器独立复核。原始 stdout/stderr 写入 `job_dir`，正常结束时登记其 SHA256。硬超时可能中止最终哈希记录，但已写日志仍保留。

CADO 参数缺口在启动算法前检测，返回 `status=unsupported_input_size`、`algorithm_started=false`、`algorithm_wall_seconds=null`，仅记录准备耗时。控制器据此单列未启动的运行。YAFU 的 `parameters.sieve_seconds` 可设局部筛时间；整作业墙钟、CPU、内存和最终进程树回收由 runner 负责。适配器没有验证 CADO 随机数种子选项，不能把外层种子说成已控制其全部随机性。

## HS09：五字段随机私钥位重建实践

[作者公开代码](https://hovav.net/ucsd/papers/hs09.html)固定为rsabits-1.0源码包，SHA256 `ff2e0ace12856611d9892fad796b7c0e8a8258c8bb28beb07ca744f479a7361d`。原代码为BSD-3-Clause，NTL11.6.0为LGPL-2.1-or-later，GMP许可另保留；第三方源文件留在调用者的构建目录，不随静态网站分发。构建器需要Python3.12、g++、make及GMP开发头文件，只使用用户目录：

```sh
python3.12 -m integrations.build_hs09 --work-dir "$EXPERIMENT_DIR/hs09-source" \
  --prefix "$HS09_PREFIX" --jobs 2 --cpu 0,1
python3.12 -m integrations.hs09 --binary "$HS09_PREFIX/rsa-fixed" \
  --work-dir "$EXPERIMENT_DIR/hs09-run" --cpu 3 --seconds 10 \
  --output "$EXPERIMENT_DIR/hs09.json"
```

样例使用公开合成的255bit模数、小公钥e=17，五字段p、q、d、dp、dq的随机已知位请求比例0.5。作者原程序负责生成泄露掩码并按约束分支剪枝；补丁固定NTL seed1、输出掩码，并将末端按真实p相等挑选改为只用公开N整除检查。实际输出因子独立精确相乘，并回验五字段所有已知位及严格素性。原始完整fixture只用于生成合成泄露/验证，不能把这类额外信息实践当成只给N的通用分解。它也没有验证27%边界的成功率或复现论文大规模性能图。

## Regev：研究者Gaussian电路的CPU实践

采用[研究者公开Qiskit实现的固定提交](https://github.com/Wlitkopa/regev-quantum-algorithm/tree/2b500c4e0aaa61db0d4d90b1429b8149f2289fd4)，不是Regev原论文作者的官方程序。`regev-source.json`登记Apache-2.0上游归档SHA与71个原文件SHA；上游源码不复制进本仓库。CPU driver保留Gaussian制备、Häner模算术/QFT、实际测量和type1格后处理，仅覆盖GPU→CPU、单线程、随机种子与日志配置。`regev_example.py`在每次运行前校验上游文件，限制Linux单CPU、nice19、4GiB与最多30秒；一次命令不会隐式重试。

先按`regev-source.json`的archiveUrl/sha获取并解压固定源码，将REGEV_SOURCE指向其根目录，REGEV_VENV指向本项目新建的独立venv：

```sh
python3.12 -m venv "$REGEV_VENV"
"$REGEV_VENV/bin/python" -m pip install --only-binary=:all: -r integrations/regev-requirements.txt
python3.12 -m integrations.regev_example --python "$REGEV_VENV/bin/python" \
  --upstream "$REGEV_SOURCE" --directory "$FRESH_EXPERIMENT_DIRECTORY" \
  --cache-directory "$REGEV_MPL_CACHE" --cpu 2 --seconds 30
```

N=15的样例使用合法单位基b=[2,7]，其平方为[4,49]。作者选基步骤会排除3、5等非单位，但不以此返回因子；实际输出来自测量向量经LLL得到的非平凡平方根11，再独立gcd得到3和5。这个经典易分的小N只验证电路/后处理链。冷启动首次30秒超时与暖环境成功24.475秒均保留；不把成功一次耗时当全部探索成本，不外推大N效率。
