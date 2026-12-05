# One-Way Functions: The Foundation of Cryptography

Almost every security theorem in cryptography is conditional: "if a certain function is easy to compute and hard to invert, then this scheme is secure." That premise is the existence of one-way functions. This article addresses the core questions surrounding it: how it relates to P ≠ NP, which cryptographic tools can and cannot be built from it alone, and where integer factoring sits in the picture.

The conclusions up front:

- **One-way functions are the minimal assumption of modern cryptography.** Pseudorandom generators, symmetric encryption, message authentication, digital signatures, and commitments can each be constructed from any one-way function; conversely, the existence of any one of them implies that one-way functions exist.
- **The assumption is stronger than P ≠ NP.** The existence of one-way functions implies P ≠ NP, whereas the converse is unknown. P ≠ NP asserts that some NP language has no deterministic polynomial-time decider correct on all inputs; a one-way function requires randomly generated instances to be hard almost everywhere, while the party generating an instance also knows its solution.
- **Public-key encryption and key exchange require more.** Treating a one-way function purely as a black box cannot yield key exchange (Impagliazzo–Rudich) or collision-resistant hashing (Simon). Practical public-key cryptography relies on concrete mathematical structures with trapdoors: factoring (RSA, Rabin), discrete logarithms (Diffie–Hellman), and lattices (ML-KEM).
- **Factoring supplies two things.** The product of two random primes is a candidate one-way function, and RSA and Rabin are candidate trapdoors. Yet this remains purely an average-case assumption: "randomly generated $N$ is hard to factor" has not been reduced to "the hardest $N$ is hard to factor," whereas lattice problems do admit such reductions.

## What a One-Way Function Is

### Definition

A function $ν(n)$ is called negligible if for every polynomial $p$, $ν(n) < 1/p(n)$ for all sufficiently large $n$—for example, $2^{−n}$ or $n^{−log n}$.

**Definition (One-Way Function).** A function $f: \{0,1\}^* → \{0,1\}^*$ is one-way if

1. there is a deterministic polynomial-time algorithm that computes $f$ on all inputs; and
2. for every probabilistic polynomial-time algorithm $A$, there is a negligible function $ν$ such that

$$Pr[ f(A(1^n, f(x))) = f(x) ] ≤ ν(n)$$

where the probability is taken over uniform $x ∈ \{0,1\}^n$ and the internal randomness of $A$.

Every piece of this definition carries weight. The probability is over a **random input**: $f$ may be easy to invert on many inputs as long as they form a negligible fraction, which is what "average-case" means. Algorithm $A$ only needs to find **some** preimage, not necessarily the original $x$. Passing $1^n$ tells $A$ the input length so that its running time is measured in $n$ even if $f$ compresses its input dramatically.

A **weak one-way function** only requires the adversary to fail with non-negligible probability: there is a polynomial $q$ such that every probabilistic polynomial-time algorithm fails to invert $f$ with probability at least $1/q(n)$.

**Example.** Multiplication $f_{mult}(x, y) = x y$, where $x$ and $y$ are $n$-bit integers. Most random integers have small factors, so $f_{mult}$ may be easy to invert on many inputs; nevertheless, it is at least weakly one-way:

**Proposition.** If every probabilistic polynomial-time algorithm factors the product of two random $n$-bit primes with only negligible probability, then $f_{mult}$ is a weak one-way function.

Proof. By the prime number theorem, the fraction of $n$-bit integers that are prime is roughly $1/(n ln 2) > 1/n$, so the probability that both $x$ and $y$ are prime exceeds $1/n^2$. In that event, the only divisors of $N = x y$ are $1, x, y, N$; neither $1$ nor $N$ is an $n$-bit integer, so the only $n$-bit factor pairs of $N$ are $(x, y)$ and $(y, x)$. Suppose an algorithm $A$ fails to invert $f_{mult}$ with probability less than $1/(2n^2)$. Conditioned on $x$ and $y$ both being prime, its failure probability is less than $(1/(2n^2))/(1/n^2) = 1/2$, meaning it factors the product of two random primes with probability greater than $1/2$, contradicting the assumption. Hence every algorithm fails with probability at least $1/(2n^2)$. ∎

Weak one-wayness can be amplified:

**Theorem (Yao 1982).** If a weak one-way function exists, then a one-way function exists. Specifically, if every algorithm fails to invert $f$ with probability at least $1/q(n)$, then setting $t = n q(n)$,

$$F(x_1, …, x_t) = (f(x_1), …, f(x_t))$$

is a (strong) one-way function.

Proof sketch. Suppose $A$ inverts $F$ with non-negligible probability $ε$. Construct $B$ to invert $f$: given $y$, choose a position $i$ at random, fill the remaining positions with $f(x_j)$ for random $x_j$, place $y$ in position $i$, run $A$, and output its $i$-th component if it is a preimage of $y$. Call $x$ "good" if, for $y = f(x)$, a single such attempt succeeds with probability at least $ε/(2t)$.

- If at least a $1 − 1/(2q)$ fraction of inputs $x$ are good, then repeating $B$ for $2tn/ε$ trials yields failure probability at most $e^{−n}$ on good inputs, for a total failure probability below $1/(2q) + e^{−n} < 1/q$, contradicting the weak one-wayness of $f$.
- Otherwise, more than a $1/(2q)$ fraction of inputs $x$ are bad. Whenever $A$ succeeds, either all $t$ components are good—which happens with probability at most $(1 − 1/(2q))^t ≤ e^{−n/2}$—or at least one component is bad. For each bad $x$, the sum over all $t$ positions of the conditional probability that $A$ succeeds when $x$ is placed there is less than $t · ε/(2t) = ε/2$, so the latter event has probability less than $ε/2$. Thus $ε < e^{−n/2} + ε/2$, contradicting the assumption that $ε$ is non-negligible. ∎

### Permutations, Function Families, and Trapdoors

- **One-way permutation:** For each $n$, $f$ is a bijection on $\{0,1\}^n$. Then $f(x)$ itself is uniformly distributed and every image has a unique preimage.
- **One-way function family:** Number-theoretic candidates naturally carry parameters. A family is specified by three polynomial-time algorithms: $Gen(1^n)$ generates a parameter $i$ (such as a modulus $N$ and exponent $e$, or a prime $p$ and generator $g$), $Samp(i)$ samples a random element from a domain $D_i$, and $f_i$ evaluates the function. One-wayness means that for random $i$ and random $x ∈ D_i$, inverting succeeds with only negligible probability. Treating the random tape consumed by $Gen$ and $Samp$ as the input turns a family into a single one-way function, so the two formulations are equivalent.
- **Trapdoor function family:** $Gen$ additionally outputs a trapdoor $t_i$ that enables efficient inversion of $f_i$. For RSA, $f_{N,e}(x) = x^e mod N$ and the trapdoor is the private exponent $d$. For Rabin, squaring modulo a Blum integer $N = p q$ ($p ≡ q ≡ 3 (mod 4)$) restricted to quadratic residues is a permutation whose trapdoor is $(p, q)$.

A trapdoor permutation family directly yields public-key encryption. Let $h$ be a hard-core bit of $f_i$ (defined below). To encrypt a single bit $b$, choose $x$ at random and send the ciphertext $(f_i(x), h(x) ⊕ b)$. Anyone holding the trapdoor recovers $x$ and computes $h(x)$; everyone else cannot distinguish $h(x)$ from a random bit and therefore learns nothing about $b$.

## One-Way Functions and P ≠ NP

### Existence of One-Way Functions Implies P ≠ NP

**Theorem.** If one-way functions exist, then P ≠ NP. More strongly, NP is not contained in BPP.

Proof. Let $f$ be computable in polynomial time. Define the language $L_f$ of triples $(y, 1^n, w)$ such that there exists $x ∈ \{0,1\}^n$ with prefix $w$ satisfying $f(x) = y$. Clearly $L_f ∈ NP$, with $x$ itself as the witness. If P = NP, then a polynomial-time algorithm decides $L_f$. Given $y$, start from the empty prefix and repeatedly ask whether appending 0 keeps the triple in $L_f$; if so, append 0, otherwise append 1. After $n$ steps this recovers a preimage. Whenever $y$ lies in the image of $f$, the algorithm succeeds, so $f$ is not one-way. Under the weaker assumption NP ⊆ BPP, the same bit-by-bit extension works after amplifying each step so its error probability is at most $2^{−2n}$. ∎

Inverting a function is an NP search problem: once a preimage is given, anyone can verify it. If NP is easy, one-way functions cannot exist.

### Why the Converse Does Not Follow

Three barriers separate P ≠ NP from one-way functions.

1. **Worst-case versus average-case.** P ≠ NP asserts that some NP language has no deterministic polynomial-time decider correct on all inputs; cryptography requires failure on almost all randomly generated instances. Many NP-complete problems are easy on natural random distributions—for example, Hamiltonian cycles in random graphs can almost always be found in polynomial time (Angluin–Valiant).
2. **Solved instances.** Even if some NP problem is hard on average under a particular distribution, cryptography also requires an efficient way to sample an instance *together with its solution*: the user first picks $x$ and then publishes $f(x)$. A world with average-case hard NP problems but no way to generate hard solved instances is conceivable (Pessiland, below).
3. **Known barriers.** The natural route from NP-hardness to one-way functions is a reduction: a polynomial-time algorithm that calls an inverter to solve SAT. Bogdanov and Trevisan proved that if such a reduction is non-adaptive (its queries are fixed in advance), the polynomial hierarchy collapses; Akavia, Goldreich, Goldwasser, and Moshkovitz proved that a non-adaptive reduction from NP to inverting any function implies NP ⊆ coAM. Thus any proof along these lines must use adaptive or non-black-box techniques.

### A Failed Attempt: The Merkle–Hellman Knapsack

The subset-sum problem is NP-complete: given positive integers $a_1, …, a_n$ and a target $s$, determine whether a subset of the $a_i$ sums to $s$. Merkle and Hellman used it in 1978 to build public-key encryption:

- Private key: a superincreasing sequence $w_1, …, w_n$ (each term exceeds the sum of all preceding terms), a modulus $M > ∑ w_i$, and a multiplier $r$ coprime to $M$;
- Public key: $a_i = r w_i mod M$ (permuted in order);
- Encryption of an $n$-bit message $m$: $c = ∑ m_i a_i$;
- Decryption: compute $r^{−1} c mod M = ∑ m_i w_i$, then solve the superincreasing subset sum greedily from the largest term down.

In 1982 Shamir gave a polynomial-time attack that finds from the public key alone some pair $(r', M')$ for which $r' a_i mod M'$ is also superincreasing; this fake trapdoor decrypts just as well as the real one. The next year, Lagarias and Odlyzko applied lattice basis reduction to general low-density subset sums: whenever the density $n / log_2 max a_i < 0.6463$, a shortest-vector oracle solves almost all instances; Coster et al. later raised this threshold to 0.9408.

Three lessons follow. NP-completeness speaks only to the hardest instances, whereas key generation samples a narrow, structured subset. A trapdoor is itself structure, and structure can be uncovered. Parameters such as density govern average-case hardness even though they never appear in NP-completeness proofs.

### Factoring Lies in NP ∩ coNP

Consider the decision version of factoring, FACT: given $N$ and $k$, does $N$ have a prime factor at most $k$? Binary search over $k$ recovers the factors themselves.

**Proposition.** FACT ∈ NP ∩ coNP. If FACT is NP-hard, even under polynomial-time Turing reductions, then NP = coNP.

Proof. The complete prime factorization $N = p_1^{e_1} ⋯ p_r^{e_r}$ has at most $log_2 N$ prime factors, can be verified by multiplying them back together, and the primality of each $p_j$ can be checked in polynomial time via AKS. By unique factorization, this list serves both as a "yes" witness (some $p_j ≤ k$) and as a "no" witness (every $p_j > k$). Hence FACT ∈ NP ∩ coNP.

Suppose SAT is decided by a polynomial-time algorithm with oracle access to FACT. Build a nondeterministic algorithm that simulates it, guessing the answer to each oracle query along with its witness above and rejecting any branch whose witness fails verification. On every surviving branch, all oracle answers are correct, and at least one branch survives, so all surviving branches produce the same correct answer for SAT. Swapping accept and reject gives a nondeterministic polynomial-time algorithm for the complement of SAT. Thus coNP ⊆ NP, and taking complements yields NP = coNP. ∎

Because NP = coNP would collapse the polynomial hierarchy to its first level and is widely believed false, factoring is generally not believed to be NP-hard. Brassard made the same observation in 1979 for one-way permutations: for the question "is the $i$-th bit of the preimage of $y$ equal to 1?", the unique preimage witnesses both "yes" and "no". Hence if one-way permutations exist, then P ≠ NP ∩ coNP, and if inverting a one-way permutation is NP-hard, then NP = coNP. This barrier applies only to functions with unique, verifiable answers; for general one-way functions, only the reduction-specific barriers above are known.

Factoring, one-way permutations, and the approximate lattice problems behind lattice-based cryptography (below) all sit inside NP ∩ coNP. Unique, verifiable solutions make these problems usable for cryptography; that very property places them in coNP and makes NP-hardness unlikely.

## What Can Be Built from One-Way Functions

### Hard-Core Bits

A one-way function can leak part of its input—for example, $f(x) = (g(x), x_1)$. A **hard-core predicate** is a single bit that is easy to compute from $x$ yet unpredictable from $f(x)$: no efficient algorithm guesses it with probability exceeding $1/2$ plus a negligible quantity.

**Theorem (Goldreich–Levin 1989).** Let $f$ be a one-way function, and define $g(x, r) = (f(x), r)$ with $|r| = |x|$. Then $g$ is one-way, and the inner product

$$b(x, r) = ⟨x, r⟩ = ∑ x_i r_i mod 2$$

is a hard-core predicate for $g$.

Proof sketch. Suppose $A$ guesses $⟨x, r⟩$ from $(f(x), r)$ with probability $1/2 + ε$. By an averaging argument, for at least an $ε/2$ fraction of $x$, $A$ succeeds over random $r$ with probability at least $1/2 + ε/2$. Fix such an $x$ and set $y = f(x)$; we recover $x$.

- If $A$'s success probability exceeds $3/4$, recovery is direct: since $⟨x, r⟩ ⊕ ⟨x, r ⊕ e_i⟩ = x_i$, the value $A(y, r) ⊕ A(y, r ⊕ e_i)$ equals $x_i$ with probability greater than $1/2$, so taking a majority vote over many random $r$ recovers $x_i$.
- When the success probability is only slightly above $1/2$, errors from two calls add up. Instead, call $A$ only once and guess the other half. Sample $k = log_2(m + 1)$ random strings $s_1, …, s_k$; for each nonempty subset $J$, let $r_J$ be the XOR of $s_j$ ($j ∈ J$). These $m$ strings are uniform and pairwise independent. Guess all $k$ bits $σ_j = ⟨x, s_j⟩$ by trying all $2^k = m + 1$ possibilities; for the correct guess, every $⟨x, r_J⟩$ is known as the XOR of the corresponding $σ_j$. Use $⟨x, r_J⟩ ⊕ A(y, r_J ⊕ e_i)$ as a vote for $x_i$, and take the majority over $J$. Each vote is correct with probability at least $1/2 + ε/2$ and votes are pairwise independent, so by Chebyshev's inequality the majority errs with probability at most $1/(m ε^2)$. Choosing $m = 2n/ε^2$ ensures that all $n$ bits are simultaneously right with probability at least $1/2$. Each guess yields a candidate $x$, which is checked via $f$.

The total running time is polynomial in $n$ and $1/ε$, inverting $f$ with non-negligible probability—a contradiction. ∎

### Pseudorandom Generators

**Definition.** A function $G: \{0,1\}^n → \{0,1\}^{ℓ(n)}$ with $ℓ(n) > n$ is a pseudorandom generator if it is computable in polynomial time and, for every probabilistic polynomial-time distinguisher $D$,

$$|Pr[D(G(s)) = 1] − Pr[D(u) = 1]| ≤ ν(n)$$

where $s$ and $u$ are uniform over $\{0,1\}^n$ and $\{0,1\}^{ℓ(n)}$, respectively.

**Construction from a one-way permutation (Blum–Micali 1984; Yao 1982).** Let $f$ be a one-way permutation with hard-core bit $b$. Then for any polynomial $ℓ(n)$,

$$G(s) = b(f^{ℓ−1}(s)), …, b(f(s)), b(s)$$

is a pseudorandom generator.

Proof sketch. Yao proved that a distribution is pseudorandom if and only if no efficient algorithm can predict the next bit from the preceding bits with probability noticeably above $1/2$: replacing output bits one by one from one end with random bits (a hybrid argument) turns any distinguisher into a next-bit predictor. Here the preceding bits $b(f^{ℓ−1}(s)), …, b(f^{j+1}(s))$ can all be computed from $f^{j+1}(s) = f(f^j(s))$, and because $f$ is a permutation, $z = f^j(s)$ is uniform. Predicting the next bit $b(z)$ therefore amounts to predicting $b(z)$ from $f(z)$, contradicting hard-coreness. ∎

**Theorem (Håstad–Impagliazzo–Levin–Luby 1999).** Pseudorandom generators exist if and only if one-way functions exist.

The easy direction appears at the end of this section. The hard direction starts from an arbitrary one-way function: when $f$ is not a permutation, neither the distribution of $f(x)$ nor the remaining entropy of $x$ given $f(x)$ is known. HILL introduces "pseudoentropy"—entropy that looks larger computationally than it is information-theoretically—and extracts it with pairwise-independent hashing. The construction runs in polynomial time, though the seed length is a high-degree polynomial in $n$.

### Pseudorandom Functions: The GGM Construction

A pseudorandom function family $\{F_k\}$ has a random key $k$ such that an adversary making adaptive queries to $F_k$ at points of its choice cannot distinguish $F_k$ from a truly random function (whose value at each input is independent and uniform).

**Construction (Goldreich–Goldwasser–Micali 1986).** Let $G: \{0,1\}^n → \{0,1\}^{2n}$ be a pseudorandom generator, split into left and right halves $G(s) = G_0(s) ‖ G_1(s)$. On input $x = x_1 x_2 ⋯ x_n$, define

$$F_k(x) = G_{x_n}(⋯ G_{x_2}(G_{x_1}(k)) ⋯)$$

View this as a complete binary tree of depth $n$ with root $k$: walk left or right according to the bits of $x$, expanding each node's label via $G$ into two child labels and taking the chosen half; the label at the leaf is the output.

**Why it is secure.** Suppose an adversary $A$ makes $q$ queries with distinguishing advantage $δ$. Define hybrid $H_j$ by assigning truly random strings to nodes at depth $j$ (sampled lazily on demand) and applying $G$ below depth $j$. Then $H_0$ is $F_k$ and $H_n$ is a truly random function. Hybrids $H_j$ and $H_{j+1}$ differ only at nodes of depth $j$ actually visited by $A$: their children are computed via $G$ in $H_j$ and chosen uniformly in $H_{j+1}$. Since $A$ visits at most $q$ such nodes, distinguishing $H_j$ from $H_{j+1}$ reduces to distinguishing $q$ outputs of $G$ from $q$ uniform $2n$-bit strings; a second hybrid argument bounds this advantage by $q$ times the advantage against a single call to $G$. Summing over all $n$ levels, $δ$ is at most $n q$ times the distinguishing advantage of $G$, which remains negligible. ∎

### Symmetric Encryption and Message Authentication

Given a pseudorandom function $F_k: \{0,1\}^n → \{0,1\}^n$:

- **Encryption.** Set $Enc_k(m) = (r, F_k(r) ⊕ m)$ with a fresh random $r$ each time. Replacing $F_k$ with a truly random function, as long as the challenge ciphertext's $r$ never appeared in any previously seen ciphertext (which happens with probability at most $q/2^n$ over $q$ queries), $F(r) ⊕ m$ is a one-time pad. Security under chosen-plaintext attacks follows up to the distinguishing advantage of the pseudorandom function.
- **Authentication.** For $n$-bit messages, set $Mac_k(m) = F_k(m)$. A truly random function is uniform on any unqueried input, so forgery succeeds with probability $2^{−n}$; switching back to $F_k$ adds at most the distinguishing advantage. Longer messages are chained in blocks (for instance, length-prefixed CBC-MAC). Encrypt-then-MAC then yields encryption secure against chosen-ciphertext attacks.

### Digital Signatures: From Lamport to Merkle Trees

**Lamport one-time signature (1979).** Let $f$ be a one-way function and let messages have length $ℓ$ bits.

- Private key: $2ℓ$ random $n$-bit strings $x_{i,b}$ for $i = 1, …, ℓ$ and $b ∈ \{0, 1\}$;
- Public key: $y_{i,b} = f(x_{i,b})$;
- Signing $m = m_1 ⋯ m_{ℓ}$: release $σ = (x_{1,m_1}, …, x_{ℓ,m_{ℓ}})$;
- Verification: check $f(σ_i) = y_{i,m_i}$ for each $i$.

**Theorem.** If $f$ is a one-way function, Lamport signatures are unforgeable under a one-time chosen-message attack: an adversary that sees the public key, requests the signature on one chosen message $m$, and outputs a valid signature on some $m' ≠ m$ succeeds with only negligible probability.

Proof. Suppose adversary $A$ succeeds with probability $ε$. Build an inverter $I$ that receives $y = f(x)$ for an unknown random $x$:

1. Choose a random index $i^* ∈ \{1, …, ℓ\}$ and bit $b^* ∈ \{0, 1\}$. Generate $x_{i,b}$ and $y_{i,b}$ honestly for the other $2ℓ − 1$ slots, and set $y_{i^*,b^*} = y$.
2. Give the public key to $A$. When $A$ asks for the signature on $m$, abort if $m_{i^*} = b^*$; otherwise $I$ holds all required preimages and returns the signature.
3. Receive $(m', σ')$ from $A$. If the signature verifies and $m'_{i^*} = b^*$, then $f(σ'_{i^*}) = y$, so output $σ'_{i^*}$.

Because every $y_{i,b}$ is $f$ applied to a random input, $A$ sees a public key identically distributed to the real scheme, and $(i^*, b^*)$ is independent of $A$'s view. Imagine an idealized execution in which $I$ knows all preimages and never aborts; this is the real attack experiment, so $A$ forges with probability $ε$. Whenever it does, $m' ≠ m$, so let $i$ be the first position where $m'_i ≠ m_i$. With probability $1/(2ℓ)$, we have $(i^*, b^*) = (i, m'_i)$. In that event $m_{i^*} = m_i ≠ b^*$, so $I$ never needs $x_{i^*,b^*}$, the real and idealized executions coincide, and $I$ recovers a preimage of $y$. Thus $I$ succeeds with probability at least $ε/(2ℓ)$; by one-wayness of $f$, $ε$ must be negligible. ∎

The one-time restriction is essential: signing two messages that differ at bit $i$ exposes both preimages at position $i$.

**Merkle trees.** To sign many messages, Merkle placed $2^d$ one-time public keys at the leaves of a binary hash tree: each leaf is $h(pk_j)$, each internal node is the hash of its two concatenated children, and the public key is just the root. The $j$-th message is signed with the $j$-th one-time key, and the signature attaches $pk_j$ together with the $d$ sibling nodes along the path from that leaf to the root; the verifier checks the one-time signature and hashes up to the root. A forger must either forge under some one-time key (breaking Lamport) or present a different leaf and path hashing to the same root, which yields a collision in $h$ at some level. Hashing long messages before signing also relies on collision resistance.

**Using only one-way functions.** Collision-resistant hashing is stronger than one-way functions (see below). Naor and Yung observed in 1989 that if each hash key is chosen at random *after* the input to be hashed is fixed, only **target collision resistance** is needed: given a pre-chosen $x$ and a random key $k$, it is infeasible to find $x' ≠ x$ with $h_k(x') = h_k(x)$. They built such hashes from one-way permutations and modified the tree so every step relies only on target collision resistance; Rompel (1990) built them from any one-way function. The signer's state tracking which leaf has been used can also be eliminated by deriving each node's one-time key from its position via a pseudorandom function (Goldreich 1986).

**Theorem (Naor–Yung 1989; Rompel 1990).** If one-way functions exist, then digital signatures exist that are unforgeable under adaptive chosen-message attacks.

NIST's 2024 standard SLH-DSA (FIPS 205) is the practical descendant of this line: one-time and few-time signatures sit inside a multi-layer Merkle tree with keys derived by a pseudorandom function, requiring no state. Its security proof relies on specific properties of the underlying hash function rather than one-wayness alone.

### Commitments

A commitment acts like a locked box: the sender locks in a bit $b$ so the receiver cannot see it (hiding), and later opens it without being able to change the bit (binding).

**Construction (Naor 1991).** Let $G: \{0,1\}^n → \{0,1\}^{3n}$ be a pseudorandom generator. The receiver first sends a random string $r ∈ \{0,1\}^{3n}$. The sender picks a random seed $s$, sends $c = G(s)$ to commit to 0 or $c = G(s) ⊕ r$ to commit to 1, and later opens by revealing $b$ and $s$.

- **Hiding (computational).** Both $G(s)$ and $G(s) ⊕ r$ are indistinguishable from uniform strings, so $c$ reveals nothing about $b$.
- **Binding (statistical).** The sender can cheat if and only if there exist $s_0, s_1$ with $G(s_0) = G(s_1) ⊕ r$, i.e., $r = G(s_0) ⊕ G(s_1)$. At most $2^{2n}$ values of $r$ have this form, a fraction at most $2^{−n}$ of $\{0,1\}^{3n}$. Thus for random $r$, even an unbounded sender can cheat with probability at most $2^{−n}$. ∎

### The Converse: All These Primitives Imply One-Way Functions

Impagliazzo and Luby proved in 1989 that pseudorandom generators, symmetric encryption capable of encrypting messages longer than the key, digital signatures, and commitments each imply the existence of one-way functions. The two simplest cases:

- **Pseudorandom generators imply one-way functions.** First stretch the output to $2n$ bits by iteration; then $G$ itself is one-way. If $A$ finds a preimage of $G(s)$ with probability $ε$, the distinguisher "check whether $G(A(y)) = y$" outputs 1 with probability $ε$ on $y = G(s)$, whereas a random $2n$-bit string lies in the image of $G$ with probability at most $2^n/2^{2n} = 2^{−n}$.
- **Signatures imply one-way functions.** Map the random tape of key generation to the resulting public key. Inverting this map yields a random tape that produces the same public key, whose corresponding secret key produces valid signatures—constituting a forgery.

| Primitive | Built from one-way functions | Implies one-way functions |
|---|---|---|
| Pseudorandom generator | HILL 1999 | Yes |
| Pseudorandom function | GGM 1986, via PRG | Yes |
| Symmetric encryption, MAC | From PRF | Yes (Impagliazzo–Luby 1989) |
| Digital signatures | Lamport 1979; Naor–Yung 1989; Rompel 1990 | Yes |
| Commitments | Naor 1991, via PRG | Yes (Impagliazzo–Luby 1989) |
| Public-key encryption, key exchange | Impossible black-box (Impagliazzo–Rudich 1989) | Yes |
| Collision-resistant hashing | Impossible black-box (Simon 1998) | Yes |

The first five rows are mutually equivalent, each equivalent to the existence of one-way functions. The last two are strictly stronger, at least with respect to black-box constructions.

## What One-Way Functions Cannot Yield

### Key Exchange and Public-Key Encryption

Public-key cryptography accomplishes something symmetric cryptography cannot: two parties who have never met agree on a shared secret over an eavesdropped channel. Diffie and Hellman posed this problem in 1976 and introduced trapdoor one-way functions at the same time.

**Theorem (Impagliazzo–Rudich 1989).** Suppose the parties can access a "one-way function" only by querying a random function (a random oracle). If P = NP, any such key-exchange protocol can be broken by an eavesdropper making only polynomially many queries. Because a random oracle is one-way with overwhelming probability, any key-exchange construction that uses a one-way permutation only as a black box—with a black-box security reduction—would simultaneously prove P ≠ NP.

The intuition is straightforward: the only shared resource between the two parties is the random function, so any shared secret must derive from points queried by both. An eavesdropper with an NP oracle can infer those intersection points from the transcript and query them directly. Barak and Mahmoody pinned down the exact cost in 2009: if the two parties make $n$ queries in total, $O(n^2)$ queries suffice for the eavesdropper. This quadratic gap is tight, achieved by Merkle's "puzzles" (published 1978): Alice queries $n$ random points out of $n^2$ and publishes their outputs; Bob queries random points until after roughly $n$ tries he hits one of Alice's outputs, tells Alice which one, and both use its preimage as their shared key; an eavesdropper needs roughly $n^2/2$ queries on average to find that preimage. In a world with only one-way functions, key exchange can achieve at most a quadratic gap, whereas cryptography requires a super-polynomial gap.

### Collision-Resistant Hashing

A collision-resistant hash family selects a random compressing function $h_k$ for which it is infeasible to find $x ≠ x'$ with $h_k(x) = h_k(x')$. It implies one-way functions: if $h$ compresses $2n$ bits to $n$ bits, a preimage finder given $h(x)$ returns a preimage distinct from $x$ with probability roughly at least $1/2$, forming a collision. The converse fails:

**Theorem (Simon 1998).** There exists an oracle relative to which one-way permutations exist, yet collision-resistant hash functions do not.

The oracle consists of a random permutation together with a collision finder that takes any circuit querying the permutation and returns a random collision for it. One can show that the collision finder does not help invert the permutation, yet immediately breaks every candidate hash function. Hence black-box constructions from one-way permutations cannot produce collision-resistant hashing.

Concrete number-theoretic structures can. Damgård (1987) and Goldwasser, Micali, and Rivest (1988) built collision-resistant hashes from **claw-free permutation pairs**. Take a Blum integer $N = p q$ with $p ≡ 3 (mod 8)$ and $q ≡ 7 (mod 8)$, and define $f_0(x) = x^2 mod N$ and $f_1(y) = 4 y^2 mod N$ on the quadratic residues modulo $N$. A "claw" $f_0(x) = f_1(y)$ gives $x^2 ≡ (2y)^2$, so $x ≡ ±2y$ holds separately modulo $p$ and modulo $q$. Because $x$ has Jacobi symbol 1 while both $2y$ and $−2y$ have Jacobi symbol $−1$, the signs modulo $p$ and $q$ cannot match, so $gcd(x − 2y, N)$ is a nontrivial factor of $N$: finding a claw is equivalent to factoring. Discrete logarithms yield $H(a, b) = g^a u^b$ (a collision reveals the discrete logarithm of $u$), and Ajtai's lattice function $A x mod q$ is also collision-resistant (below).

### Where Trapdoors Come From

In practice, public-key cryptography rests on a handful of concrete structures:

- **RSA.** $x ↦ x^e mod N$, with trapdoor $d$. Inversion (the RSA problem) is no harder than factoring; whether it is as hard as factoring is unknown.
- **Rabin.** Squaring modulo a Blum integer, with trapdoor $(p, q)$. Inversion is equivalent to factoring: anyone who extracts square roots of random $r^2$ obtains $s ≠ ±r$ with probability $1/2$, and $gcd(r − s, N)$ splits $N$ ([Factoring and Cryptography](#/read/cryptography)).
- **Diffie–Hellman.** After publishing $g^a$ and $g^b$, both parties compute $g^{ab}$. This yields key exchange and ElGamal encryption, without itself being a trapdoor function.
- **Lattices.** Ajtai's function $f_A(x) = A x mod q$ (for short $x$) can be inverted—with preimages sampled from the right distribution—given a short basis of the lattice $\{z: A z ≡ 0 (mod q)\}$ (Gentry–Peikert–Vaikuntanathan 2008); Falcon, selected by NIST in 2022, uses this trapdoor. ML-KEM takes a different route: Regev's Learning with Errors encryption lets the private key recover the plaintext directly without going through a trapdoor function.

Thus public-key encryption does not require trapdoor **functions**: both Diffie–Hellman and LWE encryption dispense with them. Gertner, Malkin, and Reingold proved in 2001 that trapdoor functions cannot be built black-box from public-key encryption. Trapdoor permutations are sufficient for public-key encryption, not necessary. For the deployment, parameters, and best known attacks on these schemes today, see [Modern Cryptosystems and Their Mathematics](#/read/public-key-landscape).

### Impagliazzo's Five Worlds

In 1995 Impagliazzo classified "which world we live in" into five possibilities, separated precisely by the questions in this article:

| World | What holds | Cryptography available | Factoring |
|---|---|---|---|
| Algorithmica | P = NP, or NP is effectively easy in practice | None | Easy |
| Heuristica | NP is hard in the worst case, but easy on average over every efficiently samplable distribution | None | Easy on average for random moduli |
| Pessiland | Average-case hard NP problems exist, but no one-way functions | None | Easy on average for random moduli |
| Minicrypt | One-way functions exist, but no public-key encryption | Symmetric crypto, signatures, commitments | Easy on average for random Blum moduli (else Rabin yields PKE) |
| Cryptomania | Public-key encryption exists | Everything | Can be hard |

Factoring random moduli must be easy in Heuristica and Pessiland because hardness of products of random primes yields a one-way function (next section). It must also be easy in Minicrypt because Rabin squaring yields public-key encryption. Hence if random Blum moduli are genuinely hard to factor, we live in Cryptomania; the same holds if Learning with Errors on lattices is hard. Hardness of discrete logarithms alone yields only a one-way function; Diffie–Hellman requires the stronger Computational or Decisional Diffie–Hellman assumption.

Quantum computers alter the candidate list: [Shor's algorithm](#/algorithm/shor) puts factoring and discrete logarithms into quantum polynomial time. In a quantum world, the leading candidates for Cryptomania are lattices, and for Minicrypt are symmetric constructions such as hash functions.

## Candidate One-Way Functions

### Product of Two Random Primes

To make $f(p, q) = p q$ a one-way function, one must specify the input distribution. The definition requires uniform bit strings, whereas "random primes" are not uniform; the standard device is to treat the random coins used to sample primes as the input.

Let $GenMod(1^n)$ read $n$-bit odd integers sequentially from a random tape $ρ$, test each with a primality test that always accepts primes, take the first two integers $p, q$ that pass, and output $N = p q$ (outputting 0 if fewer than two pass in $n^2$ attempts). Define $f(ρ)$ to be this output.

**Proposition.** $f$ is a one-way function if and only if every probabilistic polynomial-time algorithm recovers $p$ and $q$ from $N$ produced by $GenMod$ with only negligible probability.

Proof. Given a factoring algorithm for $N$, one can directly construct a preimage: form a tape whose first block is $p$ and second block is $q$, padded with whatever coins the primality test needs; $GenMod$ then outputs $p q$. Conversely, given any preimage $ρ'$, re-running $GenMod$ on $ρ'$ yields two $n$-bit integers whose product is $N$; by unique factorization, they must be $p$ and $q$. The probability of outputting 0 is negligible. ∎

Thus "factoring is a one-way function" is a **distribution-dependent** assumption; choose the wrong distribution and it fails:

| How $p$ and $q$ are chosen | Consequence |
|---|---|
| Very close to each other | Fermat's difference of squares splits $N$ immediately ([Fermat's Difference of Squares](#/algorithm/fermat) in *Integer Factorization*) |
| $p − 1$ has only small prime factors | Pollard $p−1$ ([Pollard's p−1 Method](#/algorithm/pollard-p-minus-1) in *Integer Factorization*) |
| One is much smaller than the other | ECM's cost depends only on the smaller factor ([Elliptic Curve Method (ECM)](#/algorithm/ecm) in *Integer Factorization*) |
| Faulty randomness causing shared primes across moduli | Batch gcd ([Shared Prime Factors: Batch GCD](#/algorithm/batch-gcd) in *Integer Factorization*) |
| Primes with algebraic structure | ROCA ([ROCA: Structured Primes](#/algorithm/roca) in *Integer Factorization*) |
| Two independent uniform primes of equal bit length | Best known is the General Number Field Sieve, $L_N[1/3, 1.923]$ ([General Number Field Sieve (GNFS)](#/algorithm/gnfs) in *Integer Factorization*) |

Uniformly random primes avoid the first five rows with overwhelming probability. For instance, when $B$ is polynomial in $n$, the probability that $p − 1$ is $B$-smooth is smaller than the reciprocal of any polynomial in $n$. That is why modern standards no longer require "strong primes" (Rivest–Silverman). The US Digital Signature Standard FIPS 186 requires two primes of equal bit length satisfying $|p − q| > 2^{n/2 − 100}$, where $n$ is the bit length of $N$—a check that almost never fails for uniform random primes.

### Modular Exponentiation and Discrete Logarithms

$f_{p,g}(x) = g^x mod p$ is a candidate one-way function family parameterized by a prime $p$ and generator $g$; the elliptic-curve analogue is $x ↦ x P$.

Discrete logarithms enjoy a property that factoring lacks: **random self-reducibility within a fixed group**. Suppose $A$ computes discrete logarithms on an $ε$ fraction of elements in a group $⟨g⟩$ of order $m$. Given any target $y$, pick a random $r$; then $y' = y g^r$ is uniform in the group. If $A$ returns the discrete log $x'$ of $y'$, then $x = x' − r mod m$ is the discrete log of $y$, verifiable via $g^x = y$; repeating roughly $1/ε$ times suffices. Within a fixed group, average-case hardness and worst-case hardness coincide. RSA for fixed $N$ and $e$ has the same property, replacing $y$ by $y r^e$.

Factoring has no such reduction: given an arbitrary $N$, we do not know how to transform it into a random modulus while preserving knowledge of its original factors. Consequently, "random $N$ is hard to factor" and "the hardest $N$ is hard to factor" are distinct assumptions; cryptography needs the former; the converse implication from worst-case hardness is not known.

### Lattices: SIS and LWE

**SIS.** Fix parameters $n$, modulus $q$ (polynomial in $n$), and $m > n log_2 q$. Pick a random $A ∈ ℤ_q^{n × m}$ and set $f_A(x) = A x mod q$ for $x ∈ \{0,1\}^m$. Because $2^m > q^n$, $f_A$ is compressing, so collisions exist; any collision $x ≠ x'$ gives a nonzero short vector $z = x − x'$ with entries in $\{−1, 0, 1\}$ satisfying $A z ≡ 0 (mod q)$.

**Theorem (Ajtai 1996).** If an algorithm finds such short vectors for random $A$ with non-negligible probability, then there is a polynomial-time algorithm approximating the Shortest Independent Vectors Problem within a polynomial factor of $n$ on **every** $n$-dimensional lattice.

Hence if this approximate lattice problem is hard in the worst case, $f_A$ is collision-resistant and therefore one-way. This was the first worst-case-to-average-case reduction in cryptography.

**LWE.** Choose a random matrix $A ∈ ℤ_q^{m × n}$, a secret $s ∈ ℤ_q^n$, and a small error vector $e$. Given $(A, A s + e mod q)$, the problem is to recover $s$ or to distinguish the pair from uniform.

**Theorem (Regev 2005).** Let the error follow a discrete Gaussian of width roughly $α q$ with $α q > 2√n$. If average-case LWE can be solved efficiently, then there is a **quantum** algorithm approximating GapSVP and SIVP in the worst case within $Õ(n/α)$.

Peikert (2009) and Brakerski, Langlois, Peikert, Regev, and Stehlé (2013) gave classical reductions with different parameters. LWE directly yields public-key encryption (in Regev's same paper), and ML-KEM uses its module-lattice variant.

The approximation factor $Õ(n/α)$ in these reductions is at least of order $n$, while Aharonov and Regev showed that GapSVP with approximation factor $c√n$ or larger lies in NP ∩ coNP. Thus lattice cryptography is not based on NP-hardness either; its advantage is that average-case hardness reduces to worst-case hardness, so the way the random matrix is sampled introduces no extra assumption. Factoring has no analogous theorem.

### Hash Functions

Hash functions such as SHA-256 and SHA-3 are designed empirically by iterating a compression function or a fixed permutation to mix bits across rounds. Their one-wayness and collision resistance are not reduced to any mathematical problem; confidence comes from public cryptanalysis. Historically, collision resistance has fallen first: MD5 collisions were found in 2004 (Wang et al.), and the first full SHA-1 collision was published in 2017 (Stevens et al.), yet neither has a practical preimage attack—the best known preimage attack on MD5 still requires roughly $2^{123.4}$ operations. This aligns with Simon's separation: collision resistance is stronger and more fragile than one-wayness.

### Quantum Adversaries

| Candidate | Best classical attack | Quantum attack | Against a quantum adversary |
|---|---|---|---|
| Product of random primes, RSA, Rabin | General Number Field Sieve, subexponential time | Shor, polynomial time | No longer one-way |
| Discrete logs in finite fields and elliptic curves | NFS variants; Pollard ρ | Shor, polynomial time | No longer one-way |
| SIS, LWE | Lattice basis reduction, exponential time | No known substantial speedup | Leading candidate for OWFs and trapdoors |
| $n$-bit hash functions | Preimage $2^n$, collision $2^{n/2}$ | Grover preimage ≈ $2^{n/2}$, collision ≈ $2^{n/3}$ queries | Still believed one-way for large enough output |

The SIS and LWE row refers to unstructured lattices. Algebraically structured module lattices are an exception: in 2026 Anthropic published a quasi-polynomial-time quantum algorithm for Module-LWE, which wins only as the ring degree grows and does not affect the practical parameters of ML-KEM ([The 2026 Frontier](https://crypt.lookeng.cn/#/read/frontier)).

Against quantum adversaries, the definition changes to require that every polynomial-time quantum algorithm invert with only negligible probability. For why classical randomized simulation cannot replicate Shor's algorithm, see [Why Classical Simulation Cannot Replace Quantum Computation](#/read/quantum-simulation) in *Integer Factorization*. In quantum cryptography, one-way functions may not even be the minimal assumption: Kretschmer (2021) constructed a quantum oracle relative to which BQP = QMA—so every classical one-way function is quantumly invertible—while pseudorandom quantum states still exist.

## Frontier

### One-Way Functions and Meta-Complexity

The time-bounded Kolmogorov complexity $K^t(x)$ of a string $x$ is the length of the shortest program that outputs $x$ within $t(|x|)$ steps. Random strings have $K^t$ close to their length; strings with short descriptions, such as outputs of a pseudorandom generator, have small $K^t$. The study of how hard it is to compute computational complexity itself is called meta-complexity.

**Theorem (Liu–Pass 2020).** Let $t$ be a polynomial with $t(n) ≥ (1 + ε) n$ for a constant $ε > 0$. The following two statements are equivalent:

1. One-way functions exist;
2. $K^t$ is "mildly hard" on average: there exists a polynomial $p$ such that every probabilistic polynomial-time algorithm errs in computing $K^t$ on at least a $1/p(n)$ fraction of $n$-bit strings for all sufficiently large $n$.

Proof idea. For 1 ⇒ 2: outputs of a pseudorandom generator have short descriptions, so their $K^t$ is at most the seed length plus a constant, whereas almost all random strings have $K^t$ close to $n$. An algorithm computing $K^t$ correctly on almost all strings would distinguish the two; the subtlety is that it might err specifically on the tiny fraction of pseudorandom strings, which the proof handles via a generator with sufficiently large stretch. For 2 ⇒ 1: consider the function that takes a random length $ℓ$ and a program, and outputs $ℓ$ together with the output of the program truncated to $ℓ$ bits after $t$ steps. If this function fails to be even weakly one-way, one can find the shortest program producing most strings $x$, and thus compute $K^t(x)$.

This result has three consequences.

- It is the first characterization of one-way functions by a natural problem not engineered for cryptography: "do one-way functions exist?" becomes "is one concrete problem hard on average?"
- The decision version of $K^t$ lies in NP, witnessed by the short program. Liu and Pass (2022) gave a conditional NP-complete variant whose mild average-case hardness is likewise equivalent to the existence of one-way functions. The long-standing question of deriving one-way functions from NP ⊄ BPP thus becomes equivalent to establishing a worst-case-to-average-case reduction for that single NP-complete problem.
- Hirahara (2023) proved that one-way functions exist if and only if NP is hard in the worst case and a "distributional Kolmogorov complexity" problem is NP-hard under randomized reductions.

For factoring, these results provide a one-way chain of implications: average-case hardness of random moduli implies one-way functions exist, which implies $K^t$ is mildly hard on average. They neither yield factoring algorithms nor reduce factoring's hardness to anything else.

### How Hard Factoring Is on Average

What is currently known falls into three points.

1. **Known algorithms treat balanced semiprimes of the same size alike.** The heuristic cost of the General Number Field Sieve, $L_N[1/3, 1.923]$, depends only on the size of $N$; the rigorous bound $L_N[1/2, 1 + o(1)]$ ([Lenstra–Pomerance: Rigorous L[1/2]](#/algorithm/lenstra-pomerance) in *Integer Factorization*) holds for every $N$; ECM depends on the smaller prime factor. Under known algorithms, the hardest integers of a given bit length are products of two equal-sized random primes, with no visible gap between average and worst case within that family. This is an empirical observation about known algorithms, not a theorem.
2. **Neither random self-reducibility nor a worst-case-to-average-case reduction is known.** Discrete logarithms in a fixed group and RSA under a fixed modulus map arbitrary instances to random ones; lattices have Ajtai's and Regev's reductions. Factoring has neither: we do not know how to transform an arbitrary $N$ into a random $N'$ whose factors reveal the factors of $N$.
3. **Average-case lower bounds for restricted algorithm classes.** The article [From Primality Testing to Factoring](#/read/primality-to-factoring) in *Integer Factorization* computes explicit average-case probabilities: for a random balanced semiprime $N = p q$, letting $g = gcd(p − 1, q − 1)$, $u = (p − 1)/g$, and $v = (q − 1)/g$, a Fermat residue $a^{N−1}$ reveals a factor with probability exactly $1/u + 1/v − 2/(uv)$, which is negligible since $u$ and $v$ are typically of order $p$; any degree-$D$ polynomial in $K$ residues succeeds with probability at most $D(1/u + 1/v)$. That article also notes that witnesses produced when primality testing fails can be generated from $N$ alone, so factoring from a witness is just as hard as factoring from $N$. This is the classic cryptographic simulation argument: anything the adversary can synthesize on its own cannot help.

Saying that factoring "is" a one-way function therefore means precisely this: for the product of two uniformly random primes of equal bit length, no known classical polynomial-time algorithm factors it with non-negligible probability. It is an average-case assumption tested for nearly fifty years, reduced neither to the worst case nor to P ≠ NP.

## Open Questions

- Whether one-way functions exist at all—at least as hard as proving P ≠ NP.
- Whether NP ⊄ BPP implies the existence of one-way functions. By Liu–Pass and Hirahara, this is equivalent to a worst-case-to-average-case reduction for a Kolmogorov complexity problem; known barriers rule out only non-adaptive black-box reductions.
- Whether factoring admits a worst-case-to-average-case reduction: whether factoring a $1/n^c$ fraction of random balanced semiprimes implies factoring every balanced semiprime.
- Whether quantum-safe public-key encryption can be based on assumptions more general than lattices.

## References

Textbooks:

- O. Goldreich, *Foundations of Cryptography*, Vol. 1: Basic Tools (2001), Vol. 2: Basic Applications (2004), Cambridge University Press. Standard proofs of one-way functions, Yao amplification, hard-core bits, HILL, GGM, signatures, and commitments.
- J. Katz, Y. Lindell, *Introduction to Modern Cryptography*, 3rd ed., CRC Press, 2020. The GenMod formulation of factoring as a one-way function and the proof of Lamport signatures.

Papers:

- W. Diffie, M. E. Hellman, New directions in cryptography, *IEEE Trans. Inform. Theory* 22 (1976), 644–654.
- R. C. Merkle, Secure communications over insecure channels, *Comm. ACM* 21 (1978), 294–299.
- R. C. Merkle, M. E. Hellman, Hiding information and signatures in trapdoor knapsacks, *IEEE Trans. Inform. Theory* 24 (1978), 525–530.
- G. Brassard, A note on the complexity of cryptography, *IEEE Trans. Inform. Theory* 25 (1979), 232–233.
- L. Lamport, Constructing digital signatures from a one-way function, SRI International, CSL-98, 1979. [Microsoft Research](https://www.microsoft.com/en-us/research/publication/constructing-digital-signatures-one-way-function/)
- D. Angluin, L. G. Valiant, Fast probabilistic algorithms for Hamiltonian circuits and matchings, *J. Comput. System Sci.* 18 (1979), 155–193.
- A. C. Yao, Theory and applications of trapdoor functions, FOCS 1982, 80–91.
- A. Shamir, A polynomial time algorithm for breaking the basic Merkle–Hellman cryptosystem, FOCS 1982, 145–152.
- J. C. Lagarias, A. M. Odlyzko, Solving low-density subset sum problems, FOCS 1983; *J. ACM* 32 (1985), 229–246. M. J. Coster, A. Joux, B. A. LaMacchia, A. M. Odlyzko, C. P. Schnorr, J. Stern, Improved low-density subset sum algorithms, *Comput. Complexity* 2 (1992), 111–128.
- M. Blum, S. Micali, How to generate cryptographically strong sequences of pseudo-random bits, *SIAM J. Comput.* 13 (1984), 850–864.
- O. Goldreich, S. Goldwasser, S. Micali, How to construct random functions, *J. ACM* 33 (1986), 792–807.
- O. Goldreich, Two remarks concerning the Goldwasser–Micali–Rivest signature scheme, CRYPTO '86, LNCS 263 (1987).
- I. Damgård, Collision free hash functions and public key signature schemes, EUROCRYPT '87, LNCS 304 (1988); S. Goldwasser, S. Micali, R. L. Rivest, A digital signature scheme secure against adaptive chosen-message attacks, *SIAM J. Comput.* 17 (1988), 281–308.
- O. Goldreich, L. A. Levin, A hard-core predicate for all one-way functions, STOC 1989, 25–32.
- M. Naor, M. Yung, Universal one-way hash functions and their cryptographic applications, STOC 1989, 33–43.
- R. Impagliazzo, S. Rudich, Limits on the provable consequences of one-way permutations, STOC 1989, 44–61.
- R. Impagliazzo, M. Luby, One-way functions are essential for complexity based cryptography, FOCS 1989, 230–235.
- R. C. Merkle, A certified digital signature, CRYPTO '89, LNCS 435 (1990), 218–238.
- J. Rompel, One-way functions are necessary and sufficient for secure signatures, STOC 1990, 387–394.
- M. Naor, Bit commitment using pseudorandomness, *J. Cryptology* 4 (1991), 151–158.
- R. Impagliazzo, A personal view of average-case complexity, 10th IEEE Structure in Complexity Theory Conference, 1995, 134–147. [PDF](https://www.cs.columbia.edu/~tal/3261/Impagliazzo5worlds.pdf)
- M. Ajtai, Generating hard instances of lattice problems, STOC 1996, 99–108.
- D. R. Simon, Finding collisions on a one-way street: can secure hash functions be based on general assumptions?, EUROCRYPT '98, LNCS 1403, 334–345.
- J. Håstad, R. Impagliazzo, L. A. Levin, M. Luby, A pseudorandom generator from any one-way function, *SIAM J. Comput.* 28 (1999), 1364–1396.
- R. L. Rivest, R. D. Silverman, Are 'strong' primes needed for RSA?, IACR ePrint 2001/007.
- Y. Gertner, T. Malkin, O. Reingold, On the impossibility of basing trapdoor functions on trapdoor predicates, FOCS 2001, 126–135.
- A. Bogdanov, L. Trevisan, On worst-case to average-case reductions for NP problems, FOCS 2003; *SIAM J. Comput.* 36 (2006). [ECCC](https://eccc.weizmann.ac.il/report/2005/015/)
- D. Aharonov, O. Regev, Lattice problems in NP ∩ coNP, *J. ACM* 52 (2005), 749–765. [PDF](https://cims.nyu.edu/~regev/papers/cvpconp.pdf)
- O. Regev, On lattices, learning with errors, random linear codes, and cryptography, STOC 2005; *J. ACM* 56 (2009), Article 34. [PDF](https://cims.nyu.edu/~regev/papers/qcrypto.pdf)
- X. Wang, H. Yu, How to break MD5 and other hash functions, EUROCRYPT 2005; Y. Sasaki, K. Aoki, Finding preimages in full MD5 faster than exhaustive search, EUROCRYPT 2009; M. Stevens, E. Bursztein, P. Karpman, A. Albertini, Y. Markov, The first collision for full SHA-1, CRYPTO 2017.
- A. Akavia, O. Goldreich, S. Goldwasser, D. Moshkovitz, On basing one-way functions on NP-hardness, STOC 2006, 701–710. [Author's page](https://www.wisdom.weizmann.ac.il/~oded/p_aggm.html)
- C. Gentry, C. Peikert, V. Vaikuntanathan, Trapdoors for hard lattices and new cryptographic constructions, STOC 2008, 197–206.
- C. Peikert, Public-key cryptosystems from the worst-case shortest vector problem, STOC 2009; Z. Brakerski, A. Langlois, C. Peikert, O. Regev, D. Stehlé, Classical hardness of learning with errors, STOC 2013.
- B. Barak, M. Mahmoody, Merkle puzzles are optimal: an $O(n^2)$-query attack on any key exchange from a random oracle, CRYPTO 2009. [arXiv](https://arxiv.org/abs/0801.3669)
- Y. Liu, R. Pass, On one-way functions and Kolmogorov complexity, FOCS 2020. [arXiv](https://arxiv.org/abs/2009.11514); On one-way functions from NP-complete problems, CCC 2022.
- W. Kretschmer, Quantum pseudorandomness and classical complexity, TQC 2021. [arXiv](https://arxiv.org/abs/2103.09320)
- S. Hirahara, Capturing one-way functions via NP-hardness of meta-complexity, STOC 2023. [ECCC](https://eccc.weizmann.ac.il/report/2023/037/)

Standards:

- NIST FIPS 186-5, Digital Signature Standard, 2023 (RSA prime generation requirements); NIST FIPS 205, Stateless Hash-Based Digital Signature Standard (SLH-DSA), 2024.
