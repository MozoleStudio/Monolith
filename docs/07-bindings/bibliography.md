# Bibliography, Master Equations, and Constant Provenance Ledger

This appendix is the scientific audit record for the Monolith Human Interface Guidelines. It indexes the primary empirical citations, governing equations, and normative constants across Parts I through VI.

---

## 1. Peer-Reviewed Bibliography and Standards Index

### Mathematics and Geometric Continuity
- **Lamé, G. (1818).** *Examen des différentes méthodes employées pour résoudre les problèmes de géométrie.* Paris: Courcier. — Original formulation of the Lamé curves $|x/a|^n + |y/b|^n = 1$ governing Monolith's $n = 3$ cubic superellipse.
- **Ramanujan, S. (1915).** *Highly composite numbers.* Proceedings of the London Mathematical Society, s2-14(1), 347–409. — Number-theoretic characterization of superior highly composite numbers including $M = 60$.
- **Barsky, B. A., & DeRose, T. D. (1989).** *Geometric continuity of parametric curves: Three equivalent characterizations.* IEEE Computer Graphics and Applications, 9(6), 60–68. — Formal distinction between $G^1$ tangent continuity and $G^2$ curvature continuity characterizing the curvature step jump in circular corners.
- **Perlin, K. (2002).** *Improving noise.* ACM Transactions on Graphics, 21(3), 681–682. — Introduces the $C^2$ quintic `smootherstep` interpolant $6\tau^5 - 15\tau^4 + 10\tau^3$ with zero first and second derivatives at endpoints; grounds Monolith's meniscus slope ramp, scrim attenuation, and continuous audio/haptic envelopes.

### Vision Science, Reading, and Color Psychophysics
- **Weber, E. H. (1834).** *De Pulsu, Resorptione, Auditu et Tactu.* Leipzig: Koehler. — Discovery of proportional sensory discrimination ($\Delta I / I = k$).
- **Fechner, G. T. (1860).** *Elemente der Psychophysik.* Leipzig: Breitkopf und Härtel. — Logarithmic integration of Just Noticeable Differences governing multiplicative typographic, spatial, and sensory hierarchies.
- **Mach, E. (1865).** *Über die Wirkung der räumlichen Vertheilung des Lichtreizes auf die Netzhaut.* Sitzungsberichte der Kaiserlichen Akademie der Wissenschaften, 52, 303–322. — Discovery of Mach bands caused by second-derivative luminance gradient discontinuities; grounds Monolith's $C^2$ scrims.
- **Stevens, S. S. (1957).** *On the psychophysical law.* Psychological Review, 64(3), 153–181. — Power-law scaling $\psi(I) = k I^\beta$ reporting perceived brightness exponent $\beta \approx 0.33 \approx 1/3$ under classic dark-adapted conditions.
- **Tinker, M. A. (1963).** *Legibility of Print.* Ames, IA: Iowa State University Press. — Empirical synthesis of line length, type size, and leading effects on print reading speed and eye-movement efficiency.
- **Bouma, H. (1970).** *Interaction effects in parafoveal letter recognition.* Nature, 226(5241), 177–178. — Discovery of visual crowding and critical spacing proportional to eccentricity; grounds positive small-size letter tracking.
- **Curcio, C. A., Sloan, K. R., Kalina, R. E., & Hendrickson, A. E. (1990).** *Human photoreceptor topography.* Journal of Comparative Neurology, 292(4), 497–523. — Anatomical measurement of the rod-free human foveola ($0.350\text{ mm}$, **$1.25^\circ$** angular subtense); optical anchor for $M = 60\text{ u} \equiv 1.25^\circ$.
- **Rayner, K. (1998).** *Eye movements in reading and information processing: 20 years of research.* Psychological Bulletin, 124(3), 372–422. — Quantitative synthesis of fixations (`200–250 ms`), saccades (`20–35 ms`, `7–9` chars), asymmetric perceptual span (`3–4` left, `14–15` right), and return-sweep mechanics.
- **Dyson, M. C. (2004).** *How physical text layout affects reading from screen.* Behaviour & Information Technology, 23(6), 377–393. — Review of empirical screen-reading studies linking line length and column geometry to reading performance.
- **Bringhurst, R. (2012).** *The Elements of Typographic Style* (4th ed.). Point Roberts, WA: Hartley & Marks. — Classic typographic convention placing comfortable single-column prose measures near `60–72 ch`.
- **Pelli, D. G., & Tillman, K. A. (2008).** *The uncrowded window of object recognition.* Nature Neuroscience, 11(10), 1129–1135. — Formalization of Bouma's Law as the primary bottleneck governing reading speed and visual span.
- **Legge, G. E., & Bigelow, C. A. (2011).** *Does print size matter for reading? A review of findings from vision science and typography.* Journal of Vision, 11(5):8, 1–22. — Empirical determination of the fluent angular reading range ($0.2^\circ\text{–}2.0^\circ$ x-height) and Critical Print Size ($0.2^\circ$).
- **Piepenbrock, C., Mayr, S., Mund, I., & Buchner, A. (2013).** *Positive display polarity is advantageous for both younger and older adults.* Ergonomics, 56(7), 1116–1124; and **Piepenbrock, C., Mayr, S., & Buchner, A. (2014).** *Positive display polarity is particularly advantageous for small character sizes.* Human Factors, 56(5), 942–951. — Empirical proof of pupil constriction acuity gain and dark-mode halation; grounds asymmetric dark/light OKLCH $\Delta L$ steps and non-pure-black grounds.
- **Ottosson, B. (2020).** *A perceptual color space for image processing (Oklab).* — Cube-root cone-response color space ($l^{1/3}, m^{1/3}, s^{1/3}$) eliminating hue distortion across lightness ramps.
- **Somers, A. (2019–present).** *APCA-W3 (Accessible Perceptual Contrast Algorithm).* W3C Silver / Visual Contrast Group draft specification. — Polarity-asymmetric luminance contrast exponents (`0.56/0.57` normal polarity, `0.65/0.62` reverse polarity) and spatial-frequency $|L_c|$ readability thresholds (`90, 75, 60, 45, 30, 15`).

### Physics, Optics, and Biomechanics
- **Snell's Law (Snellius, 1621; Descartes, 1637).** Classical geometric optics law of refraction $n_1 \sin\theta_1 = n_2 \sin\theta_2$ governing ray bending across dielectric boundaries ($n_1 = 1.00$ air to $n_2 = 1.50$ optical crown glass).
- **Flash, T., & Hogan, N. (1985).** *The coordination of arm movements: An experimentally confirmed mathematical model.* Journal of Neuroscience, 5(7), 1688–1703. — Minimum-jerk optimal control derivation yielding the $C^2$ quintic trajectory $10\tau^3 - 15\tau^4 + 6\tau^5$.
- **Schlick, C. (1994).** *An inexpensive BRDF model for physically-based rendering.* Computer Graphics Forum, 13(3), 233–246. — Fresnel reflectance approximation $F(\theta) = F_0 + (1 - F_0)(1 - \cos\theta)^5$ yielding $F_0 = 0.04$ for optical glass ($n = 1.50$).
- **Dandekar, K., Raju, B. I., & Srinivasan, M. A. (2003).** *3-D finite-element models of human and monkey fingertips to investigate the mechanics of tactile sense.* Journal of Biomechanical Engineering (MIT Touch Lab), 125(5), 682–691. — Fingertip biomechanics and contact pad dimensions (`16–20 mm` index, `~25 mm` thumb).
- **Parhi, P., Karlson, A. K., & Bederson, B. B. (2006).** *Target size study for one-handed thumb use on small touchscreen devices.* Proceedings of MobileHCI 2006, 203–210. — Empirical minimum touch target floors (`9.2 mm` discrete, `9.6 mm` serial) anchoring the Dual Scaling Theorem.

### Motor Control, Cognitive Psychology, and Temporal Perception
- **Wertheimer, M. (1923).** *Untersuchungen zur Lehre von der Gestalt II.* Psychologische Forschung, 4, 301–350. — Foundational Gestalt principles of proximity, similarity, closure, and good continuation.
- **Hick, W. E. (1952).** *On the rate of gain of information.* Quarterly Journal of Experimental Psychology, 4(1), 11–26; and **Hyman, R. (1953).** *Stimulus information as a determinant of reaction time.* Journal of Experimental Psychology, 45(3), 188–196. — Logarithmic choice reaction time as a function of Shannon entropy $RT = a + b \log_2(N + 1)$.
- **Fitts, P. M. (1954).** *The information capacity of the human motor system in controlling the amplitude of movement.* Journal of Experimental Psychology, 47(6), 381–391; and **MacKenzie, I. S. (1992).** *Fitts' law as a research and design tool in human-computer interaction.* Human-Computer Interaction, 7(1), 91–139. — Aimed movement timing and Shannon Index of Difficulty $\operatorname{ID} = \log_2(D/W + 1)$.
- **Miller, G. A. (1956).** *The magical number seven, plus or minus two: Some limits on our capacity for processing information.* Psychological Review, 63(2), 81–97. — Early characterization of cognitive chunking.
- **Doherty, W. J., & Thadani, A. J. (1982).** *The economic value of rapid response time.* IBM Technical Report GE20-0752-0. — Discovery of the `400 ms` cognitive flow ceiling.
- **Card, S. K., Moran, T. P., & Newell, A. (1983).** *The Psychology of Human-Computer Interaction.* Hillsdale, NJ: Lawrence Erlbaum Associates. — Model Human Processor cycle times ($\tau_p = 100\text{ ms}$, $\tau_c = 70\text{ ms}$, $\tau_m = 70\text{ ms}$).
- **Palmer, S. E. (1992).** *Common region: A new principle of perceptual grouping.* Cognitive Psychology, 24(3), 436–447. — Proof that enclosing surfaces override proximity and similarity.
- **Nielsen, J. (1993).** *Usability Engineering.* Boston: Academic Press. — Canonical response-time engineering windows (`0.1 s`, `1.0 s`, `10 s`).
- **Accot, J., & Zhai, S. (1997).** *Beyond Fitts' law: Models for trajectory-based HCI tasks.* Proceedings of ACM CHI 1997, 295–302. — Steering Law $T = a + b \int ds/W(s)$ governing sliders, scrollbars, and hierarchical submenu tunnels.
- **Pöppel, E. (1997).** *A hierarchical model of temporal perception.* Trends in Cognitive Sciences, 1(2), 56–61. — Neurocognitive `~30 ms` event-ordering window and `~3 s` subjective present integration window.
- **Cowan, N. (2001).** *The magical number 4 in short-term memory: A reconsideration of mental storage capacity.* Behavioral and Brain Sciences, 24(1), 87–114. — Pure working memory focus capacity of $4 \pm 1$ chunks; grounds Monolith's four grouping levels and chunking caps.
- **Norman, D. A. (2013).** *The Design of Everyday Things* (Revised and Expanded Edition). New York: Basic Books. — Formal distinction between physical affordances and perceptible signifiers governing honest control feedback.

### Direct Manipulation, Data Visualization, and Human-AI Interaction
- **Shneiderman, B. (1983).** *Direct manipulation: A step beyond programming languages.* IEEE Computer, 16(8), 57–69. — Four pillars of continuous representation, physical action, rapid reversible steps, and immediate feedback.
- **Tufte, E. R. (1983).** *The Visual Display of Quantitative Information.* Cheshire, CT: Graphics Press. — Data-ink ratio maximization, elimination of chartjunk, and small multiples for multivariate comparison.
- **Cleveland, W. S., & McGill, R. (1984).** *Graphical perception: Theory, experimentation, and application to the development of graphical methods.* Journal of the American Statistical Association (JASA), 79(387), 531–554. — Experimental accuracy hierarchy of elementary visual encoding tasks (position, length, angle, area, volume, color saturation).
- **Shneiderman, B. (1996).** *The eyes have it: A task by data type taxonomy for information visualizations.* Proceedings of the IEEE Symposium on Visual Languages, 336–343. — Visual Information-Seeking Mantra (*Overview first, zoom and filter, then details-on-demand*).
- **Amershi, S., Weld, D., Vorvoreanu, M., Fourney, A., Nushi, B., Collisson, P., Suh, J., Iqbal, S., Bennett, P. N., Inkpen, K., Teevan, J., Kikin-Gil, R., & Horvitz, E. (2019).** *Guidelines for human-AI interaction.* Proceedings of the ACM CHI Conference on Human Factors in Computing Systems (CHI '19), Paper 3, 1–13. — Eighteen empirically validated guidelines across four temporal stages governing calibrated expectations, proportional autonomy, inspectable provenance, and direct correction.

### International Standards
- **ISO 9241-303 (2011).** *Ergonomics of human-system interaction — Part 303: Requirements for electronic visual displays.* (`16'` minimum character height, `20'–22'` preferred range).
- **W3C CSS Values and Units Module Level 4.** Reference pixel angular definition (`0.0213°` at `28 in` / `96 dpi`).
- **W3C WCAG 2.2 (2023).** *Web Content Accessibility Guidelines 2.2.* SC 2.5.8 Target Size Minimum (`24 px`), SC 2.5.5 Target Size Enhanced (`44 px`), and SC 2.2.2 Pause, Stop, Hide.
- **W3C Internationalization (i18n) & Unicode UAX #9.** Bidirectional text algorithm, logical layout mirroring, and short-string translation expansion (`+100%–200%` short labels, `+25%–40%` prose).

---

## 2. Master Equation Sheet

| Domain | Governing Equation |
| :--- | :--- |
| **Foveolar Projection** | $1\text{ u}(D) = 2 D \tan\!\left(\dfrac{1.25^\circ}{120}\right) \approx 3.636 \times 10^{-4}\, D$ |
| **Dual Scaling Theorem** | $S_{\text{target}} = \max\!\bigl(s_u \cdot 1\text{ u}(D),\; 9.6\text{ mm}\bigr)$ *(direct touch)* |
| **Container Progress** | $t(W) = \operatorname{clamp}\!\left(0,\; \dfrac{W^{1/3} - (6M)^{1/3}}{(24M)^{1/3} - (6M)^{1/3}},\; 1\right)$ |
| **Cubic Superellipse** | $\left\|\dfrac{x}{R}\right\|^{3} + \left\|\dfrac{y}{R}\right\|^{3} = 1, \qquad x(\theta) = R\cos^{2/3}\theta,\; y(\theta) = R\sin^{2/3}\theta$ |
| **Concentric Factor** | $\gamma = \dfrac{2 - \sqrt{2}}{2 - 2^{2/3}} \approx 1.41975$ |
| **Hyperbolic Radius** | $R(S_0) = \dfrac{M_p \cdot S_0}{S_0 + 2 M_p}$ |
| **Unified Corner & Nesting** | $R(S_0, P) = \operatorname{clamp}\!\left(0,\; \dfrac{M_p S_0}{S_0 + 2M_p} - \sum b_i - \gamma \sum P_i,\; R\left(S_{\text{inner}}\right)\right)$; use the raw child solve before snapping and $\lceil R/\gamma\rceil$ for a medium card |
| **Corner Clearance & Focus** | $C(R) = R\left(1 - 2^{-1/3}\right), \qquad R_{\text{focus}} = R_{\text{el}} + \gamma \cdot \text{offset}$ |
| **Body Size & Scale Ratio** | $B(t) = B(0)\left(1 + 2^{-n} t\right), \qquad r(t) = r(0)\cdot\left[\dfrac{r(1)}{r(0)}\right]^{t}$ |
| **Typographic Ladder** | $s(k, t) = B(t)\cdot r(t)^k\ (k \ge 0); \qquad s(k, t) = \max\!\left(\dfrac{M}{5},\; \dfrac{B(t)}{r_{\text{neg}}^{-k}}\right)\ (k < 0)$ |
| **Line-Height & Tracking** | $\operatorname{lineHeight}(s) = 1 + \dfrac{M / 2^n}{s}, \qquad \operatorname{tracking}(s) = \dfrac{1}{n \cdot 2^n}\left(\dfrac{M/4}{s} - 1\right)\text{ em}$ |
| **Intrinsic Columns & Bento** | $k = \operatorname{clamp}\!\left(1,\; \left\lfloor \dfrac{W + \text{gap}}{\text{cardMin} + \text{gap}} \right\rfloor,\; k_{\max}\right), \qquad \text{span} = \min(w, k)$ |
| **Brand Chroma Envelope** | $C(L) = \min\!\Bigl(C_{\text{ref}} \cdot \sin(\pi L),\; C_{\max,\text{gamut}}(L, H)\Bigr)$ over $L \in [0.19, 0.90]$ |
| **Elevation & Area-Light Shadows** | $z_k = \dfrac{M}{12} \cdot 2^{k-1},\; y_{\text{key}} = \dfrac{z}{2},\; b_{\text{key}} = \dfrac{n}{2} z,\; y_{\text{con}} = 1,\; b_{\text{con}} = 1 + \dfrac{z}{4},\; \alpha_{\text{key}} = \dfrac{2^{-2}}{1 + z/(M/2)},\; \alpha_{\text{con}} = \dfrac{2^{-n}}{1 + z/(M/4)}$ |
| **Schlick Fresnel & Meniscus** | $F(\theta) = F_0 + (1 - F_0)(1 - \cos\theta)^5\ (F_0 = 0.04); \qquad \rho(x,y) = (\|x\|^3 + \|y\|^3)^{1/3},\; \rho_0 = 2(1 - 2^{-1/3})$ |
| **Spring Engine & Bounded Mass** | $m\ddot{x} + c\dot{x} + k(x - x_{\text{target}}) = 0, \qquad m(A) = \operatorname{clamp}\!\left(0.5,\; \left(\dfrac{A}{M^2}\right)^{1/3},\; 4\right), \qquad \omega_{\text{ref}} = \dfrac{M}{2}$ |
| **Hyperbolic Duration & Curves** | $T(d) = 100 + 300 \cdot \dfrac{d}{d + 4M}\text{ ms}, \qquad x_{C^2}(\tau) = 10\tau^3 - 15\tau^4 + 6\tau^5, \qquad x_{n3}(\tau) = 1 - (1-\tau)^3$ |
| **Rubber-Band Resistance** | $\operatorname{offset}(x) = \operatorname{sign}(x)\cdot \dfrac{2M \|x\|}{\|x\| + 2M}$ |
| **Fitts, Steering & Hick** | $\operatorname{ID} = \log_2\!\left(\dfrac{D}{W} + 1\right), \qquad T_{\text{steer}} = a + b\int\dfrac{ds}{W(s)}, \qquad RT = a + b\log_2(N + 1)$ |
| **Icon Grid & Optical Mass** | $S_{\text{icon}} \in \{12, 15, 20, 24, 30\}\text{ u}, \quad w = \dfrac{S_{\text{icon}}}{12}, \quad d_{\text{circle}} = (1 + 2^{-n}) a = 1.125 a, \quad x_{\text{centroid}} = \dfrac{b}{n}$ |
| **Data-Ink Ratio** | $\text{Data-Ink Ratio} = \dfrac{\text{Data-Ink}}{\text{Total Graphic Ink}}$ (Tufte, 1983) |

---

## 3. Constant Provenance Ledger

The ledger records the provenance of shared parameters under the Five-Class Provenance Rule ([The Three Axes](../01-axioms/the-three-axes.md)):

| Constant / Parameter | Value | Class | Exact Provenance |
| :--- | :---: | :---: | :--- |
| Base measure $M$ | `60 u` | **I** | Superior highly composite root constant (Ramanujan, 1915); 12 divisors |
| Cubic exponent $n$ | `3` | **I** | Smallest integer achieving $G^2$ superellipse continuity; cube-root duality |
| Concentric factor $\gamma$ | `1.41975` | **I** | Exact theorem: $(2 - \sqrt{2}) / (2 - 2^{2/3})$ |
| Ratio roots $\sqrt{\gamma},\; \gamma^{1/4}$ | `1.19153`, `1.09157` | **I** | Square and fourth roots of $\gamma$ |
| Binary micro depth $2^{-n}$ | `0.125` | **I** | Exact binary subdivision at depth $n = 3$ |
| Corner clearance factor $1 - 2^{-1/n}$ | `0.20630` | **I** | Exact $45^\circ$ axial intrusion of $\|x\|^3 + \|y\|^3 = 1$ |
| Meniscus flat core $\rho_0$ | `0.41260` | **I** | $2(1 - 2^{-1/n})$, exact dual corner-clearance complement |
| Inverse cubic quantum $\Delta_0$ | `1/24 ≈ 0.04167` | **I + V** | $1 / (n \cdot 2^n)$; reused by convention as both tracking coefficient and OKLCH $\Delta L_0$ step |
| Fluid width bounds $W_{\min}, W_{\max}$ | `360 u`, `1440 u` | **I** | Exact multiples $6M$ and $24M$ |
| Editorial / Dense caps $M_p$ | `60 u`, `20 u` | **I** | $M$ and $M / n$ |
| Editorial / Dense body $B(0)$ | `15.00 u`, `12.59 u` | **I** | $M / 4$ and modular shift $(M/4) / \sqrt{\gamma}$ |
| Legibility floor $s_{\min}$ | `12.00 u` | **I + V** | $M / 5 = 15'$ em-height; logical profile floor, not measured glyph height |
| Reading and display verification | `12′` critical x-height; `16′` minimum character height, `20′–22′` preferred | **III** | Legge & Bigelow (2011); ISO 9241-303. Measure actual glyphs separately from em size. |
| Harmonic control heights | `20, 24, 30, 36, 40, 45, 48 u` | **I + III** | Exact fractions of $M = 60$; `24 u` matches WCAG 2.2 SC 2.5.8 |
| Elevation heights $z_k$ | `5, 10, 20, 40 u` | **I + V** | Octave series $(M/12) \cdot 2^{k-1}$ |
| Overhead light angle & aperture | $\tan\theta_L = 1/2,\; \tan\alpha_L = n/2$ | **II** | Single overhead area-light geometric optics |
| Glass refractive index & Fresnel $F_0$ | $n_{\text{glass}} = 1.50,\; F_0 = 0.04,\; 2F_0 = 0.08$ | **II** | Optical crown glass (`~1.50–1.52`), Schlick (1994) normal & dark-rim reflectance |
| Highlighted row tint & inset contour | `12.5%` ($2^{-n}$), `50%` ($1/2$) | **I** | Binary cube-depth tint and half-strength active contour (100% on focus) |
| Harmonic icon frames & stroke | `12, 15, 20, 24, 30 u`; $w = S / 12$ | **I + III** | Exact fractions of $M = 60$ harmonized to regular/medium typographic stems |
| Drag hysteresis dead-zone | `4 u` ($M / 15$) | **I + V** | Exact $M$-divisor inside typical `~3–8 px` drag-threshold ergonomics to prevent accidental drags on tap |
| Reference spring freq, mass clamp & damping | $\omega_{\text{ref}} = M/2$, $m \in [0.5, 4]$, $\zeta \in \{1, 1/\sqrt{\gamma}\}$ | **I + II + III** | Critically damped step from rest reaches 2% error in less than `400 ms` |
| Brand ramp lightness bounds $L_{100}, L_{900}$ | `0.90`, `0.19` | **II + III** | Inside polarity grounds (`0.955` light, `0.145` dark) for APCA separation |
| Categorical chart hues & iso-luminance | $\le 6$ series; `L ≈ 0.715` dark / `0.54` light | **II + III** | Cowan tracking cap + OKLCH perceptual equity and APCA $\|L_c\| \ge 45$ across all hues |
| Disabled opacity ceiling | `0.349` ($\approx 35\%$) | **I + V** | $\gamma^{-n}$ attenuation ceiling aligning with common `~35–38%` disabled UI opacity conventions |
| Focus ring separation | `48` / `58` APCA $\|L_c\|$ | **V** | Monolith focus policy: 48 on the darker polarity, 58 on the lighter polarity. Monolith mandates APCA only for contrast conformance. |
| Subtle surface separation | `15` APCA $\|L_c\|$ | **III + V** | Quietest APCA-W3 non-text band still distinguishable on opaque surfaces across themes |
| Overlay stack order | `0..5` (base, sticky, header, drawer, modal, toast) | **V** | Rank order derived from occlusion geometry; toast outranks every transient surface |
| Notification dwell | `3–5 s` plain, `6–8 s` Undo default, `6 s` minimum | **V** | Reading time for one line plus an undo decision before the toast leaves |
| Rubber-band asymptote $D$ | `120 u` | **I + V** | $2M$ hyperbolic resistance scale matched to typical drag reach |
| Stagger cap | `60 ms` | **III + V** | Ceiling matching the numerical value of $M$ to keep batch arrivals inside Doherty `400 ms` flow |
| Foveola visual angle $\theta_M$ | `1.25°` (`75'`) | **III** | Curcio et al. (1990) rod-free foveola measurement |
| Direct-touch anatomical floor $L_{\text{hand}}$ | `9.6 mm` | **III** | Parhi, Karlson & Bederson (2006); Dandekar et al. (2003) |
| Spatial gaze angular floor | `72 u` (`1.50°`) | **III + V** | $6M/5$ minimum angular floor above typical `~1°` headset eye-tracker error (comfort layouts such as visionOS use wider `~3.3°` hits at `1 m`) |
| Reading measure | `60 – 72 ch` | **III** | Typographic convention and reading-layout studies (Tinker, 1963; Dyson, 2004; Bringhurst, 2012); return-sweep context from Rayner (1998) |
| Derived character layout bounds | `20–72 ch` panels; `26/22 ch` cards; `38/28 ch` split; `132 ch` region | **V** | Sub-measure (`~1/3..1/2`) and dual-measure (`~2×`) bounds of the `60–72 ch` span (Tinker, 1963; Dyson, 2004; Bringhurst, 2012) |
| Working memory & grouping levels | `4 ± 1` (`4` levels) | **III** | Cowan (2001) pure focus-of-attention limit |
| Weber hierarchical separation | `>= 1.2×` | **III + V** | Weber–Fechner proportional scaling (length JND is `~3–5%`); `1.2×` (`20%`) provides wide hierarchical margin |
| Temporal perception windows | `30 ms / 100 ms / 400 ms / 1 s / 3 s / 10 s` | **III** | Pöppel (1997); Card, Moran & Newell (1983); Doherty (1982); Nielsen (1993) |
| APCA contrast exponents & floors | `0.56/0.57`, `0.65/0.62`; `\|Lc\| 90/75/60/45/30` | **III + V** | APCA-W3 model; application-specific thresholds |
| Intensity multipliers | `0.75`, `1.00`, `1.25` | **V** | Compact, regular, roomy; hierarchy guard takes priority |
| Section caps | `5 L`, `3 L` | **V** | Editorial and Dense maximum vertical separation |
| Interaction windows | `≤ 30 ms` visual, `≤ 30 ms` sensory, `≤ 100 ms` steering | **III + V** | Modality-specific event budgets |
| Loading | `400 ms` local and minimum hold, `1 s` structural | **III + V** | Time and Feedback, unless known long load |
| Focus geometry | `2 u` keyboard, `1 u` highlight | **V** | Distinct keyboard and pointer indicators |
| Attention budget | `1` primary; `85–95%` neutral | **V** | Scope and screen-area policy |
| Base neutral hue & brand accent hue | $H_{\text{base}} \approx 75^\circ$, custom $H_{\text{brand}}$ | **IV** | Bounded aesthetic seeds; lightness, gamut, and APCA remain locked |
| Duration half-distance | `4M` (`240 u`) | **V** | Hyperbolic duration midpoint parameter in $T(d) = \tau_p + (T_{\text{Doherty}} - \tau_p) \cdot d / (d + 4M)$ |
| Folding & drawer thresholds | `7M / 10M / 12M` (`420 / 600 / 720 u`) | **V** | Container-local thresholds for `TileStrip` stepping (`7M`, `10M`), floating-nav fold floor (`10M`), and sidebar-to-drawer collapse (`12M`) |
| Shadow geometry offsets | `y_key = z/2`, `y_contact = 1 u`, `b_contact = 1 + z/4` | **II + V** | Key offset from $\theta_L = \arctan(1/2)$; fixed `1 u` contact anchor and linear spread convention |
| Accent fill-lock step | `0.005` OKLCH `L` | **V** | Iterative lightness decrement step when locking mid-band accent fills to `\|Lc\| ≥ 75` |
| Status APCA solver buffer | `+1` `\|Lc\|` | **V** | Headroom margin added by status and danger border solvers above target floor (`31` / `49` / `59`) |
| Scrollbar safe-zone offset | `M/15` (`4 u`) | **I + V** | Minimum edge inset matching the `4 u` hysteresis unit (`M/15`) before corner-curve clearance applies |

---

## Related

- [The Three Axes](../01-axioms/the-three-axes.md)
- [Root Constants and Units](../01-axioms/root-constants-and-units.md)
- [Binding Contract](binding-contract.md)
- [Web and React Binding](web-and-react.md)
