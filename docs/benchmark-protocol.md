# 统一分解基准协议

此工具运行实际后端并记录可复算结果；不是以教学实现的有限步结果推算大型实例时间。一次只执行一个后端、一个种子，从原始N独立开始。历史七因子、参考分解和其他方法的发现不进入worker请求。续算须另立实验，本协议当前不提供隐式resume。

## 运行入口

需要Python≥3.10；正式比较使用Linux。Python教学后端不需第三方依赖；原生后端使用运行此命令的Python环境中的`python-flint`，GMP-ECM需实际可执行程序。工具不导入认证或服务配置，不启动网站服务。

```sh
# 输出放本次项目playground；先用小例核对环境
python3.12 -m benchmarks --case 8051 --method python:rho --method python:fermat \
  --seconds 2 --proof-seconds 2 --cpu auto --seed 0 \
  --output "$WORK_DIR/control.json" --csv "$WORK_DIR/control.csv"

# 正式样本由实验负责人统一调度；此命令示例本身不表示已经执行
python3.12 -m benchmarks --case 2018-02 --method native:rho \
  --seconds 60 --proof-seconds 5 --cpu 31 --seed 0 \
  --memory-mib 4096 --nice 10 --output "$WORK_DIR/native-rho.json" \
  --csv "$WORK_DIR/native-rho.csv"

python3.12 -m benchmarks --n 8051 --method gmp:ecm \
  --ecm-binary "$ECM_BIN" --parameters '{"b1":1000,"curves":10}' \
  --output "$WORK_DIR/ecm-control.json"

python3.12 -m unittest discover -s tests -p test_benchmark.py -v
```

`WORK_DIR`由调用者设置为实验项目目录中的输出位置。`--input-file`接受纯十进制文件，或含`n`/`input.n`字符串的JSON；它只提取N，不把文件中的因子传给后端。`--case 2018-02`仅提取`content/data/cmsecc-2018-02.json`的`input.n`。整数只允许规范十进制字符串，不接受浮点数、科学记数或JSON数字输入；输入保护上限16384 bit。

`--method`、`--seed`可重复，按声明顺序串行运行，每组重新启动进程。默认后端`python:rho`，默认搜索硬墙钟60秒，独立素性分类另有5秒上限。**60+5是两项预算，不能声称总预算60秒。** `--seconds`包含搜索进程的启动；截止后立即杀整个进程组并回收，因此清理和调度延迟可使观察总墙钟略超过预算。Ctrl-C/SIGTERM请求取消，同样清理子孙进程，保留完整收到的checkpoint。

## 后端与参数

| 方法 | 实际运行对象 | 参数及限制 |
|---|---|---|
| `python:trial/fermat/rho/pminus1/ecm/qs` | 本仓库`find_factor`；wrapper递归并在每次split后立即发checkpoint | 可设`operations,rounds,trial_limit,fermat_steps,rho_steps,b1,curves,qs_bound,qs_candidates`。不使用只在最终返回的旧组合器。 |
| `native:rho/flint/ecm` | `server.engines.run_engine`，固定workers=1、FLINT线程=1 | `operations`、`b1`、`curves`；只在算法支持时操作预算有效。原生rho实际另有一个算术子进程，但同一逻辑CPU。 |
| `gmp:ecm/pm1/pp1` | 独立GMP-ECM CLI，单曲线/单次命令，递归处理分区 | `b1,b2,curves`；curves=0持续到外层硬限。ECM固定sigma；p±1固定x0；由种子和序号确定并写日志。 |
| `command` | 调用者提供的真正外部adapter | `--command-json`是argv数组，不经shell；adapter必须实现下述NDJSON协议、版本报告和单线程设置。不是YAFU/CADO已接入的空壳声明。 |

Python默认局部搜索上限已显式提高：trial_limit/fermat_steps/rho_steps为10¹²，ECM b1=50000、curves=10⁶，QS bound=1000、candidates=10⁷，共享operations为10¹⁸。这些是**教学实现的局部参数**，不是成熟后端的等价工作量；实际生效参数在result日志保留。允许显式降低以测预算。QS没有变成SIQS/GNFS，Python ECM仍只有stage1。

GMP-ECM路径只从`--ecm-binary`、`IFLAB_ECM`或PATH读取；不在源码写本机绝对路径，也不借用网站服务的用户目录回退。wrapper使用`-q -one`严格十进制分区输出：乘积必须等于当前输入，每个非平凡块再整除验证；退出码不是素性证据。偶数成功状态（包括14）可含真因子，输出整个N（例如状态8）不算split。原始stdout/stderr、argv、曲线序号和状态保留在NDJSON中。外层进程组超时能中断阻塞C调用或CLI。

## 隔离和资源范围

- 每个搜索/分类worker各自`start_new_session`，拥有独立进程组；所有adapter子孙必须继承此组，不得自行setsid或提交后台作业。父控制器始终负责组杀死、`wait4`和关闭管道。
- Linux固定一个实际允许的逻辑CPU；`auto`取当前允许集合的第一个，显式数字须在集合内。并非独占CPU。原生workers/线程=1；常见BLAS/OpenMP线程环境变量也设1。
- 默认niceness+10。默认每进程4GiB `RLIMIT_AS`硬限，并在Linux采样进程组RSS，超限终止。**采样RSS不是cgroup原子聚合硬限**，两次采样间可能超过；AS也不是RSS。应同时看实际生效限制和观察峰值。
- Linux控制器成为subreaper，回收同进程组孤儿；`wait4`CPU包含被等待进程及其已回收后代，额外收养的后代另加，避免漏报或双算。无法启用subreaper、清理不完整或平台不支持时显式标部分覆盖，不能把缺失CPU当0。
- `max_rss_bytes`是wait4的**单进程生存期峰值的最大值**，不是同时组峰值；`observed_group_peak_rss_bytes`是Linux采样组峰值，两者分开。macOS控制测试可运行，但若RLIMIT_AS/affinity不支持会记为未强制，不能当正式同核受限比较。
- 每run最多保留64MiB管道输出，单行最多1MiB；超额终止。实际任务目录、完整stdout NDJSON和stderr保存到输出JSON旁的`*-logs/<run-id>/`。

## Checkpoint与外部adapter协议

wrapper从stdin收一份JSON请求，含原N的`n`字符串、`seed`、方法、参数、资源要求和`job_dir`；没有因子或resume。stdout必须只发一行一个JSON对象，`protocol`固定`iflab-benchmark-v1`。普通工具的自由文本stdout不能直接接入，需有识别其可靠输出的adapter；日志可发stderr。

```json
{"protocol":"iflab-benchmark-v1","type":"metadata","external_backend":{"name":"tool","version":"actual version","sha256":"actual binary hash"}}
{"protocol":"iflab-benchmark-v1","type":"checkpoint","input":"8051","factors":[{"value":"83","exponent":1}],"remaining":["97"]}
{"protocol":"iflab-benchmark-v1","type":"result","status":"returned","algorithm_wall_seconds":0.01}
```

合法type还有`phase,error,backend-output`；`classification`只供独立分类worker使用。每个checkpoint是原N的**完整精确分区**，exponent为正整数，其余大整数均是字符串；块可为复合数。控制器先验证非平凡性和乘积后才记录，拒绝无关N、不整除、指数越界或缺失分区；错误行导致protocol_error，仍保留此前有效分区。EOF时未换行的残片只留原始日志，不解析或计数。

任何后端自称prime都被丢弃。搜索结束后，对最终分区按小到大启动独立受限分类worker；有python-flint时用严格`fmpz.is_prime`，否则2⁶⁴以下确定性Miller–Rabin，以上32轮种子固定的Miller–Rabin仅为`probable`。证明被中断则保留`unknown`，缺库不会冒称严格素数。搜索后端内部的筛素成本（特别FLINT）仍在搜索时间中，不能从它的黑盒耗时中凭空减去。

## 结果含义

JSON根含schemaVersion、硬件概况、顺序runs。每run包含精确N与SHA、位长、种子、参数、代码文件SHA、Python/FLINT/GMP可取得的版本、实际限制、启动时间、搜索/分类的日志与资源记录。没有暴露版本的库明确写未取得；外部adapter应补自己的版本、二进制SHA和构建信息。

| 字段 | 解释 |
|---|---|
| `total_wall_seconds` | 从本run开始到搜索/分类都结束并回收的**真实连续**墙钟；不以内部片段相加代替。 |
| `backend_wall_seconds` / `classification_wall_seconds` | 各自外层启动、计算和清理墙钟；两类费用单列。 |
| `algorithm_wall_seconds` | 后端真正报告的内部计时；黑盒被杀没有返回时为null，不能反推。 |
| `first_split_seconds` | 控制器首次收到且精确验过非平凡分区的时刻，含启动。它是**观察时间**；FLINT黑盒内部何时找到第一个因子不可知。只收最终结果而没有checkpoint时不能回填早期发现时间。 |
| `first_proven_prime_factor_seconds` | 独立分类首次完成非平凡素因子的时刻；可能晚于搜索截止，不与首次split混用。 |
| `verified_blocks` | 所有最终精确块及重数，包括复合/未证块、首次观察和独立分类时间；分裂出的复合块有意义，不丢弃。 |
| `factors` / `remaining` | factors只放已证或probable候选，状态明确；复合和未知块留remaining。两者按重数乘积严格等于N。 |
| `proven_factor_count,max_proven_factor_bits` | 严格已证素因子的重数合计和最大位长；probable不计入。 |
| `largest_unresolved_bits,unresolved_count` | 最大片未解决块和块数；避免用“余数总乘积bit”抹掉有效分裂进展。 |
| `residual_product,residual_bits,residual_digits` | 未解决块的乘积，仅补充，不作为唯一进度。 |
| `status` / `factorization_status` | 进程终止原因与数学状态正交：timeout仍可保留完整分解，正常returned也可只得到partial。 |
| `shared_host,load_average_start/end,backend_cpu_wall_ratio` | 共享机器背景和实际CPU/墙钟占用；负载高时墙钟不能当稳定加速比。 |

没有观察到split只表示在这次参数与预算内未观察；不证明素性、因子大小范围或算法失败。严格素因子数为0也可能已得到有用复合分区。单一原题、单一种子和共享机器不得形成普遍算法排名。CSV全部字段加引号，大整数保持原十进制；使用CSV库读取，电子表格应显式按文本导入，避免软件自动舍入。

正确性与控制测试用8051、101、81和大于2⁵³的精确输入，实际验证子进程超时/取消、有效部分输出保留、复合块不能伪称prime、预算耗尽、分区不变量及CSV。它们不等于已经完成Recall/Linux原题实验。
