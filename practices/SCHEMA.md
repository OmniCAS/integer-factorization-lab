# 合成小例的执行与结果

本包要求 Python ≥3.10，仅内置标准库依赖。下面使用 Python 3.12；复跑命令会保留实际解释器的小版本。所有内置输入均为自造小例，不使用2018题二的因子或参考答案。小例验证某个明确条件下的实际行为，不代表算法在大数上的性能。

```sh
python3.12 -m practices --list --json
python3.12 -m practices --case qs-relations --seconds 5 --budget 1000000 --json
python3.12 -m practices --all --seconds 5 --budget 1000000 --output results.json
```

`--case` 可重复。`--output` 接受调用者明确指定的路径；在 workspace 中应使用当前 project 的 `reports/` 或 `playground/`，不要写到临时系统目录。打印可读摘要与输出 JSON 使用同一次运行结果。成功返回0；任一案例未完成或验证未通过返回1；无效参数返回2。

每例串行启动一个新解释器，父进程施加真实墙钟截止时间；POSIX 超时会终止整个新进程组并回收直接子进程。这里没有逐20ms扫描 `/proc` 的监视器。内置案例不创建后代进程，不联网、不访问服务、不安装软件。此执行器不是安全沙箱；插件不得脱离进程组或守护化，也没有内存硬限。外部成熟后端的资源实验仍使用 `benchmarks`。

JSON 顶层有 `schemaVersion`、`kind`、`observedAt`、`environment`、`qualification` 和 `cases`。每例包含：

| 字段 | 含义 |
|---|---|
| `id/title/algorithmIds/outputType/scope` | 稳定案例ID、所属方法、输出类型及条件；一方法可有多个案例 |
| `inputs/parameters/seed` | 实际交给算法的输入和参数；数学大整数使用十进制字符串，指数等安全小整数可为数字 |
| `synthetic/referenceAnswersUsed` | 自造输入，未向求解器提供历史参考答案；消息验证器可以核对自造时已知的明文 |
| `outputs` | 实际输出；分裂只有因子与另一部分，不自动认证两部分素性；消息不是分解结果 |
| `validation.passed/checks` | 对输出执行独立精确方程、直接 gcd 或自造消息核对；未验证为 `null`，不伪造通过 |
| `status/exitCode/error` | 方法状态、直接子进程退出码和不含本地路径的错误类型 |
| `limits/operationsUsed` | 每子进程硬墙钟、合作式工作预算及已用次数；工作计数不是跨算法CPU指令数 |
| `timing` | 外层进程墙钟与回收的子进程 user+system CPU；内部 run+validation 墙钟/CPU与两阶段墙钟另列 |
| `sourceEvidence/replayCommand` | 仓库相对源文件SHA-256及复跑命令；不暴露安装目录或凭据 |
| `stderrEvidence` | stderr字节数与SHA，正文不公开；空日志仍有空文件哈希 |

`timing.wallSeconds` 包含解释器启动、导入、运行、验证和回收。`workerCpuSeconds` 是子进程中 run+validation 的 `process_time`，不含启动/导入，也不含另起进程的CPU。`cpuSeconds` 来自按串行案例回收的 `RUSAGE_CHILDREN` 差值；不支持该接口的平台保留 `null`。这些极短小例的外层开销往往高于算法本身，不能据此排行。

状态包括 `completed`、`no_result`、`budget_exhausted`、`timeout`、`validation_failed`、`dependency_unavailable` 和 `error`。`no_result` 表示方法的有限局部搜索返回空候选；`timeout` 表示硬截止；`validation_failed` 表示确有候选但独立校验失败。这些状态均不证明输入安全或为素数。

三个消息案例分别实现无回绕的整数根、同消息广播 CRT+根、同模互素指数 Bezout。它们需要未填充消息及特定输入条件。输入缺失、不能整开根或逆元不存在时不会把消息恢复冒充整数分解。

## 扩展案例

显式插件模块在顶层提供 `CASES: list[PracticeCase]`。不自动发现或下载模块；同ID拒绝。注册形状如下：

```python
from practices.registry import PracticeCase

# run(inputs, parameters, seed, budget) -> dict
# validate(original_inputs, outputs) -> {"passed": bool, "checks": list}
CASES = [PracticeCase(
    id="owned-example", title="Own example", algorithm_ids=("stable-method-id",),
    output_type="factor-split", inputs={"n": "..."}, parameters={}, seed=0,
    scope="Exact assumptions and implementation boundary",
    implementation=("algorithms/owned_module.py",), run=run, validate=validate,
)]
```

```sh
python3.12 -m practices --plugin algorithms.owned_module --case owned-example --seconds 5 --json
```

插件应在 `run` 内延迟导入可选依赖，以便缺包时仍可登记案例并报告 `dependency_unavailable`。不要向stdout打印诊断；不要向输入传预期因子。`run` 与验证器分别收到原输入的深拷贝。插件须在 `outputs.dependencyVersions` 等字段登记实际版本和额外机制证据；LLL、外部程序等不可合作中断的单次调用仍受父进程硬截止约束。
