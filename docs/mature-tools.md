# 从教学实现走向成熟求解器

本站代码让每个分裂步骤可读、可运行。实际较大目标应固定成熟求解器的版本、参数、硬件与总预算，而不是把 Python 教学程序的运行时间当作算法极限。下列通用命令沿用文献快照；2026-11-28已另行构建GMP-ECM7.0.6、YAFU3.1.9与CADO-NFS2.3.0并通过真实小例。实际入口、固定版本、种子及适用范围见[实现覆盖](implementation-coverage.md)、[后端接口](../integrations/README.md)和[2018原题实测](benchmark-2018-comparison.md)。小例验收不表示已分解原题，也不表示生产网站服务已经接入这些新增后端。

## GMP-ECM：小因子搜索、p−1 与 p+1

[GMP-ECM 官方仓库](https://gitlab.inria.fr/zimmerma/ecm) 实现 ECM 及 p±1，并提供成熟的第二阶段。先记录本机安装的实际版本和帮助输出，再按目标因子大小选择 B1、B2 与曲线数。

```sh
# composites.txt 每行一个待处理整数；先用小测试例核对输入与输出
ecm -c 20 10000 < composites.txt
ecm -pm1 10000 < composites.txt
ecm -pp1 10000 < composites.txt
```

这里的 20 条曲线、B1=10000 仅为命令形态示例，不是任意 RSA 的推荐预算。未指定 B2 时的默认值取决于所用版本和方法。上述基本用法可对照 [作者维护的历史 README 镜像](https://github.com/sethtroisi/gmp-ecm/blob/master/README)；该文档明确标为旧版，本站不据其表格或 GPU 选项断言当前默认值。

ECM 可更换曲线以改变模未知素因子 p 的群阶；p−1 对同一目标反复用同样平滑界和不同底数通常收益有限。失败后应记录已尝试范围，调整预算或方法，不宣告“此数不能分解”。

## YAFU：自动组合与 SIQS 基线

[YAFU 官方项目](https://github.com/bbuhrow/yafu) 组合试除、ρ、p±1、ECM、SIQS 与 NFS 相关工具。先按照其当前 README 为机器编译和配置，再运行小输入：

```sh
yafu 'factor(1000036000099)'
```

对需要调优的机器，官方提供 `tune()` 流程，用来估计 SIQS/NFS 等切换参数；它本身也是实验成本，不在本项目中自动执行。NFS、GPU、GGNFS 等可选组件的可用性取决于实际构建。固定版本后保留构建选项、配置和日志。

## CADO-NFS：GNFS 完整流水线

[CADO-NFS 官方主站](https://gitlab.com/cado-nfs/cado-nfs) 自 2026-10-01 迁移至 GitLab.com；[GitHub](https://github.com/cado-nfs/cado-nfs) 是官方同步镜像。按选定提交的 README 准备 GMP、CMake 和支持所需 C++ 标准的编译器，不在本仓库内隐式安装这些系统依赖。

```sh
# 在单独准备好的 CADO-NFS checkout 内
git rev-parse HEAD
make
# N 替换为已选定、适合 NFS 的十进制合数；明确限制线程
./cado-nfs.py N -t 2
```

上面 N 是占位符。小整数先用本站教学代码或 YAFU，不用 NFS 命令作微型示例。[官方 README](https://github.com/cado-nfs/cado-nfs/blob/master/README.md) 提醒先用专用方法移除小因子；这里不把其软件支持范围解读成所有硬件上统一的算法切换位数。

流水线包含多项式选择、双侧筛选与余因子处理、过滤、GF(2) 稀疏线性代数、平方根和 gcd。不同阶段的工作量、内存与通信成本要分别记录，再核对端到端收益。分布式运行、SNFS 特殊多项式和 GPU 分支需按相应提交的专门文档配置。

## 统一核对输出

无论软件打印怎样的成功消息，都用独立精确整数运算检查 `product(factors) × remaining == N`，并记录素性认证情况。对一次实验应保留具体版本和参数，不只写软件名字。输入规模、因子大小、额外泄露和共享预计算必须与性能数字一起出现。
