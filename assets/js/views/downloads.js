/* Downloads & methods */
(function () {
  'use strict';
  const { esc, fmt, icon } = App;
  const D = App.data, meta = D.W.metadata;
  const LABELS = {
    'genotype_phenotype_linked_isolates.csv': ['Linked AST values (genotype ↔ phenotype)', 'Every recorded AST result for exact-linked genomes, with the retrospective screen interpretation.'],
    'isolate_mapping.csv': ['Isolate identification crosswalk', 'One row per WGS record with link evidence, lab and genome calls and quality flags.'],
    'whonet_linkage_audit.csv': ['WHONET linkage audit', 'Every WHONET source row with its identifier linkage status.'],
    'lab_classification.csv': ['Resistance classification', 'Retrospective MDR/XDR screen by laboratory source and organism group.'],
    'lab_classification_by_link.csv': ['Classification by genome linkage', 'Exact WGS links vs laboratory records without an exact link.'],
    'lab_test_coverage.csv': ['Laboratory test coverage', 'Recorded observations per method and antimicrobial field.'],
    'lab_measurements.csv': ['Laboratory measurements', 'Distributions of recorded MIC and zone-diameter results.'],
    'organism_codes.csv': ['Organism vocabulary', 'WHONET codes, reported names and comparison ranks.'],
    'lab_breakpoint_rules.csv': ['Retrospective breakpoint rules', 'Organism- and method-specific CLSI M100-Ed36 cutoffs used by the screen.'],
    'lab_methods.md': ['Laboratory methods (Markdown)', 'Breakpoint edition, scope, denominators and caveats.'],
    'integrated_summary.csv': ['Integrated genome summary', 'Per-isolate QC, MLST, 12-database ABRicate counts and key gene lists.'],
    'taxonomy_typing_summary.csv': ['Taxonomy & typing summary', 'Consensus species, purity, 16S, rMLST, markers and validated MLST.'],
    'assembly_qc.tsv': ['Assembly QC', 'Length, contigs, N50 and GC per assembly.'],
    'mlst_results.tsv': ['MLST results', 'Raw mlst calls with allele profiles.'],
    'organism_specific_mlst.csv': ['Organism-specific MLST', 'Validated, multi-scheme and artifact-filtered MLST.'],
    'mlst_novel_alleles.fasta': ['Novel MLST alleles (FASTA)', 'Candidate new alleles for PubMLST submission.'],
    'rmlst_profiles.csv': ['rMLST profiles', 'Ribosomal MLST allele profiles and rST assignments.'],
    'marker_genes_matrix.csv': ['Marker gene matrix', '16S/23S/5S, rpo, sigma and housekeeping marker presence.'],
    '16s_rrna_hits.tsv': ['16S rRNA hits', 'Top 16S rRNA BLAST hits per assembly.'],
    'abricate_per_sample_counts.tsv': ['ABRicate per-sample counts', 'Hits and unique genes per sample for all 12 databases.'],
  };
  const groups = [
    ['Genotype ↔ phenotype', f => /^assets\/downloads\/[^/]+$/.test(f.path)],
    ['Isolate mapping & laboratory', f => f.path.includes('/mapping/')],
    ['Genome tables', f => /\/genomics\/[^/]+$/.test(f.path)],
    ['ABRicate gene × sample matrices (coverage)', f => f.path.includes('/genomics/abricate/')],
    ['Phylogeny & iTOL', f => f.path.includes('/itol/') && !f.path.includes('/annotations/')],
  ];
  const size = b => b > 1e6 ? fmt(b / 1e6, 1) + ' MB' : fmt(b / 1024, 1) + ' KB';
  const row = f => {
    const name = f.path.split('/').pop(), lab = LABELS[name];
    const ext = name.split('.').pop().toUpperCase();
    return `<div class="file-row"><span class="file-ico">${icon(ext === 'CSV' || ext === 'TSV' ? 'csv' : 'file')}</span><div><strong>${esc(lab ? lab[0] : name)}</strong><small>${lab ? esc(lab[1]) + ' · ' : ''}<span class="mono">${esc(f.path.replace('assets/downloads/', ''))}</span> · ${size(f.size)}</small></div><a class="btn btn-sm" href="${esc(f.path)}" download>${icon('downloads')}${esc(ext)}</a></div>`;
  };
  function files() {
    return `<div class="grid g2">${groups.map(([t, fn]) => { const fs = D.FILES.filter(fn); return fs.length ? App.card(t, `${fs.length} file${fs.length > 1 ? 's' : ''}`, fs.map(row).join('')) : ''; }).join('')}</div>
      ${App.note('All files are bundled with this dashboard and download from the local <code>assets/downloads</code> folder — no internet connection is needed. Large raw ABRicate outputs and the combined 37 MB table are not bundled; regenerate them from the project <code>OUTPUT</code> folder.')}`;
  }
  function methods() {
    return `<div class="grid g2">
      ${App.card('Genome analysis', '', `<div class="prose">
        <h3>Assembly & QC</h3><p>${meta.total_files} FASTA.GZ files; ${meta.valid_assemblies} valid assemblies (${meta.ok_assemblies} QC OK, ${meta.low_len_assemblies} below 100 kb), ${meta.empty_files} empty files excluded from screening.</p>
        <h3>Resistome & mobilome</h3><p>ABRicate v${esc(meta.abricate_version)} against 12 databases (NCBI AMRFinderPlus, CARD, ResFinder, ARG-ANNOT, MEGARes, PlasmidFinder, VFDB, Victors, E. coli VF, UPEC/ExPEC VF, EcoH, BacMet2). Thresholds ≥80% coverage and ≥80% nucleotide identity; BacMet2 by blastx (≥80% coverage, E ≤ 1e-20). Acquired carbapenemase, ESBL, 16S rMTase, mec, van and mcr flags use NCBI AMRFinderPlus gene names.</p>
        <h3>Typing</h3><p>mlst v${esc(meta.mlst_version)} (PubMLST schemes) with taxonomy-guided validation, dual-scheme typing for <i>E. coli</i> and <i>A. baumannii</i> and filtering of cross-genus artifacts; PubMLST rMLST (53 ribosomal loci) for species support and rSTs.</p>
        <h3>Taxonomy & purity</h3><p>Consensus species from rMLST and 16S rRNA; purity from rMLST multi-allelic loci, 16S diversity and rpoB copy number; within-cohort skani ANI against the best pure reference (95% species threshold).</p>
        <h3>Phylogeny</h3><p>Cohort trees: 24-marker core-protein supermatrix (IQ-TREE ML, UFBoot + SH-aLRT), rMLST 50-locus concatenation, 16S rRNA, and whole-genome Mash NJ; species-level core-SNP trees for <i>E. coli</i>, <i>Klebsiella</i>, <i>P. aeruginosa</i>, <i>A. baumannii</i> and <i>S. aureus</i>.</p></div>`)}
      ${App.card('Laboratory data & linkage', '', `<div class="prose">
        <h3>WHONET sources</h3><p>VITEK MIC (${fmt(D.M.totals.labByMethod.VITEK)} records) and disk diffusion (${fmt(D.M.totals.labByMethod.Disk)} records), read from the SQLite <code>Isolates</code> tables. Only the project key, organism code, an exact “MRSA” comment flag and antimicrobial result fields are used; personal and clinical fields are never read into this dashboard.</p>
        <h3>Identifier linkage</h3><p>GU project keys are normalised (case, separators, zero padding); the GU number and full suffix must agree and be unique on both sides. ${D.M.totals.links.exact} of ${D.M.totals.genomes} genome records have an exact link; candidates with a matching number but different suffix are flagged for review.</p>
        <h3>Identification comparison</h3><p>WHONET organism vs genome consensus at the shared rank. Comparable records require an exact link and a QC-OK, pure assembly; mixed and fragmentary assemblies are reported as qualified comparisons.</p>
        <h3>Resistance screen</h3><p>Retrospective, resistant-only screen with CLSI M100-Ed36 (2026) breakpoints applied to both sources, using the laboratory organism group. MDR is a lower bound (Magiorakos 2012); XDR is only screened numerically for <i>P. aeruginosa</i>; PDR is unassigned.</p>
        <h3>Genotype ↔ phenotype</h3><p>For exact-linked isolates, the category result (R / below R cutoff / indeterminate) is compared with presence of a marker gene: carbapenems ↔ acquired carbapenemase; extended-spectrum cephalosporins ↔ ESBL or carbapenemase; aminoglycosides ↔ 16S rMTase; methicillin ↔ mecA. Exploratory; gene presence only.</p>
        <p><a href="assets/downloads/mapping/lab_methods.md" target="_blank">Full laboratory methods</a></p></div>`)}
    </div>
    ${App.card('Heatmaps, mechanisms & antibiogram', '', `<div class="prose">
        <h3>Gene heatmaps</h3><p>Raw ABRicate hits (≥80% coverage and identity) per isolate and database; a gene's value is its best hit (identity, coverage) and its copy count. Rows follow the species core-SNP tree where one exists (tree pruned to the isolates shown), otherwise UPGMA clustering on Jaccard distance of gene presence; columns are grouped by gene class (NCBI/CARD/ResFinder class, replicon family or virulence category) or clustered the same way. Co-occurrence uses Jaccard similarity, raw counts or P(B | A). Replicon co-location lists NCBI AMR genes and PlasmidFinder replicons found on the same assembly contig; on a draft assembly this is supporting, not conclusive, evidence of plasmid carriage.</p>
        <h3>Mechanism classification</h3><p>Each exact-linked isolate is assigned a primary mechanism per drug class from NCBI AMRFinderPlus genes: carbapenemase family (NDM, OXA-48-like, OXA-23-like, KPC and combinations); for extended-spectrum cephalosporins carbapenemase &gt; CTX-M &gt; other class A ESBL &gt; acquired AmpC &gt; chromosomal class C; 16S rMTase / AAC(6')-Ib / other modifying enzymes for aminoglycosides; qnr / aac(6')-Ib-cr / efflux for quinolones; tet efflux / ribosomal protection for tetracyclines; mecA/mecC. Chromosomal class C is shown but not counted as explaining resistance, and chromosomal mutations were not screened. WHONET holds no ESBL confirmatory test, so cephalosporin resistance is the ESBL/AmpC phenotype proxy.</p>
        <h3>Antibiogram</h3><p>Aggregate counts of resistant / below-cutoff / indeterminate results per WHONET organism and antimicrobial (VITEK and disk records pooled), using the same CLSI M100-Ed36 resistant-only interpretation. Because patient fields are never read, there is no first-isolate-per-patient de-duplication, so this is a descriptive summary rather than a CLSI M39 cumulative antibiogram. Cells with &lt;30 results are italicised (the M39 minimum).</p></div>`)}
    ${App.card('Refreshing this dashboard', '', `<div class="prose"><p>The <code>build/build_dashboard_v2.py</code> script in this package regenerates <code>assets/data</code>, <code>assets/img</code> and <code>assets/downloads</code> from the project folder (<code>OUTPUT</code>, <code>DASHBOARD/assets</code>, <code>Mapping</code>, <code>WHONET File</code>). Run <code>python3 build/build_dashboard_v2.py --project /path/to/project --out /path/to/dashboard_v2</code>, then reload <code>index.html</code>. The page shell, styles and scripts are unchanged by a rebuild.</p></div>`)}`;
  }
  App.view('downloads', {
    title: 'Downloads & methods', icon: 'downloads',
    desc: 'Every table behind this dashboard, plus the methods and caveats needed to interpret it.',
    tabs: { files: 'Data files', methods: 'Methods' },
    badge: () => D.FILES.length,
    render: tab => tab === 'methods' ? methods() : files(),
  });
})();
