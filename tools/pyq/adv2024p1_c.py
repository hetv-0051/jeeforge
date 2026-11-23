# JEE Advanced 2024 Paper 1 — Chemistry. Question text: official paper. Answers: published key, cross-checked. Solutions: JEEForge.
Q = []
def add(**k): Q.append(k)
def mo(*rows): return [", ".join(f"({k}) → ({v})" for k, v in zip("PQRS", r)) for r in rows]
FIG = "/data/pyq/fig/"
def figopts(): return ["Structure (A) in the figure", "Structure (B) in the figure", "Structure (C) in the figure", "Structure (D) in the figure"]
add(n=1, s="chemistry", ch="States of Matter", type="mcq",
 q=r"A closed vessel contains 10 g of an ideal gas X at 300 K, which exerts 2 atm pressure. At the same temperature, 80 g of another ideal gas Y is added to it and the pressure becomes 6 atm. The ratio of root mean square velocities of X and Y at 300 K is",
 o=[r"$2\sqrt2:\sqrt3$", r"$2\sqrt2:1$", r"$1:2$", r"$2:1$"], a=3,
 sol=r"Same $V$ and $T$, so pressure $\propto$ moles: $n_X:n_Y=2:4=1:2$.\n$M_X=\frac{10}{n_X}$, $M_Y=\frac{80}{2n_X}=\frac{40}{n_X}$, so $M_Y=4M_X$.\n$v_{rms}\propto\frac{1}{\sqrt M}$: $\frac{v_X}{v_Y}=\sqrt{\frac{M_Y}{M_X}}=2$. Answer (D).",
 con=r"Partial pressure ∝ moles at fixed V, T; v_rms = √(3RT/M).")
add(n=2, s="chemistry", ch="Redox Reactions & Electrochemistry", type="mcq",
 q=r"At room temperature, disproportionation of an aqueous solution of in situ generated nitrous acid (HNO$_2$) gives the species",
 o=[r"H$_3$O$^+$, NO$_3^-$ and NO", r"H$_3$O$^+$, NO$_3^-$ and NO$_2$", r"H$_3$O$^+$, NO$^-$ and NO$_2$", r"H$_3$O$^+$, NO$_3^-$ and N$_2$O"], a=0,
 sol=r"N in HNO$_2$ is $+3$. It disproportionates to $+5$ (nitrate) and $+2$ (nitric oxide): $$3\,\text{HNO}_2\rightarrow \text{H}_3\text{O}^++\text{NO}_3^-+2\,\text{NO}$$ (written with water as $3\text{HNO}_2\to\text{HNO}_3+2\text{NO}+\text{H}_2\text{O}$). Answer (A).",
 con=r"Disproportionation: one species is both oxidised and reduced (+3 → +5 and +2).")
add(n=3, s="chemistry", ch="Biomolecules", type="mcq", fig=[FIG + "adv24p1_c03_info.webp", FIG + "adv24p1_c03_opts.webp"],
 q=r"Aspartame, an artificial sweetener, is a dipeptide aspartyl phenylalanine methyl ester. The structure of aspartame is\n(Structures of phenylalanine and aspartic acid, and the four options, are shown in the figure.)",
 o=figopts(), a=1,
 sol=r"Aspartyl-phenylalanine methyl ester means: aspartic acid is the N-terminal residue (free $\text{NH}_2$), its $\alpha$-COOH forms the peptide bond with the $\text{NH}_2$ of phenylalanine, its side-chain $\text{CH}_2\text{COOH}$ stays free, and phenylalanine's COOH is a methyl ester.\n(A) links the side-chain COOH (a $\beta$-peptide). (C) has Phe as the N-terminal residue. (D) has the ester on aspartate and free COOH on Phe.\nAnswer (B).",
 con=r"Name order of a peptide = N-terminus first; 'methyl ester' sits on the C-terminal residue.")
add(n=4, s="chemistry", ch="Coordination Compounds", type="mcq",
 q=r"Among the following options, select the option in which each complex in Set-I shows geometrical isomerism and the two complexes in Set-II are ionization isomers of each other.\n[en = H$_2$NCH$_2$CH$_2$NH$_2$]",
 o=[r"Set-I: [Ni(CO)$_4$] and [PdCl$_2$(PPh$_3$)$_2$]; Set-II: [Co(NH$_3$)$_5$Cl]SO$_4$ and [Co(NH$_3$)$_5$(SO$_4$)]Cl",
    r"Set-I: [Co(en)(NH$_3$)$_2$Cl$_2$] and [PdCl$_2$(PPh$_3$)$_2$]; Set-II: [Co(NH$_3$)$_6$][Cr(CN)$_6$] and [Cr(NH$_3$)$_6$][Co(CN)$_6$]",
    r"Set-I: [Co(NH$_3$)$_3$(NO$_2$)$_3$] and [Co(en)$_2$Cl$_2$]; Set-II: [Co(NH$_3$)$_5$Cl]SO$_4$ and [Co(NH$_3$)$_5$(SO$_4$)]Cl",
    r"Set-I: [Cr(NH$_3$)$_5$Cl]Cl$_2$ and [Co(en)(NH$_3$)$_2$Cl$_2$]; Set-II: [Cr(H$_2$O)$_6$]Cl$_3$ and [Cr(H$_2$O)$_5$Cl]Cl$_2\cdot$H$_2$O"], a=2,
 sol=r"(A) Tetrahedral [Ni(CO)$_4$] has no geometrical isomers.\n(B) Set-II swaps metals between cation and anion: coordination isomers, not ionization isomers.\n(C) [Co(NH$_3$)$_3$(NO$_2$)$_3$] (MA$_3$B$_3$: fac/mer) and [Co(en)$_2$Cl$_2$] (cis/trans) both show geometrical isomerism; the Set-II pair exchanges Cl$^-$ and SO$_4^{2-}$ between the sphere and the counter-ion: ionization isomers. ✓\n(D) [Cr(NH$_3$)$_5$Cl]$^{2+}$ (MA$_5$B) has no geometrical isomer; Set-II are hydrate isomers.\nAnswer (C).",
 con=r"Ionization isomers swap a ligand with the counter-ion; MA₅B has no geometrical isomers.")
add(n=5, s="chemistry", ch="Atomic Structure", type="multi",
 q=r"Among the following, the correct statement(s) for electrons in an atom is(are)",
 o=[r"Uncertainty principle rules out the existence of definite paths for electrons.", r"The energy of an electron in $2s$ orbital of an atom is lower than the energy of an electron that is infinitely far away from the nucleus.", r"According to Bohr's model, the most negative energy value for an electron is given by $n=1$, which corresponds to the most stable orbit.", r"According to Bohr's model, the magnitude of velocity of electrons increases with increase in values of $n$."], a=[0,1,2],
 sol=r"(A) Position and momentum cannot both be exact, so a definite trajectory cannot be defined. Correct.\n(B) A bound electron has negative energy; at infinity the energy is zero. Correct.\n(C) $E_n\propto-\frac{1}{n^2}$ is most negative at $n=1$, the most stable orbit. Correct.\n(D) In Bohr's model $v\propto\frac{Z}{n}$, so speed decreases as $n$ increases. Wrong.\nAnswer: (A), (B), (C).",
 con=r"Bohr: Eₙ ∝ −Z²/n², vₙ ∝ Z/n, rₙ ∝ n²/Z.")
add(n=6, s="chemistry", ch="Aldehydes, Ketones & Carboxylic Acids", type="multi",
 q=r"Reaction of iso-propylbenzene with O$_2$ followed by the treatment with H$_3$O$^+$ forms phenol and a by-product P. Reaction of P with 3 equivalents of Cl$_2$ gives compound Q. Treatment of Q with Ca(OH)$_2$ produces compound R and calcium salt S.\nThe correct statement(s) regarding P, Q, R and S is(are)",
 o=[r"Reaction of P with R in the presence of KOH followed by acidification gives (CH$_3$)$_2$C(OH)CCl$_3$", r"Reaction of R with O$_2$ in the presence of light gives phosgene gas", r"Q reacts with aqueous NaOH to produce Cl$_3$CCH$_2$OH and Cl$_3$CCOONa", r"S on heating gives P"], a=[0,1,3],
 sol=r"Cumene process: P = acetone. Acetone + 3 Cl$_2$ → Q = CH$_3$COCCl$_3$. Base cleaves it (haloform): R = CHCl$_3$, S = calcium acetate (CH$_3$COO)$_2$Ca.\n(A) Base-catalysed addition of CHCl$_3$ to acetone gives chloretone, (CH$_3$)$_2$C(OH)CCl$_3$. Correct.\n(B) $2\,\text{CHCl}_3+\text{O}_2\xrightarrow{h\nu}2\,\text{COCl}_2+2\,\text{HCl}$. Correct.\n(C) Q undergoes the haloform cleavage (CHCl$_3$ + CH$_3$COONa); the products listed come from chloral (Cannizzaro). Wrong.\n(D) Dry distillation of calcium acetate gives acetone. Correct.\nAnswer: (A), (B), (D).",
 con=r"Cumene → phenol + acetone; methyl ketone + Cl₂/base → haloform reaction.")
add(n=7, s="chemistry", ch="Chemical Bonding & Molecular Structure", type="multi",
 q=r"The option(s) in which at least three molecules follow Octet Rule is(are)",
 o=[r"CO$_2$, C$_2$H$_4$, NO and HCl", r"NO$_2$, O$_3$, HCl and H$_2$SO$_4$", r"BCl$_3$, NO, NO$_2$ and H$_2$SO$_4$", r"CO$_2$, BCl$_3$, O$_3$ and C$_2$H$_4$"], a=[0,3],
 sol=r"Exceptions: NO and NO$_2$ are odd-electron molecules; BCl$_3$ has only 6 electrons on B; H$_2$SO$_4$ has an expanded octet on S (12 electrons in its usual Lewis structure). CO$_2$, C$_2$H$_4$, O$_3$ and HCl follow the rule (H follows the duet).\n(A) CO$_2$, C$_2$H$_4$, HCl: three. ✓\n(B) O$_3$, HCl: two. ✗\n(C) none. ✗\n(D) CO$_2$, O$_3$, C$_2$H$_4$: three. ✓\nAnswer: (A), (D).",
 con=r"Octet exceptions: odd-electron (NO, NO₂), incomplete (BCl₃), expanded (S in H₂SO₄, SF₆).")
add(n=8, s="chemistry", ch="Chemical Thermodynamics", type="num", a=8120, fig=FIG + "adv24p1_c08.webp",
 q=r"Consider the following volume–temperature (V–T) diagram for the expansion of 5 moles of an ideal monoatomic gas.\nConsidering only P-V work is involved, the total change in enthalpy (in Joule) for the transformation of state in the sequence X→Y→Z is ______.\n[Use the given data: Molar heat capacity of the gas for the given temperature range, $C_{V,m}=12$ J K$^{-1}$ mol$^{-1}$ and gas constant, $R=8.3$ J K$^{-1}$ mol$^{-1}$]",
 sol=r"X→Y is at constant $T=335$ K: for an ideal gas $\Delta H=0$.\nY→Z: $T$ rises from 335 K to 415 K. Enthalpy of an ideal gas depends only on $T$: $$\Delta H=nC_{P,m}\Delta T=5\times(12+8.3)\times80=8120\ \text{J}.$$",
 con=r"Ideal gas: ΔH = n C_p ΔT for any path; C_p = C_v + R.")
add(n=9, s="chemistry", ch="Chemical Kinetics", type="num", a=3,
 q=r"Consider the following reaction, $$2\text{H}_2(g)+2\text{NO}(g)\rightarrow\text{N}_2(g)+2\text{H}_2\text{O}(g)$$ which follows the mechanism given below: $$2\text{NO}(g)\ \underset{k_{-1}}{\overset{k_1}{\rightleftharpoons}}\ \text{N}_2\text{O}_2(g)\quad\text{(fast equilibrium)}$$ $$\text{N}_2\text{O}_2(g)+\text{H}_2(g)\xrightarrow{k_2}\text{N}_2\text{O}(g)+\text{H}_2\text{O}(g)\quad\text{(slow reaction)}$$ $$\text{N}_2\text{O}(g)+\text{H}_2(g)\xrightarrow{k_3}\text{N}_2(g)+\text{H}_2\text{O}(g)\quad\text{(fast reaction)}$$\nThe order of the reaction is ______.",
 sol=r"Rate = rate of the slow step $=k_2[\text{N}_2\text{O}_2][\text{H}_2]$. From the fast equilibrium, $[\text{N}_2\text{O}_2]=\frac{k_1}{k_{-1}}[\text{NO}]^2$.\nRate $=\frac{k_1k_2}{k_{-1}}[\text{NO}]^2[\text{H}_2]$: order $2+1=3$.",
 con=r"Rate-determining step + pre-equilibrium to remove the intermediate.")
add(n=10, s="chemistry", ch="Alcohols, Phenols & Ethers", type="num", a=18,
 q=r"Complete reaction of acetaldehyde with excess formaldehyde, upon heating with conc. NaOH solution, gives P and Q. Compound P does not give Tollens' test, whereas Q on acidification gives positive Tollens' test. Treatment of P with excess cyclohexanone in the presence of catalytic amount of p-toluenesulfonic acid (PTSA) gives product R.\nSum of the number of methylene groups (-CH$_2$-) and oxygen atoms in R is ______.",
 sol=r"Three aldol additions of HCHO at the $\alpha$-carbon of CH$_3$CHO give (HOCH$_2$)$_3$C–CHO; crossed Cannizzaro with HCHO then gives P = pentaerythritol C(CH$_2$OH)$_4$ and Q = HCOONa (formic acid gives Tollens' test).\nWith excess cyclohexanone/PTSA, each pair of CH$_2$OH groups forms a cyclic ketal: R is the dispiro bis-ketal C(CH$_2$O)$_4$(C$_6$H$_{10}$)$_2$.\nCH$_2$ groups: 4 (core) + 2 × 5 (each cyclohexane ring minus its ketal carbon) = 14. O atoms: 4. Sum = 18.",
 con=r"Tollens' aldol + crossed Cannizzaro → pentaerythritol; diol + ketone/H⁺ → ketal.")
add(n=11, s="chemistry", ch="Coordination Compounds", type="num", a=1,
 q=r"Among V(CO)$_6$, Cr(CO)$_5$, Cu(CO)$_3$, Mn(CO)$_5$, Fe(CO)$_5$, [Co(CO)$_3$]$^{3-}$, [Cr(CO)$_4$]$^{4-}$, and Ir(CO)$_3$, the total number of species isoelectronic with Ni(CO)$_4$ is ______.\n[Given, atomic number: V = 23, Cr = 24, Mn = 25, Fe = 26, Co = 27, Ni = 28, Cu = 29, Ir = 77]",
 sol=r"Count total electrons (CO has 14). Ni(CO)$_4$: $28+56=84$.\nV(CO)$_6$ 107, Cr(CO)$_5$ 94, Cu(CO)$_3$ 71, Mn(CO)$_5$ 95, Fe(CO)$_5$ 96, [Co(CO)$_3$]$^{3-}$ $27+42+3=72$, [Cr(CO)$_4$]$^{4-}$ $24+56+4=84$, Ir(CO)$_3$ 119.\nOnly [Cr(CO)$_4$]$^{4-}$ matches: answer 1.",
 con=r"Isoelectronic = same total number of electrons (add charge for anions).")
add(n=12, s="chemistry", ch="Biomolecules", type="num", a=909,
 q=r"In the following reaction sequence, the major product P is formed. $$\text{H–C}\equiv\text{C–(CH}_2)_{15}\text{–CO}_2\text{Et}\ \xrightarrow{\text{(i) Hg}^{2+},\ \text{H}_3\text{O}^+;\ \text{(ii) Zn-Hg/HCl};\ \text{(iii) H}_3\text{O}^+,\ \Delta}\ \text{P}$$ Glycerol reacts completely with excess P in the presence of an acid catalyst to form Q. Reaction of Q with excess NaOH followed by the treatment with CaCl$_2$ yields Ca-soap R, quantitatively. Starting with one mole of Q, the amount of R produced in gram is ______.\n[Given, atomic weight: H = 1, C = 12, N = 14, O = 16, Na = 23, Cl = 35, Ca = 40]",
 sol=r"(i) Hydration of the terminal alkyne (Markovnikov) gives a methyl ketone: CH$_3$CO(CH$_2$)$_{15}$CO$_2$Et. (ii) Clemmensen reduces C=O to CH$_2$: CH$_3$(CH$_2$)$_{16}$CO$_2$Et. (iii) Ester hydrolysis: P = CH$_3$(CH$_2$)$_{16}$COOH, stearic acid (C$_{17}$H$_{35}$COOH).\nQ = glyceryl tristearate. Saponification gives 3 mol C$_{17}$H$_{35}$COO$^-$; with Ca$^{2+}$ this is $\frac32$ mol of R = (C$_{17}$H$_{35}$COO)$_2$Ca.\nM(C$_{17}$H$_{35}$COO) $=216+35+32=283$; M(R) $=2\times283+40=606$.\nMass $=1.5\times606=909$ g.",
 con=r"Alkyne → methyl ketone (Hg²⁺) → CH₂ (Clemmensen); fat + NaOH → soap; 2 RCOO⁻ per Ca²⁺.")
add(n=13, s="chemistry", ch="Coordination Compounds", type="num", a=1,
 q=r"Among the following complexes, the total number of diamagnetic species is ______.\n[Mn(NH$_3$)$_6$]$^{3+}$, [MnCl$_6$]$^{3-}$, [FeF$_6$]$^{3-}$, [CoF$_6$]$^{3-}$, [Fe(NH$_3$)$_6$]$^{3+}$, and [Co(en)$_3$]$^{3+}$\n[Given, atomic number: Mn = 25, Fe = 26, Co = 27; en = H$_2$NCH$_2$CH$_2$NH$_2$]",
 sol=r"Mn$^{3+}$ is $d^4$: unpaired electrons whatever the field (4 or 2). Fe$^{3+}$ is $d^5$: unpaired in any field (5 or 1). [CoF$_6$]$^{3-}$: $d^6$ with weak-field F$^-$, high spin, 4 unpaired.\n[Co(en)$_3$]$^{3+}$: $d^6$ with strong-field en, low spin $t_{2g}^6$: diamagnetic.\nAnswer: 1.",
 con=r"Only even dⁿ with all electrons paired (low-spin d⁶) can be diamagnetic among these.")
def mo2(*rows): return [", ".join(f"{k}-{v}" for k, v in zip("PQRS", r)) for r in rows]
add(n=14, s="chemistry", ch="Solutions & Electrochemistry", type="match", fig=FIG + "adv24p1_c14.webp",
 q=r"In a conductometric titration, small volume of titrant of higher concentration is added stepwise to a larger volume of titrate of much lower concentration, and the conductance is measured after each addition.\nThe limiting ionic conductivity ($\Lambda_0$) values (in mS m$^2$ mol$^{-1}$) for different ions in aqueous solutions are: Ag$^+$ 6.2, K$^+$ 7.4, Na$^+$ 5.0, H$^+$ 35.0, NO$_3^-$ 7.2, Cl$^-$ 7.6, SO$_4^{2-}$ 16.0, OH$^-$ 19.9, CH$_3$COO$^-$ 4.1.\nFor different combinations of titrates and titrants given in List-I, the graphs of 'conductance' versus 'volume of titrant' are given in List-II (graphs (1)–(5) in the figure). Match each entry in List-I with the appropriate entry in List-II and choose the correct option.",
 lists=dict(I=[r"Titrate: KCl; Titrant: AgNO$_3$", r"Titrate: AgNO$_3$; Titrant: KCl", r"Titrate: NaOH; Titrant: HCl", r"Titrate: NaOH; Titrant: CH$_3$COOH"],
            II=["Graph (1)", "Graph (2)", "Graph (3)", "Graph (4)", "Graph (5)"]),
 o=mo2((4,3,2,5),(2,4,3,1),(3,4,2,5),(4,3,2,1)), a=2,
 sol=r"Before the end point, one ion is replaced by another; after it, the titrant's ions simply add.\n(P) Cl$^-$ (7.6) is replaced by NO$_3^-$ (7.2): slight fall, then excess AgNO$_3$ raises it → (3)\n(Q) Ag$^+$ (6.2) is replaced by K$^+$ (7.4): slight rise, then excess KCl gives a steeper rise → (4)\n(R) OH$^-$ (19.9) is replaced by Cl$^-$ (7.6): sharp fall, then excess H$^+$ (35.0) gives a sharp rise → (2)\n(S) OH$^-$ is replaced by CH$_3$COO$^-$ (4.1): fall; excess acetic acid hardly ionises, so the curve stays flat → (5)\nAnswer (C).",
 con=r"Conductance change = (ion added − ion removed) mobilities; weak acids add almost no ions.")
add(n=15, s="chemistry", ch="p-Block Elements", type="match",
 q=r"Based on VSEPR model, match the xenon compounds given in List-I with the corresponding geometries and the number of lone pairs on xenon given in List-II and choose the correct option.",
 lists=dict(I=[r"XeF$_2$", r"XeF$_4$", r"XeO$_3$", r"XeO$_3$F$_2$"],
            II=["Trigonal bipyramidal and two lone pair of electrons", "Tetrahedral and one lone pair of electrons", "Octahedral and two lone pair of electrons", "Trigonal bipyramidal and no lone pair of electrons", "Trigonal bipyramidal and three lone pair of electrons"]),
 o=mo2((5,2,3,1),(5,3,2,4),(4,3,2,1),(4,2,5,3)), a=1,
 sol=r"Count electron domains on Xe (8 valence electrons; each double-bonded O uses 2).\n(P) XeF$_2$: 2 bonds + 3 lone pairs = 5 → trigonal bipyramidal, 3 lp → (5)\n(Q) XeF$_4$: 4 bonds + 2 lp = 6 → octahedral, 2 lp → (3)\n(R) XeO$_3$: 3 bonds + 1 lp = 4 → tetrahedral, 1 lp → (2)\n(S) XeO$_3$F$_2$: 5 bonds + 0 lp → trigonal bipyramidal, 0 lp → (4)\nAnswer (B).",
 con=r"Electron geometry follows the total of bond pairs + lone pairs on the central atom.")
add(n=16, s="chemistry", ch="Aldehydes, Ketones & Carboxylic Acids", type="match", fig=FIG + "adv24p1_c16.webp",
 q=r"List-I contains various reaction sequences and List-II contains the possible products. Match each entry in List-I with the appropriate entry in List-II and choose the correct option.\n(The reaction sequences (P)–(S) and the products (1)–(5) are shown in the figure.)",
 o=mo2((3,5,4,1),(3,2,4,1),(3,5,1,4),(5,2,4,1)), a=0,
 sol=r"(P) Ozonolysis of cyclohexene gives hexanedial; intramolecular aldol condensation gives cyclopent-1-ene-1-carbaldehyde. The CHO is protected as an acetal, hydroboration–oxidation puts OH on the ring carbon next to it (anti-Markovnikov), deprotection and NaBH$_4$ turn CHO into CH$_2$OH: 2-(hydroxymethyl)cyclopentanol → (3)\n(Q) 1-Methylcyclohexene gives 6-oxoheptanal; aldol ring closure gives 1-acetylcyclopentene. Same sequence (protect C=O, hydroboration, deprotect, NaBH$_4$): 2-(1-hydroxyethyl)cyclopentanol → (5)\n(R) Ketal protection, then oxymercuration–demercuration adds OH to the more substituted alkene carbon (the one with CH$_3$); deprotect and reduce: 1-methylcyclopentane-1,2-diol → (4)\n(S) Hydroboration–oxidation instead puts OH on the less substituted carbon: 2-methylcyclopentane-1,3-diol → (1)\nAnswer (A).",
 con=r"Protect the carbonyl before hydroboration/oxymercuration; Markovnikov (Hg) vs anti-Markovnikov (BH₃).")
add(n=17, s="chemistry", ch="Alcohols, Phenols & Ethers", type="match", fig=FIG + "adv24p1_c17.webp",
 q=r"List-I contains various reaction sequences and List-II contains different phenolic compounds. Match each entry in List-I with the appropriate entry in List-II and choose the correct option.\n(The reaction sequences (P)–(S) and the phenols (1)–(5) are shown in the figure.)",
 o=mo2((2,3,4,5),(2,3,5,1),(3,5,4,1),(3,2,5,4)), a=2,
 sol=r"(P) Fusion of benzenesulfonic acid with NaOH then acid gives phenol; conc. HNO$_3$ nitrates it fully: picric acid, 2,4,6-trinitrophenol → (3)\n(Q) Nitrobenzene → m-dinitrobenzene → m-phenylenediamine (Sn/HCl) → bis-diazonium salt → resorcinol (H$_2$O) → nitration at 2,4,6: 2,4,6-trinitroresorcinol → (5)\n(R) Resorcinol is sulfonated at 4 and 6 (blocking groups), nitrated at 2, then desulfonated (H$_3$O$^+$, $\Delta$): 2-nitroresorcinol → (4)\n(S) Toluene → benzoic acid → 3,5-dinitrobenzoic acid (hot mixed acid) → amide → Hofmann: 3,5-dinitroaniline → diazotise, hydrolyse: 3,5-dinitrophenol → (1)\nAnswer (C).",
 con=r"–SO₃H as a removable blocking group; Hofmann bromamide removes one carbon (CONH₂ → NH₂).")
