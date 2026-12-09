# Factoring and Cryptography: What This Hardness Protects

A large share of modern network security rests on a single assumption: the product of two large primes cannot be factored in practice. The private key of RSA consists of those two primes, and it is used in website certificates, software updates, electronic signatures, and much encrypted email.

The largest general integer publicly factored is 896 bits, whereas the current minimum standard is 2048 bits. Under the leading term of the number field sieve cost formula, the two differ by a factor of roughly $3×10^{10}$, so classical computers pose no visible threat. The threats come from two directions: a substantive breakthrough in factoring algorithms, of which there is currently no sign; and large-scale quantum computers, which would break both RSA and elliptic-curve cryptography at once. The second possibility alone has been enough to trigger a worldwide replacement of public-key cryptography: NIST's transition plan, finalized in October 2026, deprecates RSA and elliptic-curve cryptography after 2030 and disallows them after 2035.

## How RSA Depends on Factoring

Choose two large primes $p, q$, set $N = p q$ and $λ(N) = lcm(p−1, q−1)$. Pick an $e$ coprime to $λ(N)$ (usually 65537), and compute $d$ such that $e d ≡ 1 (mod λ(N))$. The public key is $(N, e)$ and the private key is $d$.

- Encryption: $c = m^e mod N$; decryption: $m = c^d mod N$.
- Signing: $s = H(m)^d mod N$, where $H$ is a padded hash; verification: $s^e ≡ H(m) (mod N)$.

Both hold because $m^{e d} ≡ m (mod N)$: the congruence holds modulo $p$ and modulo $q$ separately, and the Chinese remainder theorem combines them.

**Knowing the factors yields the private key.** Given $p$ and $q$, one computes $λ(N)$ and then $d$ via the extended Euclidean algorithm in milliseconds. Factoring $N$ therefore breaks the key.

**The converse also holds: knowing the private key factors $N$.** Since $e d − 1$ is a multiple of $λ(N)$, it can be used to find a nontrivial square root of 1 with high probability, yielding the factors (see [Factoring N from d or φ(N)](#/algorithm/totient-reduction) in *Integer Factorization*). Thus recovering the private key is as hard as factoring $N$.

**Whether decrypting a single message is as hard as factoring remains unproven.** The attacker's task is to extract an $e$-th root of a given $c$ modulo $N$, known as the RSA problem; it could be easier than factoring, and nobody knows. For $e = 2$, the Rabin cryptosystem is provably equivalent to factoring: there are four square roots modulo $N$, so an oracle for square roots yields two numbers with $x^2 ≡ y^2$ and $x ≢ ±y$, from which $gcd(x − y, N)$ splits $N$. This is the "congruence of squares" exit described in [The Integer Factorization Problem](#/read/problem) in *Integer Factorization*.

## Where RSA Is Used

| Application | What RSA Does | Consequence of Factoring |
|---|---|---|
| Website certificates (HTTPS) | Certificate authority signatures; keys in many server certificates | Forge certificates and impersonate any website |
| RSA key transport in TLS 1.2 and earlier | Encrypts the session key under the server's public key | Previously recorded traffic can be decrypted retroactively |
| Software updates and code signing | Vendor signs executables and packages | Sign malware as a legitimate update |
| Secure Boot and TPMs | Public keys in firmware; chip endorsement keys | Forge bootloaders; keys burned into hardware are hard to replace |
| DNSSEC | The root zone's Key Signing Key is RSA-2048 | Forge DNS responses |
| Email (S/MIME, OpenPGP, DKIM) | Encryption, signing, sender-domain authentication | Read archived encrypted mail; spoof senders |
| SSH | Host keys and user keys | Impersonate servers or users |
| Payment cards (EMV) and electronic IDs | Offline card authentication and digital signatures | Forge card authentication data and electronic signatures |
| Web login tokens (JWT RS256) | Server signs authentication tokens | Forge login credentials |

The table contains two distinct kinds of consequences.

**Breaking signatures affects the future.** An attacker can forge new signatures, but past signatures do not retroactively become invalid. Remediation means rotating keys and revoking old certificates, though revocation itself relies on signatures. The hardest pieces to replace are trust anchors embedded in devices and software: boot firmware, keys in hardware, and root certificates with lifetimes exceeding twenty years. Long-lived legally binding electronic signatures also lose their evidentiary force.

**Breaking encryption affects the past.** Any communication or file whose session key was protected solely by RSA can be decrypted later if it was recorded or archived—known as "harvest now, decrypt later." Data that must remain confidential long term therefore faces tomorrow's factoring capability today. TLS 1.3 removed RSA key transport in favor of ephemeral elliptic-curve Diffie–Hellman keys per connection (forward secrecy), so those sessions are not exposed if factoring becomes easy.

## What Factoring Does Not Affect

- **Symmetric ciphers and hash functions**, such as AES, ChaCha20, SHA-2, and SHA-3, have no connection to factoring. Grover's algorithm on a quantum computer offers at most a square-root speedup over exhaustive search, so 256-bit keys suffice.
- **Elliptic-curve cryptography**, such as ECDSA, Ed25519, X25519, and Bitcoin's secp256k1, relies on the discrete logarithm problem on elliptic curves. For general curves, the best known classical algorithm is Pollard's ρ at roughly $√n$ operations, with no known link to factoring. A classical breakthrough confined to factoring would not automatically break them.
- **Finite-field discrete logarithms** (classic Diffie–Hellman and DSA) are different: the number field sieve applies to them as well, so advances in factoring generally carry over. The 2015 Logjam attack used number field sieve precomputation to break 512-bit Diffie–Hellman.

Quantum computers erase this distinction: [Shor's algorithm](#/algorithm/shor) reduces factoring, finite-field discrete logarithms, and elliptic-curve discrete logarithms to the same period-finding problem and breaks all three together.

## Records and Key Sizes

For the two 2026 records, cost extrapolations to RSA-1024, and the November rumors, see [Is RSA Broken?](https://crypt.lookeng.cn/#/read/rsa-status-2026).

```figure rsa-records
```

Over 35 years, the factoring record climbed from 330 bits to 896 bits—averaging a little over a dozen bits per year, though unevenly: after RSA-768 in 2009 there was a ten-year pause, and in 2026 GPU-backed runs jumped twice. Three forces have driven the record: algorithms (moving from the quadratic sieve to the number field sieve in the 1990s), hardware, and years of accumulated engineering improvements.

| Key Length | NIST Security Strength | Current Status | Harder Than RSA-896 (Leading Term) |
|---|---|---|---|
| 512 | — | Factored in 1999; in 2015, about 4 hours and USD 75 on cloud servers | Roughly $10^{5}$ times easier |
| 1024 | 80 | Disallowed for new signatures; still seen on legacy devices and email signatures | Roughly 30 times |
| 2048 | 112 | Current minimum standard | Roughly $3×10^{10}$ times |
| 3072 | 128 | Equivalent to a 128-bit symmetric key | Roughly $10^{17}$ times |

The last column uses only the leading term of the number field sieve cost $L_N[1/3, 1.923]$, dropping the $o(1)$ and all constants, to indicate order of magnitude. It makes two points clear: 1024-bit keys have no safety margin left, while 2048-bit keys remain far out of reach for classical computers.

History also shows that estimates can fail. In 1977 the inventors of RSA published a 129-digit challenge number in *Scientific American*, estimating 40 quadrillion years to factor it with the methods of the day; in 1994, improvements to the quadratic sieve and several hundred volunteers' computers factored it in eight months. The estimate failed not because computers grew faster, but because the algorithm changed.

RSA Laboratories launched factoring bounties in 1991, and a 2001 round spanned 576 bits to 2048 bits with a USD 200,000 prize for RSA-2048. The contest ended in 2007 and the prizes are no longer active, but those numbers remain the standard benchmarks. For active public challenges and past challenge numbers, see [Challenges](#/competitions).

## Real-World RSA Failures

Almost every RSA key actually broken in practice fell not to advances in factoring algorithms, but to poor key generation or misuse.

- **Shared primes.** Internet-wide scans in 2012 found that many embedded devices lacked entropy at boot, causing different devices to generate moduli sharing a prime factor. Computing pairwise greatest common divisors across millions of public keys factored them, exposing the private keys of 0.50% of TLS hosts and 0.03% of SSH hosts (see [Shared Prime Factors: Batch GCD](#/algorithm/batch-gcd) in *Integer Factorization*).
- **Structured primes.** In 2017, a library used in Infineon chips was found to generate primes from a small structured subset (ROCA). Exploiting that structure brought the worst-case cloud factoring cost of a 2048-bit key down to about USD 40,000, and later refinements cut it to USD 1,000–2,000; Estonia had to reissue certificates for roughly 750,000 national ID cards (see [ROCA: Structured Primes](#/algorithm/roca) in *Integer Factorization*).
- **Forced short keys.** U.S. export controls in the 1990s mandated 512-bit "export-grade" RSA. Twenty years later, the 2015 FREAK attack could still downgrade some connections to such keys and factor them within hours.
- **Misuse.** Omitting random padding or sending the same message to multiple recipients allows plaintext recovery without factoring (see [Message Recovery Without Factoring](https://crypt.lookeng.cn/#/algorithm/rsa-message-recovery) in *Integer Factorization*).

## If Factoring Is Solved

"Factoring is solved" can mean three different things, with different consequences.

1. **Incremental classical improvements.** This is the most likely scenario. At the current pace, records will not reach 2048 bits for decades, whereas 1024 bits should already be treated as breakable. The response is what is already under way: retire short keys.
2. **A substantive classical breakthrough**, such as a polynomial-time algorithm or a subexponential algorithm with exponent significantly below $1/3$. There is currently no sign of this: $L[1/3]$ has held since around 1990, and a 2026 paper claiming progress only turns $L[1/3]$ into a rigorous theorem without making it faster (see [*Integer Factorization*: Cogentic: Unconditional L[1/3]](#/algorithm/cogentic-randomized)). If such a breakthrough occurred, RSA and finite-field Diffie–Hellman would fall together, while elliptic-curve cryptography would not necessarily be affected. For what classical polynomial-time factoring would need to find, see [Possible Entry Points to Polynomial-Time Factoring](#/read/polynomial-entrypoints) in *Integer Factorization*.
3. **A large-scale quantum computer.** RSA, finite-field, and elliptic-curve cryptography would fail simultaneously. A 2025 estimate projects that under a 0.1% gate error rate and a 1-microsecond error-correction cycle, fewer than one million noisy physical qubits running for under a week could factor RSA-2048 (see [Shor](#/algorithm/shor) in *Integer Factorization*). No hardware today is anywhere near that scale, but "harvest now, decrypt later" makes it a present-day concern.

In every case, the largest cost is not the algorithm itself, but migration: locating every place RSA is used, replacing keys and protocols, and updating what is burned into hardware or written into regulations and standards.

## Migration Has Already Begun

- **New standards.** In August 2024 NIST published three post-quantum standards: the key encapsulation mechanism ML-KEM (FIPS 203) and the signature schemes ML-DSA (FIPS 204) and SLH-DSA (FIPS 205). The first two rest on the Learning With Errors problem on lattices; the third relies solely on hash functions. None depend on factoring or discrete logarithms, and Shor's algorithm does not apply to them; their hardness is likewise unproven.
- **Timelines.** NIST's transition guide finalized on October 27, 2026 (IR 8547) deprecates RSA, ECDSA, EdDSA, and discrete-logarithm key exchange—regardless of key length—after 2030 and disallows them after 2035. U.S. Executive Order 14412 of June 2026 requires federal high-value systems to deploy post-quantum key establishment by the end of 2030 and post-quantum signatures by the end of 2031; on December 2, eight major technology companies issued a joint call to accelerate migration. For the full timeline, see [The 2026 Frontier](https://crypt.lookeng.cn/#/read/frontier).
- **Key exchange first.** Because of "harvest now, decrypt later," encryption moves first. Browsers and major websites already widely deploy hybrid key exchange combining X25519 with ML-KEM, which stays secure unless both are broken; by late 2025, roughly half of human HTTPS traffic passing through Cloudflare was encrypted this way. OpenSSH enabled the same hybrid scheme by default starting with version 10.0 in April 2025.
- **Signatures and certificates are harder.** Post-quantum signatures are much larger: ML-DSA-44 has a 1312-byte public key and a 2420-byte signature, compared with 256 bytes for an RSA-2048 signature, and a single HTTPS handshake transmits several signatures. In February 2026 Chrome announced it would not add post-quantum X.509 certificates to its root store for now, opting instead for more compact Merkle-tree certificates; Cloudflare is building a certificate authority to issue them, aiming to enter Chrome's new quantum-resistant root store in early 2027. Until then, website certificates remain RSA or elliptic-curve.

## The Mathematics Underneath

RSA, finite-field Diffie–Hellman and DSA, and elliptic-curve cryptography all rest on problems in abelian groups (factoring and discrete logarithms), which Shor's algorithm breaks together. Post-quantum standards shift to lattices, hash functions, and error-correcting codes; like RSA, their security rests on years of unsuccessful cryptanalysis rather than a proof. For how each scheme generates keys, why it works, its best attacks and parameters, and how security strengths align, see [The Cryptographic Landscape](#/read/public-key-landscape).

## References

- R. L. Rivest, A. Shamir, L. Adleman, A method for obtaining digital signatures and public-key cryptosystems, *Comm. ACM* 21 (1978), 120–126.
- M. O. Rabin, Digitalized signatures and public-key functions as intractable as factorization, MIT/LCS/TR-212 (1979).
- Factoring records: [P. Zimmermann, Integer factoring records](https://members.loria.fr/PZimmermann/records/factor.html); for RSA-260 and RSA-896, see the references in [What Determines Difficulty](#/read/difficulty) in *Integer Factorization*.
- [RSA Factoring Challenge](https://en.wikipedia.org/wiki/RSA_Factoring_Challenge).
- N. Heninger, Z. Durumeric, E. Wustrow, J. A. Halderman, [Mining your Ps and Qs](https://factorable.net/paper.html), USENIX Security 2012.
- M. Nemec et al., The return of Coppersmith's attack (ROCA), ACM CCS 2017; [CERT-EU Advisory 2017-023](https://www.cert.europa.eu/publications/security-advisories/2017-023/).
- L. Valenta et al., [Factoring as a Service](https://doi.org/10.1007/978-3-662-54970-4_19), Financial Cryptography 2016.
- C. Gidney, [How to factor 2048 bit RSA integers with less than a million noisy qubits](https://arxiv.org/abs/2505.15917), 2025.
- NIST, [FIPS 203](https://csrc.nist.gov/pubs/fips/203/final), [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final), [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final), 2024; [IR 8547, Transition to Post-Quantum Cryptography Standards](https://csrc.nist.gov/news/2026/transition-to-pqc-standards-nist-ir-8547), 2026.
- NIST SP 800-57 Part 1 Rev. 5, Recommendation for Key Management (security strength equivalences).
- [Chrome Security Team, Cultivating a robust and efficient quantum-safe HTTPS](https://security.googleblog.com/2026/02/cultivating-robust-and-efficient.html), 2026; [OpenSSH post-quantum cryptography](https://www.openssh.org/pq.html); [Cloudflare Radar post-quantum encryption](https://radar.cloudflare.com/post-quantum).
