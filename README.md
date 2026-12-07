# AMR Genomics Atlas · Dashboard v2

Gujarat University · Department of Microbiology & Biotechnology · Human Health Care Node · AMR Phase 1

An offline, single-page dashboard that merges the whole-genome dashboard (`OUTPUT/dashboard.html`) with the
phenotype–genotype mapping dashboard (`DASHBOARD/`) and adds an isolate-level genotype ↔ phenotype view.

## Open it

Unzip the folder and double-click **`index.html`** (Chrome, Edge, Firefox or Safari). No internet connection or
local server is needed. Keep `index.html` and the `assets/` folder together.

Tips: press **⌘K / Ctrl+K** (or `/`) to find any isolate, gene, ST or replicon; click any isolate ID or table row
to open its integrated profile; use the moon/sun button for dark mode; collapse the sidebar from its footer.

## Navigation

Primary sections are in the vertical sidebar; each section's views are horizontal tabs.

| Group | Section | Views |
|---|---|---|
| Overview | Cohort overview | Summary · Organisms · Watchlist |
| | Organism profiles | One page per species: genotype vs phenotype, STs, genes, replicons, isolates |
| Phenotype ↔ genotype | Isolate mapping | Isolate register · Agreement matrix · Linkage audit |
| | Laboratory AST | MDR / XDR / PDR · Antibiogram · Test coverage · Measurements |
| | Genotype ↔ phenotype | Marker concordance · Mechanism flows (Sankey) · Mechanism heatmap · MIC / zone by genotype · Isolate matrix · Review list |
| Genomics | Assembly & QC | Assembly metrics · QC breakdown |
| | Taxonomy & purity | Species · Purity & mixtures · Marker genes · ANI validation |
| | Molecular typing | MLST & STs · High-risk clones · Clone → mechanism flows · rMLST · Dual schemes & artifacts · Label alignment |
| | Resistome & mobilome | Database screen · Top genes · Carbapenemases & classes · Plasmid co-carriage |
| | Gene heatmaps | Isolate × gene · Gene co-occurrence · Organism × gene · Replicon co-location |
| | Phylogeny | Tree viewer · Tree concordance & ANI · Trees & iTOL files |
| | Circular genome map | Genome map (7 MB data, loaded on first visit) |
| Data | Isolate explorer | All isolates (filters + CSV export) |
| | Downloads & methods | Data files · Methods |
| Project | Project & team | Team & institutions · Funding & credits |

Views can be bookmarked; filters can be passed in the address, e.g. `index.html#explorer/all?f=CARB&sch=klebsiella`.

## Gene heatmaps

Pick an organism (all isolates, a genus, or one species) and any of the 12 ABRicate databases (NCBI AMRFinderPlus,
CARD, ResFinder, ARG-ANNOT, MEGARes, PlasmidFinder, VFDB, Victors, E. coli VF, UPEC/ExPEC VF, EcOH, BacMet2). Every sequenced isolate of that organism
becomes a row and every gene a column. Cells can show presence, % identity, % coverage or copy number. Rows can be
ordered by the core-SNP tree (E. coli, Klebsiella, P. aeruginosa, A. baumannii, S. aureus), by clustering
(UPGMA on Jaccard distance), by ST or by ID; columns by gene class, clustering or prevalence. Side strips mark purity,
carbapenemase, ESBL, lab MDR status and species. Click a row to open the isolate, or a column to list its carriers.
Export as PNG or CSV. The other tabs show gene–gene co-occurrence (Jaccard, counts or conditional probability),
organism × gene prevalence, and AMR genes found on the same contig as a plasmid replicon.

Gene tables for each database are loaded on demand from `assets/data/genes/<database>.js`.

## Phenotype → mechanism

*Genotype ↔ phenotype → Mechanism flows* is a Sankey diagram of organism group → lab result → primary genomic
mechanism for each drug class (carbapenems, extended-spectrum cephalosporins, aminoglycosides, fluoroquinolones,
tetracyclines, methicillin). It answers questions such as "of the isolates resistant to 3rd-generation
cephalosporins, how many carry an ESBL (CTX-M or other class A), an acquired AmpC or a carbapenemase, and how many
carry none?" Click a flow to list those isolates. *Mechanism heatmap* shows the same isolates with each drug result and
the mechanism genes they carry, and *MIC / zone by genotype* plots measured values per mechanism against the CLSI
breakpoint. Mechanisms are assigned from NCBI AMRFinderPlus gene names and products. Chromosomal class C enzymes
(e.g. E. coli ampC) are shown but do not count as an explanation; chromosomal point mutations (gyrA/parC, porins,
efflux) were not screened. WHONET has no ESBL confirmatory test field, so resistance to extended-spectrum
cephalosporins is used as the ESBL/AmpC phenotype.

## Antibiogram

*Laboratory AST → Antibiogram* is an organism × antimicrobial table (% resistant, or R/tested) for all WHONET records
or only the exact-linked genomes, with a minimum-tests filter. It is built from aggregate counts only. VITEK and disk
records are pooled and, because patient fields are never read, there is no first-isolate-per-patient
de-duplication, so treat it as a descriptive summary rather than a CLSI M39 cumulative antibiogram. Cells with fewer
than 30 results are shown in italics (the M39 minimum).

## Folder layout

```
index.html
assets/css/app.css            design system (light + dark)
assets/js/core.js             router, tables, tooltips, shared helpers
assets/js/charts.js           bars, segmented bars, histograms, scatter, Sankey
assets/js/analytics.js        clustering, Newick parsing, mechanism classification
assets/js/heatmap.js          canvas heatmap with dendrograms and annotation strips
assets/js/profile.js          isolate profile drawer
assets/js/main.js             navigation + global search
assets/js/views/*.js          one file per section
assets/data/*.js              data (generated); assets/data/genes/ per-database gene tables
assets/img/                   Gujarat University, GBRC and GSBTM logos
assets/downloads/             CSV/TSV tables, Newick trees, iTOL bundles (generated)
build/build_dashboard_v2.py   regenerates assets/data, assets/img, assets/downloads
```

## Refresh the data

After re-running the pipelines, from any folder:

```
python3 build/build_dashboard_v2.py --project /path/to/project --out /path/to/dashboard_v2
```

`/path/to/project` is the folder that contains `OUTPUT/`, `DASHBOARD/`, `Mapping/` and `WHONET File/`. The script only
rewrites `assets/data`, `assets/img` and `assets/downloads`.

## Genotype ↔ phenotype layer

For the 224 exact-linked genomes the build reads the WHONET SQLite `Isolates` tables **read-only**, taking only
`ROW_IDX`, the organism code, an exact “MRSA” comment flag and the populated antimicrobial result fields. Patient,
clinical and free-text fields are never read. Results are interpreted with the same retrospective CLSI M100-Ed36
resistant-only rules as `Mapping/lab_classify.py`, and compared with ABRicate/NCBI marker genes
(carbapenems ↔ acquired carbapenemase; extended-spectrum cephalosporins ↔ ESBL or carbapenemase;
aminoglycosides ↔ 16S rMTase; methicillin ↔ mecA). This comparison is exploratory and not laboratory-certified.
The per-isolate AST values are exported to `assets/downloads/genotype_phenotype_linked_isolates.csv`.
