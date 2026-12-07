# iTOL (Interactive Tree Of Life) Phylogenomic & Annotation Bundle

All trees use exact Sample IDs (`GU02KP` .. `GU907MRSA`) as leaf names so every annotation file in `annotations/` can be dragged directly onto **any** cohort tree at **https://itol.embl.de/**.

## 1. Cohort Trees (`trees/`)
- `tree_core24_markers_ml.nwk` — **Recommended Cohort Backbone**: Partitioned/ModelFinder ML tree (IQ-TREE 3, 1,000 UFBoot + SH-aLRT) from 24 universal single-copy markers (`rpoA/B/C/D`, `gyrA/B`, `fusA`, `tuf`, `dnaA/K`, `ftsZ`, `secY`, `atpA/D`, `rps/rpl` ribosomal proteins; 216 OK assemblies, multi-copy polymicrobial orthologs disambiguated).
- `tree_rmlst50_concat_ml.nwk` — 50-locus universal PubMLST rMLST ribosomal CDS ML tree (IQ-TREE 3, 1,000 UFBoot + SH-aLRT, 216 OK assemblies).
- `tree_16s_rrna_ml.nwk` — Canonical 16S rRNA ML tree (IQ-TREE 3, 1,000 UFBoot + SH-aLRT, 214 full/near-full 16S assemblies).
- `whole_genome_mash_nj.nwk` — Whole-genome Mash k-mer (`k=21, s=10000`) Neighbor-Joining tree covering all 218 valid assemblies (including plasmid/fragment `GU362AS` and `GU757PA`).

## 2. Cohort iTOL Annotations (`annotations/`)
1. `itol_00_labels.txt` — Informative tip labels (`Sample | Species (MLST ST / rST)`).
2. `itol_01_tree_colors_species.txt` — Clade range & tip label coloring by Consensus Species.
3. `itol_02_strip_species.txt` & `itol_03_strip_genus.txt` — Species & Genus colorstrips with legends.
4. `itol_04_strip_purity.txt` — Assembly Purity (`PURE`, `TRACE_MIXED`, `POLYMICROBIAL_MIXED`, `LOW_LENGTH_FRAGMENT`).
5. `itol_05_strip_concordance.txt` — Sample naming suffix vs sequenced taxon concordance (`ALIGNED` vs `DIVERGENT`).
6. `itol_06_strip_mlst_scheme.txt` & `itol_07_text_mlst_rst.txt` — Validated Primary MLST Scheme strip & inline ST / rST text track.
7. `itol_08_binary_markers.txt` — 28-gene marker panel (`16S/23S/5S`, `rpoA/B/C/Z`, Sigma factors, Core Housekeeping).
8. `itol_09a_heatmap_copy_numbers.txt` & `itol_09b_heatmap_completeness_ani.txt` — Multi-copy marker QC heatmap (`rpoB`/`rpoD`/`16S` copies) & typing completeness / `skani` ANI heatmap.
9. `itol_10a_bar_genome_mb.txt`, `itol_10b_bar_gc_pct.txt`, `itol_10c_bar_hk_pct.txt` — Quantitative bar tracks.
10. `itol_11_binary_amr_mobile.txt` — Carbapenemase+, ESBL+, 16S rMTase+, `mecA+`, `van+`, Plasmid+.
11. `itol_12_popup_info.txt` — Interactive HTML isolate popups in iTOL.

## 3. High-Resolution Intra-Species Core-Genome SNP ML Trees (`species_trees/`)
Built via `parsnp 1.5.6` + `snp-sites` + `IQ-TREE 3` (1,000 UFBoot + SH-aLRT) with species-specific ST/AMR/plasmid iTOL datasets and pre-packaged `.zip` bundles:
- `ecoli/` (*Escherichia coli*, 62 isolates)
- `klebsiella/` (*Klebsiella pneumoniae* + *K. quasipneumoniae* outgroup, 55 isolates)
- `paeruginosa/` (*Pseudomonas aeruginosa*, 28 OK isolates)
- `abaumannii/` (*Acinetobacter baumannii*, 16 isolates)
- `saureus/` (*Staphylococcus aureus*, 14 isolates)
