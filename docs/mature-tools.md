# 成熟工具：GMP-ECM、YAFU、CADO-NFS

实际分解一个数，用三个程序就够了。GMP-ECM 负责找较小的因子：椭圆曲线法，以及 p−1 和 p+1。YAFU 把试除、ρ、p±1、ECM 和 SIQS 组合起来，是二次筛的基线。CADO-NFS 是完整的一般数域筛流水线。两种筛法之间按 N 的大小选择，界线见[第 3 章](#/read/strategy)。本书的 Python 代码用来看清每一步的机制，它的运行时间不代表算法的极限。

## 哪一步用哪个程序

| 步骤 | 程序 | 输入 |
|---|---|---|
| ρ 到 ECM 能找到的因子，p−1、p+1 | GMP-ECM | 每行一个整数，从标准输入读入 |
| 没有小因子、规模适合二次筛的数 | YAFU 的 `factor()` | 命令行上的一个表达式 |
| 没有小因子、规模适合数域筛的数 | CADO-NFS | 命令行上的一个十进制合数 |

本书构建了 GMP-ECM 7.0.6、YAFU 3.1.9 和 CADO-NFS 2.3.0，并用小例子实际跑通。各程序的入口、版本、种子和适用范围见[实现覆盖](implementation-coverage.md)和[后端接口](../integrations/README.md)；它们在[第 46 章](#/read/case-2018)那个 432 位数上的表现见[2018 原题实测](benchmark-2018-comparison.md)。

## GMP-ECM：小因子、p−1 与 p+1

GMP-ECM 实现椭圆曲线法和 p±1，带有成熟的第二阶段。用之前先看本机安装的版本和帮助输出，再按目标因子的大小选择 B1、B2 和曲线数（[第 12 章](#/algorithm/ecm)）。

```sh
# composites.txt 每行一个待处理整数；先用小测试例核对输入与输出
ecm -c 20 10000 < composites.txt
ecm -pm1 10000 < composites.txt
ecm -pp1 10000 < composites.txt
```

第一行跑 20 条曲线、B1 = 10000，后两行分别是 p−1 和 p+1。这些数字只是演示命令的写法，不是任意 RSA 数的推荐预算。不指定 B2 时，默认值取决于版本和方法。

椭圆曲线法每换一条曲线，模未知素因子 p 的群阶就换一个，所以多跑曲线有用。p−1 不同：对同一个数用同样的界、换不同的底，通常收获不大，因为它依赖的 p−1 是固定的（[第 10 章](#/algorithm/pollard-p-minus-1)）。一次没有找到因子，只说明这个范围已经试过；应调整预算或换方法，不能据此说这个数分解不了。

## YAFU：自动组合与 SIQS

YAFU 组合了试除、ρ、p±1、ECM、SIQS 和 NFS 相关的工具。按它当前的 README 编译和配置后，先跑一个小输入：

```sh
yafu 'factor(1000036000099)'
```

在要长期使用的机器上，YAFU 提供 `tune()`，估计 SIQS 与 NFS 之间的切换参数。调优本身要花时间，本书不会自动执行。NFS、GPU、GGNFS 等可选组件能否使用，取决于实际的构建。

## CADO-NFS：一般数域筛

CADO-NFS 的主站自 2026-10-01 起在 GitLab.com 上，GitHub 上的是官方同步镜像。按所选提交的 README 准备 GMP、CMake 和支持所需 C++ 标准的编译器；本书的仓库不会自动安装这些依赖。

```sh
# 在单独准备好的 CADO-NFS checkout 内
git rev-parse HEAD
make
# N 替换为已选定、适合 NFS 的十进制合数；明确限制线程
./cado-nfs.py N -t 2
```

N 是占位符，换成要分解的十进制合数，`-t` 限制线程数。不要拿小整数试 NFS：小数用本书的教学代码或 YAFU。官方 README 也提醒先用专门的方法去掉小因子。

流水线依次是多项式选择、双侧筛与余因子处理、过滤、GF(2) 上的稀疏线性代数、平方根和 gcd（[第 15 章](#/algorithm/gnfs)）。各阶段的工作量、内存和通信成本不同，要分别记下来再看端到端的收益。分布式运行、SNFS 的特殊多项式和 GPU 分支，按相应提交里的专门文档配置。

## 检查输出

不管程序打印什么成功信息，都用独立的精确整数运算检查 `product(factors) × remaining == N`，并写明每个因子的素性是否经过证明。记录结果时写下程序的具体版本和参数，而不只是程序名。性能数字要和输入规模、因子大小、额外信息与共享的预计算一起给出。

## 出处

- [GMP-ECM 官方仓库](https://gitlab.inria.fr/zimmerma/ecm)；基本用法可对照[作者维护的历史 README 镜像](https://github.com/sethtroisi/gmp-ecm/blob/master/README)，该文档已标为旧版，其中的表格和 GPU 选项不代表当前的默认值。
- [YAFU 官方项目](https://github.com/bbuhrow/yafu)。
- [CADO-NFS 官方主站](https://gitlab.com/cado-nfs/cado-nfs)、[GitHub 镜像](https://github.com/cado-nfs/cado-nfs)、[官方 README](https://github.com/cado-nfs/cado-nfs/blob/master/README.md)。
