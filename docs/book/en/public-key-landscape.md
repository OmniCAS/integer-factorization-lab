# Today's Cryptosystems and Their Mathematics

A single encrypted network connection relies on four classes of cryptography at once: key exchange lets two strangers agree on a secret, digital signatures prove who the other party is, symmetric ciphers encrypt and authenticate the data using that shared secret, and hash functions bind the steps together. The public-key half rests on only a handful of mathematical problems: integer factoring (RSA), discrete logarithms over finite fields and elliptic curves (Diffie–Hellman, DSA, ECDSA, Ed25519), and—for post-quantum standards—learning with errors on lattices, hash functions, and error-correcting codes. Shor's algorithm on a quantum computer solves the first two families, which is why the ongoing transition replaces the public-key layer with the latter three; symmetric ciphers and hash functions face only Grover's square-root speedup, where longer keys suffice.

[Factoring and Cryptography](#/read/cryptography) covers how RSA depends on factoring, where it is deployed, what failures have occurred in practice, and the migration schedule. Here we survey all mainstream systems: how each generates keys, encrypts or signs, why it is correct, what problem its security rests on, what the best known attacks cost, and how each fares against quantum computers. The final section maps applications, algorithms, hard problems, and branches of mathematics, and locates the Riemann hypothesis within that map.

## Cryptography Inside an HTTPS Connection

A TLS 1.3 handshake (RFC 8446, 2018; RFC 9846 of July 2026 is a revision of the same version) proceeds in four steps:

1. The client lists supported algorithms and includes an ephemeral key-exchange public key.
2. The server replies with its own ephemeral public key. Both sides independently derive the same shared secret and use HKDF to expand it into handshake keys and subsequent traffic keys.
3. The server sends its certificate chain and uses the certificate's private key to sign the hash of all handshake messages so far, proving that the ephemeral public key genuinely comes from this server.
4. Both sides authenticate the entire handshake transcript with HMAC (Finished messages); all subsequent application data is protected by symmetric authenticated encryption.

| Stage | Role | Common Algorithms | Mathematical Basis |
|---|---|---|---|
| Key exchange | Agree on a shared secret using fresh ephemeral keys per connection | ECDHE over X25519 or P-256; hybrid X25519 with ML-KEM-768; occasionally finite-field ffdhe groups | Elliptic-curve discrete logarithm; Module Learning With Errors |
| Certificates and signatures | Certificate authorities sign certificates; server signs the handshake transcript | ECDSA over P-256, RSA-PSS, Ed25519 | Elliptic-curve discrete logarithm; integer factoring |
| Key derivation and handshake authentication | Derive directional traffic keys from the shared secret; authenticate the handshake | HKDF and HMAC based on SHA-256 or SHA-384 | Hash functions |
| Data encryption and authentication | Encrypt each record and attach a 16-byte authentication tag | AES-128-GCM, AES-256-GCM, ChaCha20-Poly1305 | Arithmetic in $\mathbb F_{2^8}$, $\mathbb F_{2^{128}}$, and modulo $2^{130} − 5$ |

TLS 1.3 removed the static RSA and static Diffie–Hellman key exchanges of earlier versions. Every key exchange uses ephemeral keys, providing forward secrecy: even if the server's long-term private key leaks later, previously recorded sessions cannot be decrypted. Mandatory-to-implement primitives are TLS_AES_128_GCM_SHA256, key exchange over P-256, RSA signatures, and ECDSA signatures over P-256; X25519 is specified as "SHOULD" be supported.

This division of labor is dictated by speed: public-key operations are orders of magnitude slower than symmetric operations, so they run only a few times during the handshake, while bulk data goes to AES or ChaCha20. Failure modes also differ: breaking key exchange exposes that session, breaking signatures allows impersonating the server, whereas symmetric ciphers can only be attacked key by key.

## Security Strength: A Yardstick Across Schemes

Saying a scheme provides $b$ bits of security strength means the best known attack requires roughly $2^b$ basic operations, comparable to brute-forcing a $b$-bit symmetric key. NIST SP 800-57 Part 1 (Rev. 5, 2020) gives the following alignment:

| Security Strength | Symmetric Cipher | Finite-Field DH, DSA ($p$ / $q$ bit lengths) | RSA Modulus | Elliptic-Curve Group Order |
|---|---|---|---|---|
| ≤ 80 | 2TDEA | 1024 / 160 | 1024 | 160–223 |
| 112 | 3TDEA | 2048 / 224 | 2048 | 224–255 |
| 128 | AES-128 | 3072 / 256 | 3072 | 256–383 |
| 192 | AES-192 | 7680 / 384 | 7680 | 384–511 |
| 256 | AES-256 | 15360 / 512 | 15360 | ≥ 512 |

The same document stipulates that combinations below 112 bits are disallowed for new encryption and signing; 112 bits is acceptable through 2030, and from 2031 onward newly applied protection requires at least 128 bits. A note beneath the table warns that if quantum computing becomes practical, these estimates will change substantially.

The wide divergence across columns reflects how the best attack costs grow.

- For symmetric keys and elliptic curves, the best attacks take exponential time: searching a $k$-bit key takes $2^k$ steps, and Pollard's ρ on a curve group of order $n$ takes roughly $\sqrt n$ steps. Thus 128-bit strength corresponds to a 128-bit symmetric key and a 256-bit curve.
- For RSA and finite fields, the best attack is the subexponential number field sieve, with cost

  $$L_N[1/3, 1.923] = exp((1.923 + o(1)) (ln N)^{1/3} (ln ln N)^{2/3}).$$

  In the FIPS 140-3 Implementation Guidance, NIST converts modulus length via

$$x = (1.923 · (L ln 2)^{1/3} · (ln(L ln 2))^{2/3} − 4.69) / ln 2,$$

where $L$ is the modulus bit length, $x$ is the equivalent symmetric key size in bits, and $−4.69$ calibrates for the omitted $o(1)$ term. Substituting 2048, 3072, 7680, and 15360 yields 110, 132, 196, and 263, which round to the tiers in the table above. Doubling security strength from 128 bits to 256 bits merely doubles an elliptic curve from 256 bits to 512 bits, whereas RSA must grow from 3072 bits to 15360 bits.

Post-quantum standards do not quote bit counts; instead they use five security categories. Categories 1, 3, and 5 mean breaking the scheme is at least as hard as exhaustive key search on AES-128, AES-192, and AES-256, respectively; categories 2 and 4 mean it is at least as hard as finding a collision in SHA-256 and SHA-384. Because the comparison is over resources in any realistic computational model, it does not reduce to a single number.

## Symmetric Cryptography

### AES: Every Byte Is a Finite-Field Element

AES (FIPS 197, published 2001, text updated 2023) arranges a 128-bit block as a 4×4 matrix of bytes and runs 10, 12, or 14 rounds for 128-, 192-, or 256-bit keys. Each round performs four steps:

- SubBytes: pass each byte independently through the same S-box;
- ShiftRows: cyclically shift row $i$ left by $i$ bytes;
- MixColumns: multiply each column by a fixed 4×4 matrix;
- AddRoundKey: bitwise XOR with a round key derived from the master key.

An extra AddRoundKey precedes the first round, and the final round omits MixColumns.

Finite fields serve here as a concrete computational tool. A byte $b_7 b_6 … b_0$ is viewed as a polynomial $b_7 x^7 + ⋯ + b_1 x + b_0$ over $\mathbb F_2$, with arithmetic taken modulo $m(x) = x^8 + x^4 + x^3 + x + 1$. Because $m$ is irreducible, the 256 bytes form the field $\mathbb F_{2^8}$: addition is XOR, multiplication is polynomial multiplication modulo $m$, and every nonzero byte has a multiplicative inverse.

- **The S-box** first takes the inverse $b ↦ b^{−1}$ (with $0 ↦ 0$), then applies an affine transformation over $\mathbb F_2$. Inversion is highly nonlinear: for any nonzero input difference $Δ$ and output difference $Δ'$, the equation $S(x ⊕ Δ) ⊕ S(x) = Δ'$ has at most 4 solutions, bounding differential propagation probability by $4/256 = 2^{−6}$; linear approximation correlation is similarly bounded by $2^{−3}$. The affine layer preserves these bounds while eliminating fixed points and disrupting the clean algebraic structure of pure field inversion.
- **MixColumns** treats a column of 4 bytes as a degree-3 polynomial with coefficients in $\mathbb F_{2^8}$ and multiplies it by $a(x) = \{03\} x^3 + \{01\} x^2 + \{01\} x + \{02\}$ modulo $x^4 + 1$. Because $a(x)$ is invertible in this ring, the step can be undone. Its matrix is the generator matrix of an MDS code: across the 4 input bytes and 4 output bytes of a column, any nonzero difference affects at least 5 bytes.

Together, these two steps underpin the proof of AES's resistance to differential and linear cryptanalysis. The designers' "wide trail strategy" proves that any four-round differential or linear trail passes through at least 25 active S-boxes; each contributes at most $2^{−6}$, so the full trail probability is at most $2^{−150}$, well below $2^{−128}$.

**Attacks.** The best single-key attack on full AES is the 2011 biclique attack: roughly $2^{126.1}$ for AES-128, $2^{189.7}$ for AES-192, and $2^{254.4}$ for AES-256—only a small constant factor faster than exhaustive search, with no practical impact. Real-world risk lies in implementation: table-lookup software implementations leak keys via cache timing, which is why modern processors include dedicated AES instructions.

**Quantum.** Grover's algorithm reduces searching $2^k$ keys to roughly $2^{k/2}$ AES evaluations. However, those evaluations must run sequentially on an error-corrected quantum computer and parallelize poorly, making the actual cost far higher than $2^{64}$. The lowest post-quantum tier (Category 1) uses exhaustive search on AES-128 as its benchmark; data requiring long-term confidentiality normally uses AES-256.

### ChaCha20: Addition, XOR, and Rotation Only

ChaCha20 (RFC 8439, 2018) is a stream cipher: it expands a key into a pseudorandom byte stream and XORs it with the plaintext. Its state consists of sixteen 32-bit words: 4 constants, 8 key words (a 256-bit key), 1 block counter, and 3 nonce words (96 bits). The core is the "quarter round" acting on four words $a, b, c, d$:

```text
a += b; d ^= a; d <<<= 16;
c += d; b ^= c; b <<<= 12;
a += b; d ^= a; d <<<= 8;
c += d; b ^= c; b <<<= 7;
```

Applying this to the four columns and then to the four diagonals counts as two rounds; the cipher executes 20 rounds in total. Finally, the result is added wordwise to the initial state to produce 64 bytes of keystream, and the counter increments for the next block. That final addition makes the transformation irreversible; without it, an attacker could invert the rounds from the output to recover the key.

Its nonlinearity comes from mixing two incompatible algebraic structures: addition modulo $2^{32}$, and XOR plus bit rotation over $\mathbb F_2^{32}$. Because it uses no lookup tables, it is fast and naturally constant-time on devices lacking AES hardware instructions; TLS 1.3 includes it as the alternative to AES-GCM. Published attacks reach at most 7 and 7.5 rounds, far short of 20. Against quantum computers its standing matches AES-256.

### Authenticated Encryption: GCM and Poly1305

Encryption alone is not enough. In counter mode, flipping a bit in the ciphertext flips the same bit in the decrypted plaintext, allowing targeted tampering without knowing the key. Authenticated encryption attaches a tag to every message so altered ciphertexts are rejected.

GCM (NIST SP 800-38D, 2007) encrypts with AES in counter mode and authenticates via polynomial evaluation over $\mathbb F_{2^{128}} = \mathbb F_2[x]/(x^{128} + x^7 + x^2 + x + 1)$. Let $H = E_K(0^{128})$, the AES encryption of the all-zero block. Splitting associated data, ciphertext, and lengths into 128-bit blocks $X_1, …, X_m$, define

$$GHASH_H = X_1 H^m + X_2 H^{m−1} + ⋯ + X_m H,$$

and compute the tag $T = GHASH_H ⊕ E_K(J_0)$, where $J_0$ is derived from a 96-bit nonce.

**Why forgery is hard.** For two distinct messages, the difference of their GHASH values is a nonzero polynomial in $H$ of degree at most $m$, which has at most $m$ roots in the field. Because $H$ looks random to an attacker, a single forgery attempt succeeds with probability roughly $m / 2^{128}$. Meanwhile, $E_K(J_0)$ masks the GHASH output like a one-time pad.

**Nonces must never repeat.** If two messages under the same key share $J_0$, adding their tags cancels $E_K(J_0)$ and yields a polynomial with known coefficients that has $H$ as a root. Finding its roots in the finite field recovers $H$, allowing arbitrary forgeries thereafter. SP 800-38D therefore requires unique nonces; with randomly generated nonces, a single key may be used at most $2^{32}$ times.

Poly1305 (RFC 8439) moves the same idea to a prime field: message blocks are treated as integers modulo $p = 2^{130} − 5$ and evaluated as a polynomial at a secret point to produce a 16-byte tag. Paired with ChaCha20, it forms ChaCha20-Poly1305.

### Hash Functions: SHA-2 and SHA-3

A hash function compresses an arbitrarily long input into a fixed-length digest, requiring preimage resistance (given a digest, no input can be found), second-preimage resistance, and collision resistance (no two inputs with the same digest can be found). For an $n$-bit output, generic preimage search takes roughly $2^n$ evaluations, whereas collision search takes only about $2^{n/2}$ by the birthday paradox: $2^{n/2}$ random inputs form roughly $2^{n−1}$ pairs, each colliding with probability $2^{−n}$. A 256-bit digest therefore provides 128-bit collision resistance.

**SHA-2: Merkle–Damgård construction.** SHA-256 (FIPS 180-4) pads the message (a 1 bit, zero bits, and the 64-bit message length) to a multiple of 512 bits, splits it into blocks $M_1, …, M_t$, and iterates a compression function $h_i = f(h_{i−1}, M_i)$ from a fixed initial value $h_0$ to output $h_t$; internally, $f$ runs 64 rounds.

This construction comes with a reduction: if $f$ is collision-resistant, so is the full hash function. Suppose $M ≠ M'$ produce the same digest, and compare backwards from the last block. If some step has distinct inputs to $f$ yielding the same output, that gives a collision in $f$; otherwise every step had identical inputs, forcing the padded blocks to be identical and contradicting $M ≠ M'$. Including the length in the padding guarantees that messages of different lengths differ in the final block.

Its weakness is length extension: because the digest is the final internal state, knowing $H(M)$ and the length of $M$ suffices—without knowing $M$—to compute the digest of $M$ followed by its padding and any suffix $M'$. Consequently $H(\text{Key} ‖ \text{Message})$ cannot be used as a message authentication code; HMAC is used instead. The preceding generation, SHA-1 (160 bits), had its first practical collision found in 2017 using roughly $2^{63.1}$ SHA-1 evaluations.

**SHA-3: Sponge construction.** SHA-3 (FIPS 202, 2015), derived from Keccak, uses a single fixed 24-round permutation $f$ on a 1600-bit state split into an $r$-bit "rate" and a $c$-bit "capacity" with $r + c = 1600$. During absorption, each $r$-bit block of input is XORed into the rate and followed by $f$; during squeezing, the rate is output and followed by $f$. Because the capacity never interacts directly with the outside, length extension does not occur; if $f$ behaves like a random permutation, generic attacks cost roughly $2^{c/2}$. SHA3-256 sets $c = 512$ and $r = 1088$. The extendable-output functions SHAKE128 and SHAKE256 use the same sponge to produce arbitrary output lengths, and ML-KEM and ML-DSA use them to expand short seeds into matrices and pseudorandom streams.

Neither SHA-2 nor SHA-3 has any practical attack. On a quantum computer, Grover's algorithm reduces preimage search to $2^{n/2}$; quantum collision-finding algorithms theoretically use about $2^{n/3}$ operations, but require quantum memory of the same size, leaving their total cost no better than classical birthday search.

## RSA

The construction of RSA, its correctness proof, its relationship to factoring, and its deployments are covered in [Factoring and Cryptography](#/read/cryptography). Within this broader landscape:

- The standard is PKCS #1 v2.2 (RFC 8017): OAEP padding for encryption and PSS padding for signatures. TLS 1.3 handshake signatures with RSA must use PSS; legacy PKCS #1 v1.5 signatures remain only in certificates.
- Security depends on factoring. The best classical attack is the number field sieve (see [Number Field Sieve (GNFS)](#/algorithm/gnfs) in *Integer Factorization*); 128-bit strength requires a 3072-bit modulus, making both public key and signature 384 bytes.
- In TLS 1.3, RSA survives only for signatures.
- On a quantum computer, Shor's algorithm applies (see [Shor](#/algorithm/shor) in *Integer Factorization*). A 2025 estimate projects factoring RSA-2048 in under a week with fewer than one million noisy physical qubits.

## Finite-Field Discrete Logarithms: Diffie–Hellman and DSA

### Diffie–Hellman

Proposed by Diffie and Hellman in 1976: choose a large prime $p$ and an element $g$ of prime order $q$ in the multiplicative group $\mathbb F_p^×$, and publish $(p, q, g)$.

- Alice picks a random $a$ and sends $A = g^a mod p$; Bob picks a random $b$ and sends $B = g^b mod p$.
- Alice computes $B^a$ and Bob computes $A^b$; both obtain $g^{ab} mod p$.

Correctness uses only the law of exponents $(g^b)^a = (g^a)^b$. An eavesdropper sees $g^a$ and $g^b$ and wants $g^{ab}$; the best known method is to recover $a$ first—the **discrete logarithm problem**: given $g$ and $h = g^a$, find $a$. Unauthenticated Diffie–Hellman does not stop an active man-in-the-middle, who simply runs a separate exchange with each side, so protocols always pair it with signatures.

**Choosing the group.** If the order of $g$ has small prime factors, the Pohlig–Hellman algorithm decomposes the discrete logarithm into smaller problems over each prime factor, so $q$ must be a large prime; TLS's ffdhe groups (RFC 7919) use safe primes $p = 2q + 1$. In any group of order $q$, Pollard's ρ takes roughly $\sqrt q$ steps, so 128-bit strength requires $q$ to be at least 256 bits. What actually forces $p$ to be much larger is index calculus, which works specifically in $\mathbb F_p$.

### Index Calculus and the Number Field Sieve

Elements of $\mathbb F_p$ can be represented as integers smaller than $p$, and integers have size and factor into primes—the same structure exploited by factoring algorithms (for smooth numbers, see [Smooth Numbers: Which Estimates Are Theorems](#/read/smooth-numbers) in *Integer Factorization*). Fix a factor base of primes $ℓ_1, …, ℓ_k$ up to a bound $B$.

1. **Relation collection.** Pick random $e$; whenever $g^e mod p$ happens to be $B$-smooth, $g^e ≡ ∏ ℓ_i^{c_i} (mod p)$, and taking discrete logarithms base $g$ yields a linear equation $e ≡ ∑ c_i log_g ℓ_i (mod q)$.
2. **Linear algebra.** Once equations outnumber unknowns, solve modulo $q$ for every $log_g ℓ_i$.
3. **Individual logarithm (descent).** For a target $h$, find $e$ such that $h g^e mod p$ is smooth, $h g^e ≡ ∏ ℓ_i^{d_i}$, giving $log_g h ≡ ∑ d_i log_g ℓ_i − e (mod q)$.

This basic form runs in subexponential time $L_p[1/2]$. Moving relation collection into number fields gives the number field sieve, reducing the cost to the same $L_p[1/3, (64/9)^{1/3}] ≈ L_p[1/3, 1.923]$ as integer factoring (see [Number Field Sieve (GNFS)](#/algorithm/gnfs) in *Integer Factorization*).

Crucially, steps 1 and 2 depend only on $p$, not on the target $h$. After one expensive precomputation for a fixed $p$, each individual logarithm is cheap. If many servers share the same $p$, a single precomputation breaks all of them.

### Logjam

The 2015 Logjam attack (Adrian et al.) turned that observation into a live exploit.

- U.S. export controls of the 1990s left behind 512-bit "export-grade" Diffie–Hellman cipher suites. In 2015, 8.4% of the Alexa top one million HTTPS sites still supported them, and 82% of those servers shared the exact same 512-bit prime.
- Using CADO-NFS, the authors ran a 7-day precomputation for each of three 512-bit primes (including the two most common), after which solving an individual discrete logarithm took a median time of 70 seconds. A man-in-the-middle downgraded connections to export grade and solved for the ephemeral private key before the handshake timed out.
- For a 1024-bit prime, they estimated precomputation at roughly 45 million core-years—substantially cheaper with custom hardware and within state-level budgets—and breaking the single most common 1024-bit group would passively decrypt 18% of popular HTTPS sites.

Browsers subsequently rejected short groups, and TLS 1.3 permits only the 2048-bit and larger ffdhe groups of RFC 7919. In practice, key exchange has almost completely moved to elliptic curves. The largest public prime-field discrete logarithm record is a 795-bit (240-digit) prime from December 2019; the same team factored RSA-240 alongside it, finding the discrete logarithm only about three times harder.

### DSA

DSA (standardized as FIPS 186 in 1994) is a finite-field signature scheme. Private key $x$, public key $y = g^x mod p$.

- **Signing.** Choose a fresh random $k$, set $r = (g^k mod p) mod q$ and $s = k^{−1}(H(m) + x r) mod q$; the signature is $(r, s)$.
- **Verification.** Set $w = s^{−1} mod q$, $u_1 = H(m) w$, $u_2 = r w$, and check that $(g^{u_1} y^{u_2} mod p) mod q = r$.

Correctness: $u_1 + x u_2 = w (H(m) + x r) ≡ k (mod q)$, so $g^{u_1} y^{u_2} = g^{u_1 + x u_2} = g^k$.

Reusing $k$ exposes the private key immediately: two signatures share the same $r$, so $s_1 − s_2 ≡ k^{−1}(H(m_1) − H(m_2))$, which yields $k$, and $s_1$ then yields $x$. The ECDSA incident below happened in exactly this way.

FIPS 186-5 (February 2023) no longer approves DSA for signature generation, permitting it only to verify legacy signatures; ECDSA and EdDSA have taken its place. On a quantum computer, Shor's algorithm solves finite-field discrete logarithms as well.

## Elliptic Curves

### The Group Law

Fix a prime $p > 3$ and $a, b ∈ \mathbb F_p$ with $4a^3 + 27b^2 ≠ 0$. The points on the curve $E: y^2 = x^3 + a x + b$, together with a point at infinity $O$, form an abelian group:

- $O$ is the identity, and the inverse of $P = (x, y)$ is $(x, −y)$;
- the line through $P$ and $Q$ intersects the curve at a third point $R$, and we define $P + Q = −R$.

Algebraically, take the secant slope $λ = (y_2 − y_1)/(x_2 − x_1)$ when $P ≠ ±Q$, or the tangent slope $λ = (3x_1^2 + a)/(2y_1)$ when $P = Q$; then

$$x_3 = λ^2 − x_1 − x_2, \quad y_3 = λ(x_1 − x_3) − y_1.$$

The formulas use only field addition, subtraction, multiplication, and division. Commutativity is immediate; associativity can be checked directly (a tedious polynomial identity) or deduced by identifying points with the divisor class group of the curve. Hasse's theorem bounds the number of points by $|#E(\mathbb F_p) − (p + 1)| ≤ 2\sqrt p$.

Scalar multiplication $[k]P = P + ⋯ + P$ ($k$ times) takes roughly $2 log_2 k$ group operations via double-and-add. Going the other way—finding $k$ from $P$ and $Q = [k]P$—is the **elliptic-curve discrete logarithm problem** (ECDLP).

### ECDH and X25519

ECDH transplants Diffie–Hellman onto a curve: publish a base point $G$ of prime order $n$; Alice sends $[a]G$, Bob sends $[b]G$, and both compute $[ab]G$.

X25519 (RFC 7748, 2016) is the most widely deployed key exchange today. It uses Curve25519 in Montgomery form, $v^2 = u^3 + 486662 u^2 + u$, over $p = 2^{255} − 19$; the base point has $u = 9$ and generates a subgroup of prime order

$$ℓ = 2^{252} + 277 42317 77737 23535 35851 93779 08836 48493,$$

with total curve order $8ℓ$. Several mathematical choices stand out:

- **$u$-coordinate only.** The $u$-coordinate of $[k]P$ can be computed from $u$-coordinates alone via the Montgomery ladder, which performs the same sequence of operations for every bit so execution time does not depend on the secret.
- **Scalar clamping.** In the 32-byte random private key, the lowest 3 bits are cleared so the scalar is a multiple of 8 (eliminating the small subgroup of order 8), while the highest bit is cleared and the second-highest set so the ladder has fixed length.
- **Fast modular reduction.** Because $p = 2^{255} − 19$ is close to a power of 2, reduction modulo $p$ requires only bit shifts and multiplication by 19.

Both the public key and the shared secret are 32 bytes.

### ECDSA and Ed25519

ECDSA is the elliptic-curve counterpart of DSA: private key $d$, public key $Q = [d]G$; to sign, pick a random $k$, set $r = x([k]G) mod n$ and $s = k^{−1}(H(m) + d r) mod n$; verification checks that the $x$-coordinate of $[H(m) s^{−1}]G + [r s^{−1}]Q$ modulo $n$ equals $r$, by the same algebra as DSA. Website certificates most commonly use the P-256 curve $y^2 = x^3 − 3x + b$ over $p = 2^{256} − 2^{224} + 2^{192} + 2^{96} − 1$.

A lesson on nonces: in 2010 researchers found that Sony's PlayStation 3 firmware signing reused the exact same $k$ every time, allowing the private key to be computed from two signatures.

Ed25519 (RFC 8032, 2017) uses Schnorr-style signatures and makes the nonce deterministic. Its curve is the twisted Edwards curve $−x^2 + y^2 = 1 + d x^2 y^2$ with $d = −121665/121666$, birationally equivalent to Curve25519. A 32-byte private seed is expanded via SHA-512 into a scalar $s$ and a prefix; the public key is $A = [s]B$.

- **Signing.** Compute $r = H(\text{prefix} ‖ M)$, $R = [r]B$, $k = H(R ‖ A ‖ M)$, and $S = (r + k s) mod ℓ$; the signature $(R, S)$ is 64 bytes.
- **Verification.** Check $[8][S]B = [8]R + [8][k]A$.
- **Correctness.** $[S]B = [r]B + [k s]B = R + [k]A$; multiplying both sides by 8 clears any small-subgroup component.

Because $r$ is determined by the secret prefix and the message without calling a random number generator, the same message always produces the same signature, preventing PlayStation 3–style failures. The public key is 32 bytes.

### ECDLP and Pollard's ρ

For general elliptic curves, the best known algorithms are generic: they treat the group as a black box, using only group operations and equality tests. Pollard's ρ runs a pseudorandom walk $X_{i+1} = F(X_i)$, keeping each point represented as $X_i = [a_i]P + [b_i]Q$. Because the group is finite, the walk must repeat; once $X_i = X_j$ with $b_i ≠ b_j$, we have $[a_i − a_j]P = [b_j − b_i]Q = [k(b_j − b_i)]P$, so

$$k ≡ (a_i − a_j)(b_j − b_i)^{−1} (mod n).$$

By the birthday paradox, a repeat occurs after an expected $\sqrt{πn/2}$ steps; exploiting the fact that $P$ and $−P$ share the same $x$-coordinate saves another factor of $\sqrt 2$. The algorithm uses nearly constant memory and parallelizes across many machines via "distinguished points" (see [Pollard ρ](#/algorithm/pollard-rho) in *Integer Factorization* for the same idea applied to factoring). Shoup proved that any black-box group algorithm requires at least order $\sqrt n$ group operations, so no generic algorithm can do better.

At $n ≈ 2^{256}$ this is roughly $2^{128}$ steps. For comparison, in 2009 researchers using over two hundred PlayStation 3 consoles solved an elliptic-curve discrete logarithm over a 112-bit prime field, whereas the factoring record has reached 896 bits.

### Why There Is No Index Calculus

Index calculus in $\mathbb F_p$ relies on the size of integers and prime factorization: an element can be "smooth." Points on an elliptic curve lack such a structure: there is no useful notion of a "small point," nor an efficient way to decompose a general point into a sum of small ones. Consequently, for general curves, only $\sqrt n$ generic attacks are known.

The exceptions are a few special curve families, all avoided by standard curves:

- **Small embedding degree**, such as supersingular curves: the MOV attack uses the Weil pairing to map ECDLP into a discrete logarithm in $\mathbb F_{p^k}^×$, where index calculus applies.
- **Anomalous curves**, where $#E(\mathbb F_p) = p$: the discrete logarithm can be solved in polynomial time.
- **Curves over composite-degree extension fields**: Weil descent sometimes yields faster algorithms.

### Why a 256-Bit Curve Matches 3072-Bit RSA

Plug the best attack into each side: a 256-bit curve takes about $2^{128}$ steps with Pollard's ρ; 3072-bit RSA under the number field sieve gives roughly $2^{132}$ via NIST's formula above, placing it in the 128-bit tier. Because ρ scales as $2^{bits/2}$, every 2 bits of curve length add 1 bit of security; because the number field sieve is subexponential, RSA modulus lengths grow steeply at higher security levels. Elliptic-curve public keys (32 bytes for X25519, 33 bytes compressed for P-256) and signatures (64 bytes) are far smaller than RSA-3072's 384 bytes and faster to compute—the main reason elliptic curves have steadily displaced RSA.

### Elliptic Curves Under Quantum Computers

Shor's algorithm also solves ECDLP, and because keys are shorter, curves come within reach of quantum computers sooner than RSA. A 2026 estimate by Babbush et al. (Google Quantum AI and collaborators) projects that for Bitcoin's secp256k1 curve, Shor's algorithm can be executed with at most 1200 logical qubits and 90 million Toffoli gates—or at most 1450 logical qubits and 70 million Toffoli gates; on a planar-connectivity superconducting architecture with physical error rate $10^{−3}$, that corresponds to fewer than 500,000 physical qubits finishing in a few minutes. The 2025 estimate for RSA-2048 is fewer than one million physical qubits and under a week. These figures are author-reported: the authors used a zero-knowledge proof to attest that the circuit exists without releasing the circuit itself, and no independent replication exists yet.

## Post-Quantum: Lattices

### Lattices and Learning With Errors

A lattice in $\mathbb R^m$ is the set of all integer linear combinations $\{∑ z_i b_i : z_i ∈ \mathbb Z\}$ of a basis $b_1, …, b_d$. The same lattice has infinitely many bases: a good basis consists of short, nearly orthogonal vectors, whereas a bad basis consists of long, nearly parallel vectors. In dimensions of several hundred, given only a bad basis, finding the shortest nonzero vector (SVP) or the lattice point closest to a target (CVP) takes exponential time under all known algorithms.

**Learning With Errors (LWE)**, introduced by Regev in 2005, asks: given a random matrix $A ∈ \mathbb Z_q^{m×n}$ and $b = A s + e mod q$, where every entry of the error vector $e$ is small, recover $s$. Without $e$, Gaussian elimination solves for $s$ immediately; with $e$, elimination amplifies the error to the scale of $q$ and buries the signal. Regev proved that solving LWE on average yields a quantum algorithm for worst-case approximate SVP on arbitrary lattices. Practical parameter sets, however, are smaller than the reduction requires, so concrete security is still estimated from the best known attacks.

**Module lattices.** Plain LWE requires a large matrix as the public key. ML-KEM and ML-DSA replace $\mathbb Z_q$ with the polynomial ring $R_q = \mathbb Z_q[X]/(X^{256} + 1)$: a single ring element acts like a structured 256×256 matrix while storing only 256 coefficients, and multiplication runs quickly via the number-theoretic transform (NTT). The matrix $A$ is a $k × k$ array of ring elements, giving Module Learning With Errors (MLWE), where $k$ tunes the security level.

### ML-KEM: Regev-Style Encryption

At the core of ML-KEM (FIPS 203, August 2024) sits a public-key encryption scheme, K-PKE. Omitting compression and encoding details—where a "small" polynomial has coefficients in $[−η, η]$:

- **Key generation.** Expand a uniformly random $A ∈ R_q^{k×k}$ from a 32-byte seed, sample small $s, e ∈ R_q^k$, and set $t = A s + e$. The public key is $(A, t)$ and the private key is $s$.
- **Encryption** of a 256-bit message $m$, viewed as a polynomial with coefficients 0 or 1: sample small $r, e_1 ∈ R_q^k$ and small $e_2 ∈ R_q$, and compute

$$u = A^T r + e_1, \quad v = t^T r + e_2 + ⌈q/2⌋ m.$$

- **Decryption.** Compute $v − s^T u$ and round each coefficient to whichever of 0 or $⌈q/2⌋$ is closer.

**Why decryption works.** Substituting $t$ and $u$:

$$v − s^T u = (A s + e)^T r + e_2 + ⌈q/2⌋ m − s^T (A^T r + e_1) = e^T r − s^T e_1 + e_2 + ⌈q/2⌋ m.$$

The terms $(A s)^T r$ and $s^T A^T r$ are equal and cancel (because the ring is commutative). The remaining noise $w = e^T r − s^T e_1 + e_2$ sums products of small coefficients: each coefficient of $w$ is a sum of $2 · 256k$ such products plus one small term, whose signs largely cancel, typically leaving a magnitude in the tens compared with $q/4 ≈ 832$. Whenever every coefficient of $w$ has absolute value strictly below $q/4$, rounding recovers $m$. The actual scheme also drops low-order bits of $u$ and $v$ to shrink ciphertexts, folding the resulting rounding error into the noise budget. FIPS 203 reports decryption failure probabilities of $2^{−138.8}$ for ML-KEM-512, $2^{−164.8}$ for ML-KEM-768, and $2^{−174.8}$ for ML-KEM-1024.

**Why it is secure.** Under the MLWE assumption, $t$ is indistinguishable from uniform random; once $t$ is replaced by random, $(A^T r + e_1, t^T r + e_2)$ is itself another MLWE sample, so $(u, v)$ is indistinguishable from uniform random and completely hides $m$. This establishes security against passive attackers.

**From encryption to key encapsulation.** In practice, one must defend against an attacker who submits crafted ciphertexts and observes the recipient's behavior. ML-KEM applies the Fujisaki–Okamoto transform: encapsulation picks a random $m$, deterministically derives both the shared key $K$ and the encryption coins from the hash of $m$ and the public key, and encrypts $m$. Decapsulation decrypts $m$, re-encrypts it with the same derived coins, and outputs $K$ only if the result matches the received ciphertext; otherwise it outputs a pseudorandom key derived from a secret stored in the decapsulation key and the ciphertext (implicit rejection). The shared key is 32 bytes.

**Parameters.** $n = 256$, $q = 3329$; sizes in bytes.

| Parameter Set | $k$ | $η_1$ | $η_2$ | $(d_u, d_v)$ | Category | Encapsulation Key | Ciphertext | Decapsulation Key |
|---|---|---|---|---|---|---|---|---|
| ML-KEM-512 | 2 | 3 | 2 | (10, 4) | 1 | 800 | 768 | 1632 |
| ML-KEM-768 | 3 | 2 | 2 | (10, 4) | 3 | 1184 | 1088 | 2400 |
| ML-KEM-1024 | 4 | 2 | 2 | (11, 5) | 5 | 1568 | 1568 | 3168 |

Here $d_u, d_v$ are the numbers of bits retained per coefficient in the two ciphertext components. ML-KEM-768's public key is 37 times the size of an X25519 public key.

### Lattice Basis Reduction: The Main Attack

The standard way to attack LWE turns it into a lattice problem. Because $b − A s = e$ is short, an appropriately scaled version of $(e, s, 1)$ is an unusually short vector in a lattice built from $A$ and $b$, and finding it recovers $s$ (the primal attack); alternatively, one searches for a short vector in the dual lattice to distinguish $b$ from uniform random (the dual attack). Both rely on lattice basis reduction.

- **LLL** (Lenstra, Lenstra, Lovász, 1982) improves a basis in polynomial time, but only guarantees a vector within a factor of $2^{O(d)}$ of the shortest. It also appears in factoring: Coppersmith's method uses LLL to find small roots of polynomials (see [Coppersmith Small Roots](#/algorithm/coppersmith) in *Integer Factorization*).
- **BKZ** generalizes LLL to blocks: it repeatedly solves exact SVP in projected sublattices of dimension $β$. Larger blocks give shorter vectors, with runtime governed by $β$-dimensional SVP. The fastest SVP algorithms are sieving methods, costing roughly $2^{0.292β}$ classically and $2^{0.265β}$ quantumly, each with lower-order terms.

Under the "Core-SVP" methodology—counting only a single call to a $β$-dimensional sieve—the Round 3 specification of Kyber (ML-KEM's predecessor, with the same parameters) gives:

| | ML-KEM-512 | ML-KEM-768 | ML-KEM-1024 |
|---|---|---|---|
| Block size $β$ required for primal attack | 406 | 626 | 878 |
| Classical Core-SVP | $2^{118}$ | $2^{183}$ | $2^{256}$ |
| Quantum Core-SVP | $2^{107}$ | $2^{166}$ | $2^{232}$ |

Core-SVP is a deliberately conservative lower bound. A finer gate-count estimate in the same document places ML-KEM-512 at roughly $2^{151.5}$ gates, above the roughly $2^{143}$ gates required for exhaustive search on AES-128.

For general lattices, known quantum algorithms reduce the exponent constant only from 0.292 to 0.265. Structured lattices behave differently: in November 2026, Anthropic published a quantum algorithm discovered by an internal Claude model that approximates SVP and solves random Module-LWE in quasipolynomial time $n^{O(\log n)}$ on fixed-rank module lattices over power-of-two cyclotomic rings. Its speedup comes from growing the ring degree $n$, whereas ML-KEM and ML-DSA fix $n = 256$ and scale security by increasing the rank; at those parameters it is far slower than lattice reduction, with an external review panel estimating well over $2^{1000}$ quantum operations. See [The 2026 Frontier](https://crypt.lookeng.cn/#/read/frontier) for details. Shor's algorithm solves the hidden subgroup problem in abelian groups, which covers factoring as well as finite-field and elliptic-curve discrete logarithms; the closest analogue for lattices is the hidden subgroup problem in the (non-abelian) dihedral group, where the best known quantum algorithm (Kuperberg) is subexponential. In April 2024 a polynomial-time quantum algorithm for LWE was announced, only for a flaw in the proof to be found a little over a week later and the claim retracted. Like factoring, the hardness of lattice problems rests on decades of failed attacks.

### ML-DSA: Fiat–Shamir With Aborts

Start with Schnorr signatures. A prover knowing $x$ with public $y = g^x$ sends a commitment $g^r$, receives a challenge $c$, and answers $z = r + c x$; the verifier checks $g^z = g^r y^c$. The Fiat–Shamir heuristic replaces the challenge with $c = H(\text{commitment} ‖ \text{message})$, turning the interactive proof into a signature.

ML-DSA (FIPS 204, August 2024) brings this paradigm to lattices. The private key consists of small-coefficient vectors $s_1 ∈ R_q^{ℓ}$ and $s_2 ∈ R_q^k$, and the public key is $t = A s_1 + s_2$.

- **Signing.** Sample $y$ with coefficients uniform in $(−γ_1, γ_1]$; compute $w = A y$ and extract its high-order bits $w_1$; derive a challenge $c = H(μ ‖ w_1)$ as a polynomial with exactly $τ$ coefficients equal to ±1 and the rest 0 (where $μ$ hashes the message and public key); compute $z = y + c s_1$.
- **Verification.** From $z$ and the public key, compute

$$A z − c t = A y + c A s_1 − c A s_1 − c s_2 = w − c s_2,$$

take its high-order bits, and check that hashing them with $μ$ reproduces the $c$ in the signature. Each coefficient of $c s_2$ is bounded by $β = τη$; as long as the low-order bits of $w$ stay far enough from a carry boundary, $w − c s_2$ and $w$ share the same high-order bits, so the verifier recovers the same $w_1$ and $c$.

**Why aborts are needed.** The distribution of $z = y + c s_1$ is shifted by $c s_1$, so collecting enough signatures would leak $s_1$ statistically. The remedy is rejection sampling: if any coefficient of $z$ has absolute value at least $γ_1 − β$, discard the attempt and start over. An accepted $z$ is independent of the private key: every coefficient of $c s_1$ has magnitude at most $β$, so for every $|v| < γ_1 − β$,

$$Pr[z_i = v] = Pr[y_i = v − (c s_1)_i] = 1/(2γ_1),$$

which does not depend on $s_1$; accepted $z$ values are uniform on $(−(γ_1 − β), γ_1 − β)$. A second check ensures the low-order bits of $w − c s_2$ stay at least $β$ away from the carry boundary, guaranteeing that the high-order bits match as above. A signature is emitted only when both checks pass; across the three parameter sets, signing averages 4.25, 5.1, and 3.85 iterations.

The deployed scheme adds further compression: the public key stores $t$ with its 13 lowest bits dropped, the signature includes a "hint" allowing the verifier to restore lost carries, and the signature carries only the hash of the challenge. Forging a signature requires finding short $z$ and $c$ satisfying $H(μ ‖ \text{HighBits}(A z − c t)) = c$, a variant of Module Short Integer Solution (MSIS) called SelfTargetMSIS; recovering the private key from the public key requires solving MLWE.

Parameters: $q = 8380417 = 2^{23} − 2^{13} + 1$, $n = 256$; sizes in bytes.

| Parameter Set | $(k, ℓ)$ | $η$ | $τ$ | $γ_1$ | Category | Public Key | Signature | Private Key |
|---|---|---|---|---|---|---|---|---|
| ML-DSA-44 | (4, 4) | 2 | 39 | $2^{17}$ | 2 | 1312 | 2420 | 2560 |
| ML-DSA-65 | (6, 5) | 4 | 49 | $2^{19}$ | 3 | 1952 | 3309 | 4032 |
| ML-DSA-87 | (8, 7) | 2 | 60 | $2^{19}$ | 5 | 2592 | 4627 | 4896 |

## Post-Quantum: Hashes and Error-Correcting Codes

### SLH-DSA: Hash Functions Only

SLH-DSA (FIPS 205, August 2024; formerly SPHINCS+) rests solely on properties of hash functions, making it the standardized signature with the minimal security assumptions. It is built from three layers.

**One-time signatures.** Lamport's scheme (1979) signs an $n$-bit digest $d_1 … d_n$: the private key is $2n$ random strings $x_{i,0}, x_{i,1}$, and the public key is their hashes $y_{i,0} = F(x_{i,0})$ and $y_{i,1} = F(x_{i,1})$. A signature reveals $x_{i, d_i}$ for each bit, which the verifier hashes and compares to the public key. Forging a signature on a new message requires producing an unrevealed string at some bit position—inverting $F$. Signing two messages with the same key exposes more of the private key, so each key can be used only once. Winternitz's refinement encodes groups of 4 bits as integers $j$ from 0 to 15, revealing $F^j(x)$ along a hash chain while the verifier hashes $15 − j$ more times to reach the public key. Because an attacker can walk forward along a chain, a checksum $∑ (15 − j)$ is signed as well: increasing any digit decreases the checksum, and walking backward requires a preimage. SLH-DSA uses WOTS+, a hardened variant of these chains.

**Merkle trees.** Generate $2^h$ one-time key pairs, hash their public keys as leaves, and hash pairs up to a single root that serves as the scheme's public key. A signature consists of one leaf's one-time signature plus the $h$ sibling nodes along the path from that leaf to the root (the authentication path); the verifier recomputes the root and compares. Forgery requires a hash collision or preimage.

**Removing state.** The leaves of a single Merkle tree must be used in turn without repetition, forcing the signer to track which leaf was used last; XMSS and LMS are stateful schemes of this kind (NIST SP 800-208). SLH-DSA eliminates state by stacking multiple trees into a "hypertree" of total height 63 to 68, selecting a leaf pseudorandomly from the message hash, and placing at the bottom a few-time signature scheme (FORS) that tolerates limited reuse. With so many leaves, a single key can sign up to $2^{64}$ messages; even signing ten billion messages per second would take fifty-eight years to exhaust it.

Because Grover's algorithm yields only a square-root speedup for preimages, hash output lengths $n$ of 16, 24, and 32 bytes correspond to Categories 1, 3, and 5.

| Parameter Set (SHA2 or SHAKE) | Category | Public Key | Signature (s / f variants) |
|---|---|---|---|
| SLH-DSA-128 | 1 | 32 | 7856 / 17088 |
| SLH-DSA-192 | 3 | 48 | 16224 / 35664 |
| SLH-DSA-256 | 5 | 64 | 29792 / 49856 |

Sizes are in bytes; the `s` variant produces smaller signatures but signs more slowly, while `f` signs faster with larger signatures. Public keys are tiny, yet signatures are roughly 3 to 11 times larger than the corresponding ML-DSA parameter sets and signing is much slower, suiting low-volume signing where the most conservative assumptions are desired.

### HQC: Error-Correcting Codes

Code-based cryptography closely mirrors lattice cryptography, replacing "small coefficients" with "small Hamming weight": in a random linear code, locating the errors in a corrupted codeword (general syndrome decoding) is NP-hard, and the best known algorithms belong to information-set decoding, initiated by Prange in 1962, with exponential cost.

HQC works in the ring $\mathbb F_2[X]/(X^n − 1)$ and parallels Regev-style encryption almost line for line:

- **Key generation.** Sample random $h$ and sparse vectors $x, y$ of weight $ω$; public key $(h, s = x + h y)$, private key $y$.
- **Encryption.** Sample sparse $r_1, r_2, e$, and set $u = r_1 + h r_2$ and $v = m G + s r_2 + e$, where $G$ is a public error-correcting code (a concatenation of Reed–Muller and Reed–Solomon codes).
- **Decryption.** Compute $v + u y = m G + x r_2 + r_1 y + e$ (in characteristic 2 addition and subtraction coincide, so the two $h r_2 y$ terms cancel). The last three terms are products of sparse vectors and therefore have modest weight; decoding with $G$ removes them and recovers $m$.

In March 2025 NIST selected HQC as a backup to ML-KEM so that a standard with a distinct mathematical foundation is ready if lattice schemes ever fail. After public comment on the draft (expected as FIPS 207), finalization is planned around 2027. Per the August 2025 specification, HQC-1 (Category 1) has a 2241-byte public key and a 4433-byte ciphertext—roughly 3 and 6 times the sizes of ML-KEM-512.

## Summary Table

The first three public-key families are listed at 128-bit strength; post-quantum schemes are shown at their most widely deployed or smallest parameter sets. Sizes are in bytes.

| Scheme | Underlying Problem | Best Classical Attack | Quantum Attack | Typical Parameters | Public Key / Signature or Ciphertext |
|---|---|---|---|---|---|
| AES | Unstructured; modeled as a PRP | Biclique attack, roughly $2^{126.1}$ for AES-128 | Grover, square-root speedup, sequential | 128- or 256-bit key | Key 16 or 32 |
| ChaCha20-Poly1305 | Unstructured; modeled as a PRF | Reaches only 7.5 of 20 rounds | Grover | 256-bit key | Key 32, tag 16 |
| SHA-256, SHA3-256 | Collision and preimage resistance | Birthday attack, $2^{128}$ | Preimage $2^{128}$; no practical collision speedup | 256-bit output | Digest 32 |
| RSA | Integer factoring | Number field sieve, $L_N[1/3, 1.923]$ | Shor | 3072-bit modulus | 384 / 384 |
| Finite-field DH, DSA | Discrete logarithm in $\mathbb F_p^×$ | Number field sieve, $L_p[1/3, 1.923]$, precomputable | Shor | 3072-bit $p$, 256-bit $q$ | 384 / 64 |
| ECDH, ECDSA, X25519, Ed25519 | Elliptic-curve discrete logarithm | Pollard ρ, roughly $2^{128}$ | Shor | 256-bit curve | 32 or 33 / 64 |
| ML-KEM-768 | Module Learning With Errors | BKZ, Core-SVP $2^{183}$ | Core-SVP $2^{166}$ | Category 3 | 1184 / ciphertext 1088 |
| ML-DSA-44 | MLWE and SelfTargetMSIS | BKZ | Only modest sieving speedup | Category 2 | 1312 / 2420 |
| SLH-DSA-128s | Hash functions | Generic attacks | Grover | Category 1 | 32 / 7856 |
| HQC-1 | Decoding quasi-cyclic codes | Information-set decoding | Grover-accelerated information-set decoding | Category 1 | 2241 / ciphertext 4433 |

The table divides along three boundaries. Symmetric ciphers and hash functions simply take longer keys or digests. RSA, finite-field, and elliptic-curve schemes all rest on abelian-group problems and fall together to Shor's algorithm; among them, only RSA and finite-field schemes weaken with progress in factoring and the number field sieve, whereas elliptic curves do not. Post-quantum schemes have keys and signatures one to two orders of magnitude larger, and their security rests on years of surviving cryptanalysis rather than proofs.

## Hybrid Schemes: Two Locks

During the transition, key exchange generally pairs one classical algorithm with one post-quantum algorithm so confidentiality fails only if both are broken. Three reasons motivate this:

1. **Post-quantum schemes are young.** In 2022, two late-round NIST candidates fell to classical computers: for the isogeny-based SIKE, Castryck and Decru recovered a Category 1 private key in roughly an hour on a single core; for the multivariate signature Rainbow, Beullens broke Category 1 parameters in a weekend on a laptop. Lattice schemes have undergone far more scrutiny, yet no guarantee exists; the 2026 module-lattice quantum algorithm, though irrelevant to practical parameters, illustrates that the long-term security picture of structured lattices is still evolving.
2. **Implementations are also young.** Side channels and bugs in newly written code take time to uncover and fix.
3. **Classical schemes remain reliable against today's adversaries.** Elliptic curves are threatened only by future quantum computers, while "harvest now, decrypt later" makes adding post-quantum protection necessary today.

The most common TLS combination is X25519MLKEM768 (IETF draft draft-ietf-tls-ecdhe-mlkem, group codepoint 0x11EC):

- The client sends its ML-KEM-768 encapsulation key (1184 bytes) concatenated with its X25519 public key (32 bytes), 1216 bytes in total;
- The server replies with the ML-KEM ciphertext (1088 bytes) concatenated with its X25519 public key (32 bytes), 1120 bytes in total;
- The shared secret is the 32-byte ML-KEM shared key concatenated with the 32-byte X25519 shared secret, fed into the TLS 1.3 key schedule.

HKDF hashes the concatenated inputs together; modeled as an ideal hash function, the derived keys remain unpredictable as long as either component is unknown and random to the attacker. The cost is slightly over a kilobyte in each direction. Hybrid signatures are harder because every signature in a certificate chain grows; the Merkle-tree certificates browsers are adopting for this reason are discussed in [Factoring and Cryptography](#/read/cryptography).

## A Map of Cryptography and Mathematics

Applications, algorithms, hard problems, and mathematical fields arrange into four layers, with every downward edge denoting dependency. The upper two layers change rapidly: applications proliferate and algorithms turn over roughly every twenty to thirty years, now adding post-quantum schemes. The lower two layers are far more stable: classical public-key cryptography rests on problems from number theory and algebraic geometry, while post-quantum public-key cryptography shifts to the geometry of numbers, coding theory, and probability; symmetric ciphers and hash functions have no hard mathematical problem to reduce to, resting instead on finite-field designs and resistance to differential, linear, and related cryptanalysis.

```figure crypto-map
```

### From Applications to Mathematics

- **Nearly every application uses all three colors at once.** Symmetric ciphers encrypt data, public-key schemes handle key exchange or signatures, and hashes tie everything together. The differences lie in the public-key layer: web, SSH, and instant-messaging key exchange have already begun deploying post-quantum hybrids (Signal's 2023 PQXDH and Apple's 2024 iMessage PQ3 added Kyber alongside elliptic curves, and in 2025 Signal brought ML-KEM into its continuous key ratchet), whereas certificates, code signing, DNSSEC, payment cards, and identity documents still rely entirely on RSA and elliptic curves.
- **One hard problem often connects to several mathematical fields.** The best algorithm for factoring and finite-field discrete logarithms is the number field sieve: it factors ideals in algebraic number fields (algebraic number theory), while its runtime is governed by the density of smooth numbers (analytic number theory; see [Smooth Numbers: Which Estimates Are Theorems](#/read/smooth-numbers) in *Integer Factorization*). The hardness of elliptic-curve discrete logarithms comes from algebraic geometry: points on a curve have no "size," leaving index calculus nowhere to start. Lattice problems belong to the geometry of numbers: Minkowski's theorem bounds the length of a shortest vector, and LLL and BKZ search for short vectors; the rings in ML-KEM and ML-DSA are cyclotomic rings (algebraic number theory), while their security reductions rely on discrete Gaussian distributions on lattices and Fourier analysis.
- **Quantum computing connects only to the three problems on the left.** Shor's algorithm solves the hidden subgroup problem in abelian groups, encompassing factoring and both discrete logarithm problems, but not lattice, coding, or hash problems.
- **Computational complexity underpins every box.** Almost all cryptographic schemes assume the existence of one-way functions—functions easy to compute and hard to invert; their existence implies P ≠ NP, which itself remains unproven.

### Where the Riemann Hypothesis Sits

**The classical Riemann hypothesis is not used.** It states that all nontrivial zeros of $ζ(s)$ lie on the line $Re s = 1/2$. No deployed cryptosystem depends on it for either key generation or security: RSA prime generation uses probabilistic primality tests such as Miller–Rabin, requiring no unproven conjecture.

**The Generalized Riemann Hypothesis (GRH) appears in proofs for certain algorithms.** Under GRH, Miller (1976) proved deterministic polynomial-time primality testing; finding quadratic nonresidues, factoring deterministically given a multiple of $φ(N)$, and analyzing class-group algorithms likewise have GRH-conditional proofs. Here GRH turns randomized algorithms into deterministic ones and heuristics into theorems without making actual computations faster (see [What Role Does the Riemann Hypothesis Play in Factoring?](#/read/rh-and-factoring) in *Integer Factorization*).

**What is used every day is the "Riemann hypothesis" over finite fields—and that is a theorem.** Let $E$ be an elliptic curve over $\mathbb F_p$, and set $a = p + 1 − #E(\mathbb F_p)$. The zeta function of $E$ is

$$Z(E, T) = (1 − a T + p T^2) / ((1 − T)(1 − p T)).$$

Both roots of the numerator have absolute value $p^{−1/2}$, which is equivalent to $|a| ≤ 2\sqrt p$; setting $T = p^{−s}$, this says all zeros lie on $Re s = 1/2$, mirroring the Riemann hypothesis. Hasse proved this in 1933 (published 1936), Weil extended it to arbitrary curves in the 1940s, and Deligne proved it for arbitrary algebraic varieties in 1974, completing the proof of the Weil conjectures. It enters cryptography in three places:

1. **Sizing curve groups.** Because $#E(\mathbb F_p)$ lies within $p + 1 ± 2\sqrt p$, a curve over a 256-bit prime also has a roughly 256-bit group order, giving Pollard's ρ its $2^{128}$ cost. Selecting standard curves further uses Schoof's algorithm (1985) to compute the exact point count and verify that the group order is a large prime or a small multiple of one.
2. **The elliptic-curve factoring method.** In [Elliptic Curve Method (ECM)](#/algorithm/ecm) in *Integer Factorization*, each new curve samples another group order inside the Hasse interval; success depends on how many smooth numbers fall in that short interval, a question still lacking an unconditional proof.
3. **Supersingular isogeny graphs are Ramanujan graphs.** Pizer proved in 1990 that for the graph whose vertices are supersingular elliptic curves and whose edges are $ℓ$-isogenies, every nontrivial eigenvalue has absolute value at most $2\sqrt ℓ$—asymptotically the best possible bound for an $(ℓ + 1)$-regular graph. The proof depends on Deligne's proof of the Ramanujan–Petersson conjecture, which itself rests on the Weil conjectures. Random walks on this graph therefore mix rapidly, which Charles, Goren, and Lauter (2009) used to construct hash functions and which isogeny-based cryptography relies on as well.

### Examples of Deep Mathematics Entering Cryptography

- **Pairings.** The Weil pairing on elliptic curves (or in practice the Tate pairing) maps two points of order $n$ to an $n$-th root of unity in some finite field $\mathbb F_{p^k}$ and is bilinear: $e([a]P, [b]Q) = e(P, Q)^{ab}$. It enables both attacks and constructions. The MOV attack (1993) turns $Q = [k]P$ into $e(Q, R) = e(P, R)^k$ inside $\mathbb F_{p^k}^×$, enabling index calculus whenever the embedding degree $k$ is small—which is why standard curves avoid small $k$. BLS signatures (Boneh, Lynn, Shacham, 2001) turn the same tool into a feature: private key $x$, public key $X = [x]G$, signature $σ = [x]H(m)$ where $H$ hashes messages to curve points; verification checks $e(σ, G) = e(H(m), X)$, since both sides equal $e(H(m), G)^x$. A signature is a single curve point, and many signatures can be added into one; Ethereum's proof-of-stake consensus uses BLS signatures on the BLS12-381 curve to aggregate signatures from large numbers of validators. Pairing-friendly curves must resist both Pollard's ρ on the curve and the number field sieve in $\mathbb F_{p^k}$; after Kim and Barbulescu's 2016 improvement to the extension-field number field sieve, security estimates for several pairing curves had to be revised downward.
- **$p$-adic methods.** When $#E(\mathbb F_p) = p$ (an anomalous curve), lifting the curve and points to the $p$-adic numbers and applying the $p$-adic elliptic logarithm yields an isomorphism to the additive group $\mathbb F_p$, turning the discrete logarithm into a single division. Smart, Satoh and Araki, and Semaev independently published this polynomial-time attack in 1998–1999.
- **Abelian surfaces.** SIDH relied on finding an isogeny of known degree between two supersingular elliptic curves when the images of certain torsion points under the secret isogeny are also revealed. In 2022, Castryck and Decru used a 1997 theorem of Kani—characterizing when certain isogenies out of a product of two elliptic curves split into another product of elliptic curves—to compute isogenies on two-dimensional abelian surfaces (Jacobians of genus-2 curves), using the published torsion-point images to recover the secret isogeny piece by piece; SIKE's Category 1 parameters fell in roughly an hour on a single core.
- **Cyclotomic rings and the number-theoretic transform.** In ML-KEM's ring $R_q = \mathbb Z_q[X]/(X^{256} + 1)$, $X^{256} + 1$ is the 512th cyclotomic polynomial, so $\mathbb Z[X]/(X^{256} + 1)$ is the ring of integers of the cyclotomic field $\mathbb Q(ζ_{512})$. Since $q = 3329 = 13 · 256 + 1$, $\mathbb Z_q$ contains primitive 256th roots of unity (17 is one) but no 512th roots, so $X^{256} + 1$ factors modulo $q$ into 128 quadratic factors. By the Chinese remainder theorem, $R_q$ is isomorphic to a direct sum of 128 quadratic extensions where multiplication is componentwise; the map to this representation is the number-theoretic transform, i.e., the fast Fourier transform over a finite field. In the language of algebraic number theory, $q$ splits in this cyclotomic field into 128 prime ideals of residue degree 2.
- **Worst-case to average-case reductions.** Ajtai proved in 1996 that solving the Short Integer Solution problem (SIS) on average for random lattices solves certain approximate shortest-vector problems on arbitrary lattices. Regev proved a quantum version for LWE in 2005, and Lyubashevsky, Peikert, and Regev extended it to ideal lattices in cyclotomic rings in 2010. The proofs use discrete Gaussian distributions on lattices and Fourier analysis (the smoothing parameter of Micciancio and Regev). Such reductions provide theoretical backing unique to lattice cryptography, though as noted above, practical parameter sets are smaller than the reductions demand.

## References

- TLS: E. Rescorla, [RFC 8446](https://www.rfc-editor.org/rfc/rfc8446), 2018; [RFC 9846](https://www.rfc-editor.org/rfc/rfc9846), 2026; D. Gillmor, [RFC 7919](https://www.rfc-editor.org/rfc/rfc7919) (ffdhe groups), 2016; H. Krawczyk, P. Eronen, [RFC 5869](https://www.rfc-editor.org/rfc/rfc5869) (HKDF), 2010; K. Kwiatkowski et al., [draft-ietf-tls-ecdhe-mlkem-05](https://datatracker.ietf.org/doc/draft-ietf-tls-ecdhe-mlkem/), 2026 (draft).
- Security strength: NIST [SP 800-57 Part 1 Rev. 5](https://doi.org/10.6028/NIST.SP.800-57pt1r5), 2020, Tables 2 and 4; NIST and the Canadian Centre for Cyber Security, [Implementation Guidance for FIPS 140-3](https://csrc.nist.gov/projects/cryptographic-module-validation-program/fips-140-3-ig-announcements), Section D.B (November 20, 2026 edition). Post-quantum category definitions appear in FIPS 203 Section 5 and NIST's 2016 Call for Proposals.
- AES: NIST [FIPS 197](https://doi.org/10.6028/NIST.FIPS.197-upd1), 2001 (updated 2023); J. Daemen, V. Rijmen, *The Design of Rijndael*, Springer, 2002; A. Bogdanov, D. Khovratovich, C. Rechberger, [Biclique cryptanalysis of the full AES](https://eprint.iacr.org/2011/449), ASIACRYPT 2011.
- ChaCha20 and Poly1305: Y. Nir, A. Langley, [RFC 8439](https://www.rfc-editor.org/rfc/rfc8439), 2018; D. J. Bernstein, ChaCha, a variant of Salsa20, 2008; A. Flórez-Gutiérrez, Y. Todo, [IACR ePrint 2025/437](https://eprint.iacr.org/2025/437), 2025 (7 and 7.5 rounds).
- GCM: NIST [SP 800-38D](https://doi.org/10.6028/NIST.SP.800-38D), 2007; A. Joux, Authentication failures in NIST version of GCM, 2006 (comments on the GCM draft).
- Hash functions: NIST [FIPS 180-4](https://doi.org/10.6028/NIST.FIPS.180-4), 2015; [FIPS 202](https://doi.org/10.6028/NIST.FIPS.202), 2015; M. Stevens et al., [The first collision for full SHA-1](https://shattered.io/), CRYPTO 2017; D. J. Bernstein, Cost analysis of hash collisions: will quantum computers make SHARCS obsolete?, SHARCS 2009.
- RSA: K. Moriarty et al., [RFC 8017](https://www.rfc-editor.org/rfc/rfc8017) (PKCS #1 v2.2), 2016; C. Gidney, [How to factor 2048 bit RSA integers with less than a million noisy qubits](https://arxiv.org/abs/2505.15917), 2025.
- Discrete logarithms: W. Diffie, M. Hellman, New directions in cryptography, *IEEE Trans. Inf. Theory* 22 (1976), 644–654; D. Adrian et al., [Imperfect forward secrecy: how Diffie-Hellman fails in practice](https://weakdh.org/), ACM CCS 2015; F. Boudot et al., [Comparing the difficulty of factorization and discrete logarithm: a 240-digit experiment](https://arxiv.org/abs/2006.06197), CRYPTO 2020; NIST [FIPS 186-5](https://doi.org/10.6028/NIST.FIPS.186-5), 2023.
- Elliptic curves: A. Langley, M. Hamburg, S. Turner, [RFC 7748](https://www.rfc-editor.org/rfc/rfc7748), 2016; S. Josefsson, I. Liusvaara, [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032), 2017; V. Shoup, Lower bounds for discrete logarithms and related problems, EUROCRYPT 1997; A. Menezes, T. Okamoto, S. Vanstone, Reducing elliptic curve logarithms to logarithms in a finite field, *IEEE Trans. Inf. Theory* 39 (1993); N. Smart, The discrete logarithm problem on elliptic curves of trace one, *J. Cryptology* 12 (1999); J. Bos et al., Solving a 112-bit prime elliptic curve discrete logarithm problem on game consoles using sloppy reduction, *Int. J. Applied Cryptography* 2 (2012); fail0verflow, Console Hacking 2010, 27C3; R. Babbush et al., [Securing elliptic curve cryptocurrencies against quantum vulnerabilities](https://arxiv.org/abs/2603.28846), 2026.
- Lattices: O. Regev, On lattices, learning with errors, random linear codes, and cryptography, STOC 2005; A. Langlois, D. Stehlé, Worst-case to average-case reductions for module lattices, *Des. Codes Cryptogr.* 75 (2015); A. K. Lenstra, H. W. Lenstra, L. Lovász, Factoring polynomials with rational coefficients, *Math. Ann.* 261 (1982); C. P. Schnorr, M. Euchner, Lattice basis reduction, *Math. Program.* 66 (1994); A. Becker, L. Ducas, N. Gama, T. Laarhoven, New directions in nearest neighbor searching, SODA 2016; T. Laarhoven, Search problems in cryptography, PhD thesis, 2015; R. Avanzi et al., [CRYSTALS-Kyber, Algorithm specifications and supporting documentation (version 3.02)](https://pq-crystals.org/kyber/data/kyber-specification-round3-20210804.pdf), 2021, Table 4; O. Regev, Quantum computation and lattice problems, FOCS 2002; G. Kuperberg, A subexponential-time quantum algorithm for the dihedral hidden subgroup problem, *SIAM J. Comput.* 35 (2005); Y. Chen, [Quantum algorithms for lattice problems](https://eprint.iacr.org/2024/555), 2024 (claim retracted).
- Post-quantum standards: NIST [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final), [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final), [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final), 2024; V. Lyubashevsky, Fiat-Shamir with aborts, ASIACRYPT 2009; L. Lamport, Constructing digital signatures from a one way function, SRI CSL-98, 1979; R. Merkle, A certified digital signature, CRYPTO 1989; D. J. Bernstein et al., The SPHINCS+ signature framework, ACM CCS 2019; NIST [SP 800-208](https://doi.org/10.6028/NIST.SP.800-208), 2020.
- Error-correcting codes: E. Prange, The use of information sets in decoding cyclic codes, *IRE Trans. Inf. Theory* 8 (1962); C. Aguilar Melchor et al., [HQC specifications](https://www.pqc-hqc.org/doc/hqc_specifications_2025_08_22.pdf), August 22, 2025 edition, Tables 5 and 6; NIST [IR 8545](https://doi.org/10.6028/NIST.IR.8545), 2025.
- Broken candidates: W. Castryck, T. Decru, [An efficient key recovery attack on SIDH](https://eprint.iacr.org/2022/975), EUROCRYPT 2023; W. Beullens, Breaking Rainbow takes a weekend on a laptop, CRYPTO 2022.
- Map and the Riemann hypothesis: G. L. Miller, Riemann's hypothesis and tests for primality, *J. Comput. Syst. Sci.* 13 (1976); H. Hasse, Zur Theorie der abstrakten elliptischen Funktionenkörper I–III, *J. reine angew. Math.* 175 (1936); A. Weil, *Sur les courbes algébriques et les variétés qui s'en déduisent*, Hermann, 1948; P. Deligne, La conjecture de Weil I, *Publ. Math. IHÉS* 43 (1974); J. S. Milne, [The Riemann hypothesis over finite fields: from Weil to the present day](https://arxiv.org/abs/1509.00797), 2015; R. Schoof, Elliptic curves over finite fields and the computation of square roots mod p, *Math. Comp.* 44 (1985); H. W. Lenstra Jr., Factoring integers with elliptic curves, *Ann. of Math.* 126 (1987); A. Pizer, [Ramanujan graphs and Hecke operators](https://doi.org/10.1090/S0273-0979-1990-15918-X), *Bull. AMS* 23 (1990); D. Charles, E. Goren, K. Lauter, Cryptographic hash functions from expander graphs, *J. Cryptology* 22 (2009).
- Pairings and $p$-adic methods: D. Boneh, B. Lynn, H. Shacham, Short signatures from the Weil pairing, ASIACRYPT 2001 (*J. Cryptology* 17, 2004); [Ethereum consensus specifications](https://github.com/ethereum/consensus-specs) (BLS signatures section); T. Kim, R. Barbulescu, Extended tower number field sieve: a new complexity for the medium prime case, CRYPTO 2016; T. Satoh, K. Araki, *Comment. Math. Univ. St. Pauli* 47 (1998); I. Semaev, *Math. Comp.* 67 (1998).
- Abelian surfaces: E. Kani, The number of curves of genus two with elliptic differentials, *J. reine angew. Math.* 485 (1997); S. Galbraith, [Kani for beginners](https://www.math.auckland.ac.nz/~sgal018/kani.pdf).
- Lattice reductions: M. Ajtai, Generating hard instances of lattice problems, STOC 1996; V. Lyubashevsky, C. Peikert, O. Regev, On ideal lattices and learning with errors over rings, EUROCRYPT 2010; D. Micciancio, O. Regev, Worst-case to average-case reductions based on Gaussian measures, *SIAM J. Comput.* 37 (2007).
- Instant messaging: Signal, [The PQXDH key agreement protocol](https://signal.org/docs/specifications/pqxdh/), 2023; Signal, [Signal Protocol and post-quantum ratchets](https://signal.org/blog/spqr/), 2025; Apple, [iMessage with PQ3](https://security.apple.com/blog/imessage-pq3/), 2024.
