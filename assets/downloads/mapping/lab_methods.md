# WHONET laboratory evidence

## What the counts represent

These files summarize the two WHONET databases in `WHONET File`. Each row in the SQLite `Isolates` table is one laboratory record. Counting uses source rows across the entire lab collection. An individual can contribute multiple records. A laboratory record can exist without a sequenced genome.

| WHONET source | Records | Records with any AST result | Populated antimicrobial fields | Recorded results |
|---|---:|---:|---:|---:|
| VITEK MIC | 903 | 903 | 38 | 12,601 |
| Disk diffusion | 173 | 172 | 53 | 3,576 |

Coverage is the number of nonempty results for a WHONET antimicrobial field divided by all records in its source. Every field represents a method and, for a specified disk, a particular disk content. The two cefotaxime disk fields remain separate. Measurement-distribution percentages use the number of nonempty results in that field. Inequalities are retained exactly as recorded. All populated antibiotic fields carry numerical measurements or limits except one disk entry coded S. A missing result contributes only to the coverage denominator. Drug names follow the [WHONET antimicrobial code list](https://whonet.org/WebDocs/WHONET_Antimicrobial_Codes.pdf). Field codes and common disk contents can be checked against the [Indian NCDC WHONET guidance](https://ncdc.mohfw.gov.in/uploads/pdf/amr7.pdf).

## Retrospective classification

The classification summarizes records using the **WHONET organism at the time of testing**. The original laboratories' breakpoint edition, complete validated panels and clinical reporting decisions are unavailable. The retrospective screen uses a fixed edition, CLSI M100-Ed36 (2026), applied to both source files. Each retained cutoff in `lab_breakpoint_rules.csv` has a worksheet and row number in the March 2026 [CLSI Breakpoint Implementation Toolkit Part B](https://clsi.org/media/kpsdjssj/bit-part-b-31626-_clsi_vs_fda_breakpoints.xlsb). Criteria come from the CLSI column. Institutional QC and platform validation are required before using these results as laboratory-certified classifications.

MDR is a lower bound under the [Magiorakos et al. 2012 definitions](https://pubmed.ncbi.nlm.nih.gov/21793988/). The screen accepts one or more established resistant results in each of three distinct eligible categories. It counts each category only once and omits intermediate and susceptible-dose-dependent results. The published definition also includes intermediate results, so the lower-bound rule can miss additional qualifying records. A missing or inconclusive test leaves the record unresolved when the screen finds insufficient positive evidence.

For *S. aureus*, the paper also considers MRSA to be MDR. The screen accepts an unequivocally resistant oxacillin MIC, a resistant cefoxitin 30 µg disk result or an exact MRSA laboratory annotation. One disk record has that exact annotation. One nonstandard oxacillin limit of `>45` remains visible in the source-measurement distribution and is excluded from the MIC screen. Other eligible categories can still support an MDR finding for a record with an unusable surrogate. See the [CDC MRSA interpretation guidance](https://www.cdc.gov/mrsa/php/laboratories/).

| Source | MDR lower bound | Unresolved within screened groups | Outside screened groups | Total records |
|---|---:|---:|---:|---:|
| VITEK MIC | 453 | 289 | 161 | 903 |
| Disk diffusion | 128 | 22 | 23 | 173 |
| Both sources | **581** | **311** | **184** | **1,076** |

Under the eight-category definition for *P. aeruginosa*, resistance in six categories reaches the numerical XDR threshold. Two of 17 disk records and none of 97 VITEK records meet this positive-evidence screen. Both are already included in the MDR lower bound. Partial panels and unverified historical testing preclude a complete XDR prevalence estimate. The numerical XDR screen applies only to *P. aeruginosa*. The other supported groups have fewer categories screened than needed for their XDR thresholds. PDR requires evidence of non-susceptibility for every applicable agent in all categories. The available panels do not establish PDR. Unassigned classifications are missing evidence, not zero prevalence.

### Genome linkage cohorts

Genome linkage uses the pair of WHONET source and `ROW_IDX` to join the linkage audit in `whonet_linkage_audit.csv`. A row belongs to the exact-link cohort when its audit status is `Exact identifier`. Each other row contributes to the second cohort, including candidates, missing keys and records without a linked genome. These disjoint subsets add to the full WHONET cohort. Linkage counts refer to a match to a WGS project record, including empty assemblies. Isolate selection for sequencing can affect differences between the groups.

| Cohort | Source records | MDR lower bound | MDR unresolved | Outside screen |
|---|---:|---:|---:|---:|
| Exact WGS links | 224 | 165 | 38 | 21 |
| No exact WGS link | 852 | 416 | 273 | 163 |
| All lab records | 1,076 | 581 | 311 | 184 |

`lab_classification_by_link.csv` divides each linkage cohort by VITEK MIC and disk diffusion. It contains only group totals. The `mrsa_exception_included` column in the full classification CSV counts every record meeting the MRSA criterion. Some of these records independently qualify under the three-category criterion.

### Scope and evidence rules

- Selected Enterobacterales include WHONET codes `eco`, `kl-`, `kpn`, `ecl`, `eae`, `pmi` and `pvu`. The screen uses selected aminoglycosides, carbapenems, extended-spectrum cephalosporins, ciprofloxacin, aztreonam and piperacillin/tazobactam. Ampicillin and early-generation cephalosporins are excluded for this group to avoid intrinsic resistance. The rule set excludes Salmonella and Shigella.
- *Acinetobacter* includes `aba`, `ac-`, `alw` and `aju`. The *P. aeruginosa* rule applies only to `pae`. The *S. aureus* rule applies only to `sau`. Generic Pseudomonas labels and coagulase-negative staphylococci have no rules here.
- *Enterococcus* includes `efa`, `efm`, `ent` and `ega`. Vancomycin contributes only when the lab identifies *E. faecalis* or *E. faecium*. Organisms identified only to the genus can have intrinsic glycopeptide resistance.
- Disk rules require the matching WHONET field and disk potency. Numerical zone diameters in mm must be whole numbers at least 6. MIC values in µg/mL must have a conventional twofold endpoint, including common rounded fractions. A censored result contributes positive evidence only when the entire numerical interval satisfies the resistance cutoff. For example, a reported `>4` meets a cutoff of ≥4 and is indeterminate at a cutoff of ≥8. For piperacillin/tazobactam MIC, the numeric field expresses the piperacillin component with fixed tazobactam. Source field names and the VITEK and disk filenames supply method information.
- A non-resistant result in one selected category does not establish overall susceptibility. The source exports and the downloadable class summaries contain aggregate counts only.

## Files and reconstruction

Run the mapping builder first to refresh the linkage audit, then run `python3 Mapping/lab_build.py` from the project root. It opens both SQLite databases read-only, reads the rules in this directory and regenerates the following files.

| File | Contents |
|---|---|
| `lab_test_coverage.csv` | One row per populated antimicrobial field and source, with denominator and percentage |
| `lab_measurements.csv` | Count and denominator for every observed result token, grouped by source and field |
| `lab_classification.csv` | MDR, unresolved, out-of-scope and XDR-screen counts by laboratory organism group and source |
| `lab_classification_by_link.csv` | MDR, unresolved and out-of-scope counts for the exact-link and no-exact-link cohorts, by testing method |
| `../DASHBOARD/assets/lab-data.js` | The same aggregate data used by the offline dashboard |

`lab_classify.py` implements the classification calculation. `lab_breakpoint_rules.csv` records the selected cutoffs, measurement method, field, antimicrobial category and exact source row. The `CLSI_BIT_row` value is the one-based Excel row number, including the header.
