<p align="center"><img src="docs/banner.webp" alt="Nelumbo, set over an illustration of lotus leaves and pink lotus flowers" width="100%"></p>

# Nelumbo

A soft, tactile design system for shadcn/ui (Tailwind v4). Neutral first: the
interface is black, white and true grays, with depth from a surface ladder,
two-layer shadows and spring motion. Color comes from an accent
palette (blue, cyan, green, amber, orange, red, pink, purple) used where it
means something: status, categories, charts and focus. One accent is the brand.

## Components

### Charts

Every chart from shadcn's gallery has a Material counterpart (area, bar, line, pie, radar, radial, scatter and tooltips), and the demos use lab data. One point is always in focus: a big readout follows it, a line and a ring mark it, and the arrow keys move it.

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/charts-dark.webp"><img src="docs/components/charts-light.webp" alt="Readout charts: samples against a plate a day, a qPCR control against its range" width="100%"></picture><br><sub>Readout charts: samples against a plate a day, a qPCR control against its range</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/charts-scatter-dark.webp"><img src="docs/components/charts-scatter-light.webp" alt="Scatter: volcano plot and enrichment bubbles" width="100%"></picture><br><sub>Scatter: volcano plot and enrichment bubbles</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/charts-line-dark.webp"><img src="docs/components/charts-line-light.webp" alt="Line: growth curves with custom and colored dots" width="100%"></picture><br><sub>Line: growth curves with custom and colored dots</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/charts-bar-dark.webp"><img src="docs/components/charts-bar-light.webp" alt="Bar: stacked libraries, fold changes up and down" width="100%"></picture><br><sub>Bar: stacked libraries, fold changes up and down</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/charts-pie-dark.webp"><img src="docs/components/charts-pie-light.webp" alt="Pie and radial: donut with text, stacked half ring" width="100%"></picture><br><sub>Pie and radial: donut with text, stacked half ring</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/charts-radar-dark.webp"><img src="docs/components/charts-radar-light.webp" alt="Radar grids and a CO2 gauge" width="100%"></picture><br><sub>Radar grids and a CO2 gauge</sub></td>
</tr>
</table>

### Biology

Components for sequences, maps and trees, built from the same tonal tiles, connected shapes and keyboard focus as the rest.

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/nucleotide-dark.webp"><img src="docs/components/nucleotide-light.webp" alt="Nucleotides: double strand" width="100%"></picture><br><sub>Nucleotides: double strand</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/amino-acid-dark.webp"><img src="docs/components/amino-acid-light.webp" alt="Amino acids: protein sequence with selection" width="100%"></picture><br><sub>Amino acids: protein sequence with selection</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/phylo-tree-dark.webp"><img src="docs/components/phylo-tree-light.webp" alt="Phylo Tree: a dated tree with clades" width="100%"></picture><br><sub>Phylo Tree: a dated tree with clades</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/plasmid-map-dark.webp"><img src="docs/components/plasmid-map-light.webp" alt="Plasmid Map" width="100%"></picture><br><sub>Plasmid Map</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/gene-model-dark.webp"><img src="docs/components/gene-model-light.webp" alt="Gene Model: variants, domains and isoforms" width="100%"></picture><br><sub>Gene Model: variants, domains and isoforms</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/sequence-alignment-dark.webp"><img src="docs/components/sequence-alignment-light.webp" alt="Sequence Alignment: overview, features and identity" width="100%"></picture><br><sub>Sequence Alignment: overview, features and identity</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/plate-map-dark.webp"><img src="docs/components/plate-map-light.webp" alt="Plate Map: a 96-well layout with its barcode" width="100%"></picture><br><sub>Plate Map: a 96-well layout with its barcode</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/gel-dark.webp"><img src="docs/components/gel-light.webp" alt="Gel: a restriction digest" width="100%"></picture><br><sub>Gel: a restriction digest</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/sanger-trace-dark.webp"><img src="docs/components/sanger-trace-light.webp" alt="Sanger Trace against a reference" width="100%"></picture><br><sub>Sanger Trace against a reference</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/sequence-logo-dark.webp"><img src="docs/components/sequence-logo-light.webp" alt="Sequence Logo" width="100%"></picture><br><sub>Sequence Logo</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/chromosome-ideogram-dark.webp"><img src="docs/components/chromosome-ideogram-light.webp" alt="Chromosome Ideogram and karyotype" width="100%"></picture><br><sub>Chromosome Ideogram and karyotype</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/construct-map-dark.webp"><img src="docs/components/construct-map-light.webp" alt="Construct Map" width="100%"></picture><br><sub>Construct Map</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/pcr-dark.webp"><img src="docs/components/pcr-light.webp" alt="PCR: a Q5 program, to read or edit in place" width="100%"></picture><br><sub>PCR: a Q5 program, to read or edit in place</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/chromatogram-dark.webp"><img src="docs/components/chromatogram-light.webp" alt="Chromatogram: an ÄKTA ion exchange run, opened from its file" width="100%"></picture><br><sub>Chromatogram: an ÄKTA ion exchange run, opened from its file</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/sashimi-plot-dark.webp"><img src="docs/components/sashimi-plot-light.webp" alt="Sashimi Plot: SMN2 exon 7 skipping across conditions" width="100%"></picture><br><sub>Sashimi Plot: SMN2 exon 7 skipping across conditions</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/heatmap-dark.webp"><img src="docs/components/heatmap-light.webp" alt="Heatmap: hypoxia, proliferation and sex-linked genes, clustered and split" width="100%"></picture><br><sub>Heatmap: hypoxia, proliferation and sex-linked genes, clustered and split</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/embedding-plot-dark.webp"><img src="docs/components/embedding-plot-light.webp" alt="Embedding Plot: a UMAP of blood cells by cell type" width="100%"></picture><br><sub>Embedding Plot: a UMAP of blood cells by cell type</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/violin-plot-dark.webp"><img src="docs/components/violin-plot-light.webp" alt="Violin Plot: NKG7 across blood cell types" width="100%"></picture><br><sub>Violin Plot: NKG7 across blood cell types</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/dot-plot-dark.webp"><img src="docs/components/dot-plot-light.webp" alt="Dot Plot: marker genes across blood cell types" width="100%"></picture><br><sub>Dot Plot: marker genes across blood cell types</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/ma-plot-dark.webp"><img src="docs/components/ma-plot-light.webp" alt="MA Plot: hypoxia against normoxia, 12,000 genes" width="100%"></picture><br><sub>MA Plot: hypoxia against normoxia, 12,000 genes</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/gsea-plot-dark.webp"><img src="docs/components/gsea-plot-light.webp" alt="GSEA Plot: the hypoxia hallmark along a ranked list" width="100%"></picture><br><sub>GSEA Plot: the hypoxia hallmark along a ranked list</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/upset-plot-dark.webp"><img src="docs/components/upset-plot-light.webp" alt="Upset Plot: the genes five methods call" width="100%"></picture><br><sub>Upset Plot: the genes five methods call</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/sample-qc-dark.webp"><img src="docs/components/sample-qc-light.webp" alt="Sample QC: twelve RNA-seq libraries against their thresholds" width="100%"></picture><br><sub>Sample QC: twelve RNA-seq libraries against their thresholds</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/manhattan-plot-dark.webp"><img src="docs/components/manhattan-plot-light.webp" alt="Manhattan Plot: a type 2 diabetes GWAS, loci named" width="100%"></picture><br><sub>Manhattan Plot: a type 2 diabetes GWAS, loci named</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/qq-plot-dark.webp"><img src="docs/components/qq-plot-light.webp" alt="QQ Plot: before and after correcting for ancestry" width="100%"></picture><br><sub>QQ Plot: before and after correcting for ancestry</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/regional-plot-dark.webp"><img src="docs/components/regional-plot-light.webp" alt="Regional Plot: the TCF7L2 locus" width="100%"></picture><br><sub>Regional Plot: the TCF7L2 locus</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/ld-heatmap-dark.webp"><img src="docs/components/ld-heatmap-light.webp" alt="LD Heatmap: three haplotype blocks" width="100%"></picture><br><sub>LD Heatmap: three haplotype blocks</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/pedigree-dark.webp"><img src="docs/components/pedigree-light.webp" alt="Pedigree: two traits over three generations" width="100%"></picture><br><sub>Pedigree: two traits over three generations</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/haplotype-grid-dark.webp"><img src="docs/components/haplotype-grid-light.webp" alt="Haplotype Grid: distinct haplotypes of a block" width="100%"></picture><br><sub>Haplotype Grid: distinct haplotypes of a block</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/frequency-spectrum-dark.webp"><img src="docs/components/frequency-spectrum-light.webp" alt="Frequency Spectrum: rare variants by kind" width="100%"></picture><br><sub>Frequency Spectrum: rare variants by kind</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/copy-number-plot-dark.webp"><img src="docs/components/copy-number-plot-light.webp" alt="Copy Number Plot: a tumour genome" width="100%"></picture><br><sub>Copy Number Plot: a tumour genome</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/circos-plot-dark.webp"><img src="docs/components/circos-plot-light.webp" alt="Circos Plot: copy number, mutations and structural variants" width="100%"></picture><br><sub>Circos Plot: copy number, mutations and structural variants</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/read-pileup-dark.webp"><img src="docs/components/read-pileup-light.webp" alt="Read Pileup: BRAF V600E" width="100%"></picture><br><sub>Read Pileup: BRAF V600E</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/survival-plot-dark.webp"><img src="docs/components/survival-plot-light.webp" alt="Survival Plot: a randomised trial" width="100%"></picture><br><sub>Survival Plot: a randomised trial</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/forest-plot-dark.webp"><img src="docs/components/forest-plot-light.webp" alt="Forest Plot: a meta-analysis" width="100%"></picture><br><sub>Forest Plot: a meta-analysis</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/genome-tracks-dark.webp"><img src="docs/components/genome-tracks-light.webp" alt="Genome Tracks: signal, peaks and methylation at MYC" width="100%"></picture><br><sub>Genome Tracks: signal, peaks and methylation at MYC</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/contact-map-dark.webp"><img src="docs/components/contact-map-light.webp" alt="Contact Map: Hi-C with domains and loops" width="100%"></picture><br><sub>Contact Map: Hi-C with domains and loops</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/mass-spectrum-dark.webp"><img src="docs/components/mass-spectrum-light.webp" alt="Mass Spectrum: an annotated MS/MS spectrum" width="100%"></picture><br><sub>Mass Spectrum: an annotated MS/MS spectrum</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/peptide-coverage-dark.webp"><img src="docs/components/peptide-coverage-light.webp" alt="Peptide Coverage: GFP after trypsin" width="100%"></picture><br><sub>Peptide Coverage: GFP after trypsin</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/flow-plot-dark.webp"><img src="docs/components/flow-plot-light.webp" alt="Flow Plot: scatter gates on white blood cells" width="100%"></picture><br><sub>Flow Plot: scatter gates on white blood cells</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/spatial-plot-dark.webp"><img src="docs/components/spatial-plot-light.webp" alt="Spatial Plot: cortical layers on a spot array" width="100%"></picture><br><sub>Spatial Plot: cortical layers on a spot array</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/volcano-plot-dark.webp"><img src="docs/components/volcano-plot-light.webp" alt="Volcano Plot: hypoxia against normoxia" width="100%"></picture><br><sub>Volcano Plot: hypoxia against normoxia</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/oncoprint-dark.webp"><img src="docs/components/oncoprint-light.webp" alt="Oncoprint: a colorectal cohort" width="100%"></picture><br><sub>Oncoprint: a colorectal cohort</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/lollipop-plot-dark.webp"><img src="docs/components/lollipop-plot-light.webp" alt="Lollipop Plot: TP53 hotspots" width="100%"></picture><br><sub>Lollipop Plot: TP53 hotspots</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/signature-plot-dark.webp"><img src="docs/components/signature-plot-light.webp" alt="Signature Plot: a tobacco-like spectrum" width="100%"></picture><br><sub>Signature Plot: a tobacco-like spectrum</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/trajectory-plot-dark.webp"><img src="docs/components/trajectory-plot-light.webp" alt="Trajectory Plot: blood-cell lineages" width="100%"></picture><br><sub>Trajectory Plot: blood-cell lineages</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/composition-plot-dark.webp"><img src="docs/components/composition-plot-light.webp" alt="Composition Plot: immune cells by condition" width="100%"></picture><br><sub>Composition Plot: immune cells by condition</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/gene-body-coverage-dark.webp"><img src="docs/components/gene-body-coverage-light.webp" alt="Gene Body Coverage: intact and degraded RNA" width="100%"></picture><br><sub>Gene Body Coverage: intact and degraded RNA</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/fish-plot-dark.webp"><img src="docs/components/fish-plot-light.webp" alt="Fish Plot: leukaemia from diagnosis to relapse" width="100%"></picture><br><sub>Fish Plot: leukaemia from diagnosis to relapse</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/synteny-plot-dark.webp"><img src="docs/components/synteny-plot-light.webp" alt="Synteny Plot: two genomes' shared blocks" width="100%"></picture><br><sub>Synteny Plot: two genomes' shared blocks</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/pae-plot-dark.webp"><img src="docs/components/pae-plot-light.webp" alt="PAE Plot: calmodulin's two lobes" width="100%"></picture><br><sub>PAE Plot: calmodulin's two lobes</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/plddt-plot-dark.webp"><img src="docs/components/plddt-plot-light.webp" alt="pLDDT Plot: calmodulin along its chain" width="100%"></picture><br><sub>pLDDT Plot: calmodulin along its chain</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/ramachandran-plot-dark.webp"><img src="docs/components/ramachandran-plot-light.webp" alt="Ramachandran Plot: p53's core domain" width="100%"></picture><br><sub>Ramachandran Plot: p53's core domain</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/design-plot-dark.webp"><img src="docs/components/design-plot-light.webp" alt="Design Plot: two checks of 40 designs" width="100%"></picture><br><sub>Design Plot: two checks of 40 designs</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/distance-map-dark.webp"><img src="docs/components/distance-map-light.webp" alt="Distance Map: two copies of p53's core domain" width="100%"></picture><br><sub>Distance Map: two copies of p53's core domain</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/design-profile-dark.webp"><img src="docs/components/design-profile-light.webp" alt="Design Profile: ProteinMPNN on p53" width="100%"></picture><br><sub>Design Profile: ProteinMPNN on p53</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/recovery-plot-dark.webp"><img src="docs/components/recovery-plot-light.webp" alt="Recovery Plot: 40 designs of p53" width="100%"></picture><br><sub>Recovery Plot: 40 designs of p53</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/antibody-map-dark.webp"><img src="docs/components/antibody-map-light.webp" alt="Antibody Map: trastuzumab's CDRs" width="100%"></picture><br><sub>Antibody Map: trastuzumab's CDRs</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/interface-map-dark.webp"><img src="docs/components/interface-map-light.webp" alt="Interface Map: trastuzumab on HER2" width="100%"></picture><br><sub>Interface Map: trastuzumab on HER2</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/surface-track-dark.webp"><img src="docs/components/surface-track-light.webp" alt="Surface Track: area buried by HER2" width="100%"></picture><br><sub>Surface Track: area buried by HER2</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/rarefaction-plot-dark.webp"><img src="docs/components/rarefaction-plot-light.webp" alt="Rarefaction Plot: Global Patterns" width="100%"></picture><br><sub>Rarefaction Plot: Global Patterns</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/diversity-plot-dark.webp"><img src="docs/components/diversity-plot-light.webp" alt="Diversity Plot: Shannon index" width="100%"></picture><br><sub>Diversity Plot: Shannon index</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/pcoa-plot-dark.webp"><img src="docs/components/pcoa-plot-light.webp" alt="PCoA Plot: Bray–Curtis" width="100%"></picture><br><sub>PCoA Plot: Bray–Curtis</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/lineage-sunburst-dark.webp"><img src="docs/components/lineage-sunburst-light.webp" alt="Lineage Sunburst: Global Patterns" width="100%"></picture><br><sub>Lineage Sunburst: Global Patterns</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/screen-rank-plot-dark.webp"><img src="docs/components/screen-rank-plot-light.webp" alt="Screen Rank Plot: T cell killing screen" width="100%"></picture><br><sub>Screen Rank Plot: T cell killing screen</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/screen-scatter-dark.webp"><img src="docs/components/screen-scatter-light.webp" alt="Screen Scatter: control and T cells" width="100%"></picture><br><sub>Screen Scatter: control and T cells</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/guide-plot-dark.webp"><img src="docs/components/guide-plot-light.webp" alt="Guide Plot: four guides a gene" width="100%"></picture><br><sub>Guide Plot: four guides a gene</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/structure-strip-dark.webp"><img src="docs/components/structure-strip-light.webp" alt="Structure Strip: adenylate kinase" width="100%"></picture><br><sub>Structure Strip: adenylate kinase</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/motion-plot-dark.webp"><img src="docs/components/motion-plot-light.webp" alt="Motion Plot: adenylate kinase open and closed" width="100%"></picture><br><sub>Motion Plot: adenylate kinase open and closed</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/contact-order-plot-dark.webp"><img src="docs/components/contact-order-plot-light.webp" alt="Contact Order Plot: six small proteins" width="100%"></picture><br><sub>Contact Order Plot: six small proteins</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/dose-response-plot-dark.webp"><img src="docs/components/dose-response-plot-light.webp" alt="Dose-Response Plot: two herbicides" width="100%"></picture><br><sub>Dose-Response Plot: two herbicides</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/standard-curve-dark.webp"><img src="docs/components/standard-curve-light.webp" alt="Standard Curve: DNase ELISA" width="100%"></picture><br><sub>Standard Curve: DNase ELISA</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/plate-heatmap-dark.webp"><img src="docs/components/plate-heatmap-light.webp" alt="Plate Heatmap: killing assay" width="100%"></picture><br><sub>Plate Heatmap: killing assay</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/growth-curves-dark.webp"><img src="docs/components/growth-curves-light.webp" alt="Growth Curves: a growthcurver plate" width="100%"></picture><br><sub>Growth Curves: a growthcurver plate</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/amplification-plot-dark.webp"><img src="docs/components/amplification-plot-light.webp" alt="Amplification Plot: a qPCR dilution series" width="100%"></picture><br><sub>Amplification Plot: a qPCR dilution series</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/melt-curve-dark.webp"><img src="docs/components/melt-curve-light.webp" alt="Melt Curve: one product, three dyes" width="100%"></picture><br><sub>Melt Curve: one product, three dyes</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/pathway-plot-dark.webp"><img src="docs/components/pathway-plot-light.webp" alt="Pathway Plot: diabetes in urine" width="100%"></picture><br><sub>Pathway Plot: diabetes in urine</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/metabolite-strip-dark.webp"><img src="docs/components/metabolite-strip-light.webp" alt="Metabolite Strip: diabetes in urine" width="100%"></picture><br><sub>Metabolite Strip: diabetes in urine</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/feature-map-dark.webp"><img src="docs/components/feature-map-light.webp" alt="Feature Map: an Arabidopsis mutant" width="100%"></picture><br><sub>Feature Map: an Arabidopsis mutant</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/sensorgram-dark.webp"><img src="docs/components/sensorgram-light.webp" alt="Sensorgram: a designed antibody by SPR" width="100%"></picture><br><sub>Sensorgram: a designed antibody by SPR</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/enzyme-kinetics-dark.webp"><img src="docs/components/enzyme-kinetics-light.webp" alt="Enzyme Kinetics: puromycin" width="100%"></picture><br><sub>Enzyme Kinetics: puromycin</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/itc-plot-dark.webp"><img src="docs/components/itc-plot-light.webp" alt="ITC Plot: a repressor on its operator" width="100%"></picture><br><sub>ITC Plot: a repressor on its operator</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/cd-spectrum-dark.webp"><img src="docs/components/cd-spectrum-light.webp" alt="CD Spectrum: helix, sheet and disorder" width="100%"></picture><br><sub>CD Spectrum: helix, sheet and disorder</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/thermal-shift-dark.webp"><img src="docs/components/thermal-shift-light.webp" alt="Thermal Shift: a ligand stabilising its target" width="100%"></picture><br><sub>Thermal Shift: a ligand stabilising its target</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/saxs-plot-dark.webp"><img src="docs/components/saxs-plot-light.webp" alt="SAXS Plot: folded and unfolded" width="100%"></picture><br><sub>SAXS Plot: folded and unfolded</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/admixture-plot-dark.webp"><img src="docs/components/admixture-plot-light.webp" alt="Admixture Plot: nine populations" width="100%"></picture><br><sub>Admixture Plot: nine populations</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/fst-scan-dark.webp"><img src="docs/components/fst-scan-light.webp" alt="Fst Scan: the lactase region" width="100%"></picture><br><sub>Fst Scan: the lactase region</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/kinship-matrix-dark.webp"><img src="docs/components/kinship-matrix-light.webp" alt="Kinship Matrix: six linked families" width="100%"></picture><br><sub>Kinship Matrix: six linked families</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/sweep-plot-dark.webp"><img src="docs/components/sweep-plot-light.webp" alt="Sweep Plot: a current-step family" width="100%"></picture><br><sub>Sweep Plot: a current-step family</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/iv-curve-dark.webp"><img src="docs/components/iv-curve-light.webp" alt="I–V Curve: one interneuron" width="100%"></picture><br><sub>I–V Curve: one interneuron</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/spike-raster-dark.webp"><img src="docs/components/spike-raster-light.webp" alt="Spike Raster: firing as the current grows" width="100%"></picture><br><sub>Spike Raster: firing as the current grows</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/line-profile-dark.webp"><img src="docs/components/line-profile-light.webp" alt="Line Profile: across three cells" width="100%"></picture><br><sub>Line Profile: across three cells</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/colocalization-plot-dark.webp"><img src="docs/components/colocalization-plot-light.webp" alt="Colocalization Plot: two channels of kidney tissue" width="100%"></picture><br><sub>Colocalization Plot: two channels of kidney tissue</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/frap-recovery-dark.webp"><img src="docs/components/frap-recovery-light.webp" alt="FRAP Recovery: a pioneer factor held on chromatin" width="100%"></picture><br><sub>FRAP Recovery: a pioneer factor held on chromatin</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/image-viewer-dark.webp"><img src="docs/components/image-viewer-light.webp" alt="Image Viewer: nuclei and membranes" width="100%"></picture><br><sub>Image Viewer: nuclei and membranes</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/intensity-histogram-dark.webp"><img src="docs/components/intensity-histogram-light.webp" alt="Intensity Histogram: driving the viewer's contrast" width="100%"></picture><br><sub>Intensity Histogram: driving the viewer's contrast</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/segmentation-overlay-dark.webp"><img src="docs/components/segmentation-overlay-light.webp" alt="Segmentation Overlay: nuclei in one plane" width="100%"></picture><br><sub>Segmentation Overlay: nuclei in one plane</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/kymograph-dark.webp"><img src="docs/components/kymograph-light.webp" alt="Kymograph: spheres diffusing along a line" width="100%"></picture><br><sub>Kymograph: spheres diffusing along a line</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/track-plot-dark.webp"><img src="docs/components/track-plot-light.webp" alt="Track Plot: 114 spheres followed in water" width="100%"></picture><br><sub>Track Plot: 114 spheres followed in water</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/msd-plot-dark.webp"><img src="docs/components/msd-plot-light.webp" alt="MSD Plot: free diffusion, D 0.40 µm²/s" width="100%"></picture><br><sub>MSD Plot: free diffusion, D 0.40 µm²/s</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/orthogonal-views-dark.webp"><img src="docs/components/orthogonal-views-light.webp" alt="Orthogonal Views: through a layer of cells" width="100%"></picture><br><sub>Orthogonal Views: through a layer of cells</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/psf-plot-dark.webp"><img src="docs/components/psf-plot-light.webp" alt="PSF Plot: a widefield bead at NA 1.3" width="100%"></picture><br><sub>PSF Plot: a widefield bead at NA 1.3</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/waterfall-plot-dark.webp"><img src="docs/components/waterfall-plot-light.webp" alt="Waterfall Plot: IMvigor210, best change per patient" width="100%"></picture><br><sub>Waterfall Plot: IMvigor210, best change per patient</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/spider-plot-dark.webp"><img src="docs/components/spider-plot-light.webp" alt="Spider Plot: IMvigor210 over time" width="100%"></picture><br><sub>Spider Plot: IMvigor210 over time</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/swimmer-plot-dark.webp"><img src="docs/components/swimmer-plot-light.webp" alt="Swimmer Plot: the 30 followed longest" width="100%"></picture><br><sub>Swimmer Plot: the 30 followed longest</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/base-quality-plot-dark.webp"><img src="docs/components/base-quality-plot-light.webp" alt="Base Quality Plot: a 2 × 301 bp MiSeq run" width="100%"></picture><br><sub>Base Quality Plot: a 2 × 301 bp MiSeq run</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/gc-content-plot-dark.webp"><img src="docs/components/gc-content-plot-light.webp" alt="GC Content Plot: against the fitted curve" width="100%"></picture><br><sub>GC Content Plot: against the fitted curve</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/duplication-plot-dark.webp"><img src="docs/components/duplication-plot-light.webp" alt="Duplication Plot: one adapter jackpot" width="100%"></picture><br><sub>Duplication Plot: one adapter jackpot</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/coverage-plot-dark.webp"><img src="docs/components/coverage-plot-light.webp" alt="Coverage Plot: a K-12 strain on MG1655" width="100%"></picture><br><sub>Coverage Plot: a K-12 strain on MG1655</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/variant-spectrum-plot-dark.webp"><img src="docs/components/variant-spectrum-plot-light.webp" alt="Variant Spectrum Plot: 1000 Genomes chr21" width="100%"></picture><br><sub>Variant Spectrum Plot: 1000 Genomes chr21</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/titv-plot-dark.webp"><img src="docs/components/titv-plot-light.webp" alt="Ti/Tv Plot: by allele frequency" width="100%"></picture><br><sub>Ti/Tv Plot: by allele frequency</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/allele-balance-plot-dark.webp"><img src="docs/components/allele-balance-plot-light.webp" alt="Allele Balance Plot: NA12878 against GIAB" width="100%"></picture><br><sub>Allele Balance Plot: NA12878 against GIAB</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/genotype-summary-plot-dark.webp"><img src="docs/components/genotype-summary-plot-light.webp" alt="Genotype Summary Plot: 3,202 samples" width="100%"></picture><br><sub>Genotype Summary Plot: 3,202 samples</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/pk-plot-dark.webp"><img src="docs/components/pk-plot-light.webp" alt="PK Plot: oral theophylline, 12 subjects" width="100%"></picture><br><sub>PK Plot: oral theophylline, 12 subjects</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/synergy-plot-dark.webp"><img src="docs/components/synergy-plot-light.webp" alt="Synergy Plot: ispinesib with ibrutinib" width="100%"></picture><br><sub>Synergy Plot: ispinesib with ibrutinib</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/isobologram-dark.webp"><img src="docs/components/isobologram-light.webp" alt="Isobologram: acifluorfen with diquat" width="100%"></picture><br><sub>Isobologram: acifluorfen with diquat</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/questions-dark.webp"><img src="docs/components/questions-light.webp" alt="Questions: an agent asks, the person chooses" width="100%"></picture><br><sub>Questions: an agent asks, the person chooses</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/thinking-trace-dark.webp"><img src="docs/components/thinking-trace-light.webp" alt="Thinking Trace: what an agent did before it answered" width="100%"></picture><br><sub>Thinking Trace: what an agent did before it answered</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/tool-approval-dark.webp"><img src="docs/components/tool-approval-light.webp" alt="Tool Approval: what an agent wants to run, and for how long" width="100%"></picture><br><sub>Tool Approval: what an agent wants to run, and for how long</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/plan-view-dark.webp"><img src="docs/components/plan-view-light.webp" alt="Plan View: the steps an agent proposes, before it starts" width="100%"></picture><br><sub>Plan View: the steps an agent proposes, before it starts</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/prompt-box-dark.webp"><img src="docs/components/prompt-box-light.webp" alt="Prompt Box: where the person writes to an agent" width="100%"></picture><br><sub>Prompt Box: where the person writes to an agent</sub></td>
</tr>
</table>

### Interface

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/buttons-dark.webp"><img src="docs/components/buttons-light.webp" alt="Buttons, split buttons, segmented buttons, FABs" width="100%"></picture><br><sub>Buttons, split buttons, segmented buttons, FABs</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/alerts-dark.webp"><img src="docs/components/alerts-light.webp" alt="Alerts" width="100%"></picture><br><sub>Alerts</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/command-dark.webp"><img src="docs/components/command-light.webp" alt="Command palette" width="100%"></picture><br><sub>Command palette</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/date-picker-dark.webp"><img src="docs/components/date-picker-light.webp" alt="Date picker" width="100%"></picture><br><sub>Date picker</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/data-table-dark.webp"><img src="docs/components/data-table-light.webp" alt="Data table" width="100%"></picture><br><sub>Data table</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/fields-dark.webp"><img src="docs/components/fields-light.webp" alt="Inputs, selects, time fields" width="100%"></picture><br><sub>Inputs, selects, time fields</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/list-dark.webp"><img src="docs/components/list-light.webp" alt="List" width="100%"></picture><br><sub>List</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/phones-dark.webp"><img src="docs/components/phones-light.webp" alt="Navigation bar, FAB menu" width="100%"></picture><br><sub>Navigation bar, FAB menu</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/navigation-rail-dark.webp"><img src="docs/components/navigation-rail-light.webp" alt="Navigation rail" width="100%"></picture><br><sub>Navigation rail</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/selection-dark.webp"><img src="docs/components/selection-light.webp" alt="Switches, checkboxes, chips, sliders" width="100%"></picture><br><sub>Switches, checkboxes, chips, sliders</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/progress-dark.webp"><img src="docs/components/progress-light.webp" alt="Progress, loading indicators, spinners" width="100%"></picture><br><sub>Progress, loading indicators, spinners</sub></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/cards-dark.webp"><img src="docs/components/cards-light.webp" alt="Cards, avatars, badges" width="100%"></picture><br><sub>Cards, avatars, badges</sub></td>
</tr>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/components/carousel-dark.webp"><img src="docs/components/carousel-light.webp" alt="Carousel" width="100%"></picture><br><sub>Carousel</sub></td>
</tr>
</table>

## Commands

```bash
npm run dev                                         # docs site with live brand, neutral and icon controls
npm run theme -- --brand green --neutral warm       # brand accent (palette name or hex), gray temperature
npm run registry:build                              # theme + public/r/*.json
npm run contrast                                    # WCAG AA audit: 130 pairs x 153 brand/neutral/vibrance combos x 2 themes
node scripts/a11y.cjs                               # axe contrast + missing-icon scan of the running docs (needs :3000)
```

## Install into a project

Add the registry to the project's `components.json` once:

```json
"registries": { "@nelumbo": "https://<your-registry>/r/{name}.json" }
```

Then install the theme, then components (dependencies such as `@nelumbo/icon` come along):

```bash
npx shadcn@latest add @nelumbo/theme
npx shadcn@latest add @nelumbo/button @nelumbo/icon-button
```

## Icons

Nelumbo uses **Material Symbols Rounded** (variable font) instead of lucide.
`<Icon name="favorite" />` has typed names; `fill`, `weight`, `grade` and `size`
map to the font axes through CSS variables (`--icon-fill`, `--icon-wght`,
`--icon-grad`, `--icon-opsz`, `--icon-size`), so components animate icons
without extra props.

The full font is ~4.6 MB. Load a subset instead:

```tsx
import { materialSymbolsUrl } from "@/components/ui/icon"
<link rel="stylesheet" href={materialSymbolsUrl(["favorite", "settings"])} />
```

In this repo, `npm run icons` (runs before dev and build) collects every symbol
name used in `src/` and `registry/` into `src/lib/nelumbo/icons.generated.ts`,
and `scripts/a11y.cjs` fails if a rendered icon is missing from the subset.

## Layout

| Path | What |
| --- | --- |
| `src/lib/nelumbo/scheme.ts` | Neutral + accent palettes (HCT) → color roles (light/dark) |
| `src/lib/nelumbo/tokens.ts` | Radius, elevation, springs, type roles, `state-layer` / `tactile` utilities |
| `scripts/build-theme.ts` | Writes `src/styles/nelumbo.css` and the `theme` item in `registry.json` |
| `registry/nelumbo/ui/` | Components shipped through the registry |
| `src/app/` | Docs site |

## Conventions

- Type roles are `type-*` utilities (`type-body-md`), not `text-*`, so stock
  `tailwind-merge` never drops a text color next to them.
- Interactive components use `state-layer` (hover/focus/press overlay) and
  `tactile` (press compression with spring release).
- Components keep shadcn's prop names and variants; Nelumbo only adds to them.
- Buttons expose their geometry as CSS variables so wrappers can shape them
  without extra props: `--btn-h`, `--btn-px` / `--btn-px-delta` (padding),
  `--btn-radius`, `--btn-radius-start` / `--btn-radius-end` (per-side corners)
  and `--press-scale` (set to 1 to turn off the press squeeze).

## Contrast rules

- Text pairs need 4.5:1, control boundaries, focus ring and chart marks 3:1 (WCAG 2.1 AA).
- Roles are picked by HCT tone, so contrast holds for any brand accent; `npm run contrast` proves it.
- Each accent has four roles: `blue`, `blue-foreground`, `blue-container`,
  `blue-container-foreground` (same for every hue, plus `brand`, `success`,
  `warning`, `destructive`). Solids work as text on the page (4.5:1).
- Amber and orange solids are deep so they work as text; use their
  `-container` roles for the bright look.
- `border` and `outline-variant` are decorative dividers (exempt). Anything that
  identifies a control uses `input` or `outline`.
- Disabled controls fade to 40% (exempt). Loading is a busy state, not disabled: full strength.

## What's included

- Foundations
- Button
- Icon Button (toggle, filled/secondary/outlined) + Icon (Material Symbols)
- Segmented Button (single / multiple select)
- Button Group (standard, connected)
- Split Button
- FAB (five colors, three sizes, extended)
- Input (filled + outlined, floating label)
- Textarea
- Select (field trigger), Combobox (new: type to filter, chips for multiple, nested options that cascade or drill), NestedSelect
- Card (filled, elevated, outlined, interactive)
- Switch
- Checkbox, Radio Group
- Slider
- Color Picker (new: a color field with a popover, the picker inline, and swatches; hex, RGB, HSL, OKLCH, alpha, eyedropper)
- Chip (new: assist, filter, input, suggestion)
- Dialog, Sheet (drag-to-dismiss bottom sheet)
- Popover, Dropdown Menu, Tooltip
- Tabs, Navigation Rail (new)
- Snackbar (new, with a sonner-compatible `toast` API), Navigation Bar
- Progress (new: linear and circular, flat or wavy), Loading Indicator (morphing shapes), Skeleton
- Avatar (new: auto tints, status, groups), Badge (labels and notification badges), List (plain and segmented)
- Calendar, Date Picker (new: typed dates, year grid, ranges with presets)
- Time Picker (new: typed times in the locale's format, M3 clock dial with 24-hour rings, list mode)
- Accordion (plain and segmented, Radix), Alert (tonal variants, actions, dismiss, banner)
- Table, Data Table (new: TanStack; sorting, selection, search, column menu, pagination, loading and empty states)
- Input OTP (separate or connected slots), Toggle, Toggle Group (connected, morphing selection)
- Breadcrumb, Pagination (with a range helper)
- Scroll Area (auto-hiding thumb, edge fades), Separator (faint, inset or space only)
- Command (cmdk palette with a ⌘K dialog)
- Alert Dialog (icon tile, destructive), Collapsible (spring chevron), Hover Card
- Form (react-hook-form; one label per control, spring errors, shake on failed submit), Label
- Chart (new: Recharts, API-compatible with shadcn's Chart; a readout that follows the point in focus, keyboard focus over the points, pill bars with goal badges, zone and goal lines, stage lanes and progress rings)
  - Area, bar, line, pie, radar, radial and tooltip pages with every shadcn variant in Material form: even pie gaps around a small hole, tonal stacks, dotted radar grids, radial bars on tonal tracks with real gaps between stacked segments, pill value labels
  - Scatter (new): log axes, groups with toggleable legend chips, a least-squares fit with its 95% band (`chartLinearFit`), volcano plots with labels that avoid each other (`ChartPointLabels`), bubble dot plots
- Carousel (multi-browse, hero, uncontained; spring dots), Resizable (gap instead of a line, growing grip)
- Navigation Menu (springing pill, morphing viewport, rich links)
- Sidebar (springing active pill, spring collapse to icons, no lines)
- Search (Material 3 search bar and view; also the Command palette field)
- Context Menu, Menubar (springing segment; sliding row highlight shared with Dropdown Menu)
- Top App Bar (four sizes; elevate, collapse, hide on scroll), Bottom App Bar (FAB slot, floating)
- Field (shadcn layout set; choice cards), Item (segmented tiles)
- Input Group (one field with addons; chat composer), Native Select
- FAB Menu (staggered spring actions, morphing trigger)
- Toolbar (docked and floating, vertical, vibrant; paired FAB, collapse, overflow)
- Kbd, Spinner (ring or shapes), Empty (layered icon tile), Aspect Ratio
- Nucleotide and Amino Acid (new, biology: tonal residue tiles in one tone system; Nelumbo, base-pair, charge and classic schemes such as IGV, Clustal X and Taylor; sequences with ruler, complement strand, codon footers, highlight and keyboard selection; mutations: DNA changes with the changed bases as a capsule and indels aligned, protein changes as one connected R | 175 | H shape)
- Gene Model (new, biology: exons and introns with connected UTR and coding parts, dotted introns with strand chevrons, compressed introns, isoform stacks, variant lollipops, protein domains mapped onto the exons that encode them, keyboard focus on exons)
- Protein Domains (new, biology: a protein backbone with domain blocks, a residue ruler, a legend and variant lollipops, plus secondary structure and AlphaFold confidence tracks on the same scale)
- Plasmid Map (new, biology: circular map with directional feature arcs, names along arcs or outside with non-crossing leaders, unique restriction sites, a center readout and keyboard focus)
- Sequence Alignment (new, biology: aligned DNA or protein as connected residue rows with gap lines, wrapping blocks or a scrolling row with an overview, feature and marker tracks, identity bars, a consensus row, color by residue, conservation or difference, and block selection that copies as FASTA)
- Plate Map (new, biology: 6 to 1536-well plates, bare or drawn to scale with a chosen notch corner and a scannable barcode on its front wall, wells by group or value, excluded wells, hover cards, and selection traced as one filleted outline with full keyboard navigation)
- Sequence Logo (new, biology: motifs as stacks of letters sized by information or probability, from aligned sequences or a position matrix, with small-sample correction, a background, reverse complement, an IUPAC consensus row and range selection)
- Construct Map (new, biology: the plasmid map unrolled into a line for inserts, guides and PCR products, with strands above and below the backbone, zoom down to both strands and the amino acids of each codon, range selection, and a GenBank parser shared with Plasmid Map)
- Translation (new, biology: DNA with each amino acid under its codon, in one, three or six reading frames, with open reading frames lit and base selection)
- Sanger Trace (new, biology: a chromatogram read straight from .ab1 files, with base calls, quality bars, trimmed ends shaded, differences from a reference and mixed bases marked)
- Variant Badge (new, biology: ACMG/AMP classifications from pathogenic to benign with a five-pip scale, ClinVar review stars, evidence chips, and a classifier that applies the 2015 combining rules)
- Gel (new, biology: an agarose gel simulated from a restriction digest of a sequence, with ladders, the agarose percentage, and uncut plasmid forms)
- Chromatogram (new, biology: HPLC, FPLC and GC runs opened from their files (AIA .cdf, Agilent ChemStation .ch, ÄKTA UNICORN .res and curve exports, Shimadzu LabSolutions, CSV), peaks found and integrated or taken from the file, conductivity and gradient on their own scales, fractions, drag to zoom, and a peak table)
- Chromosome Ideogram (new, biology: banded chromosomes from UCSC cytobands with markers and a zoom region over a gene model, and a whole-genome karyotype to pick from)
- Phylo Tree (new, biology: trees from Newick, rectangular or circular, phylogram or cladogram, with rounded elbows, shaded clades that fold, support values or dots, a scale bar or a time axis, keyboard focus through the nodes, and helpers to parse and write Newick, reroot on an outgroup and build a tree by neighbor joining)
- Sashimi Plot (new, biology: RNA-seq coverage per sample as smooth tracks over a gene model, splice junctions as arcs sized by their read counts, compressed introns, and focus on a junction across samples)
- Heatmap (new, biology: expression as rounded tiles, rows z-scored, clustered with dendrograms, split into clusters, with sample annotations and a legend)
- Embedding Plot (new, biology: UMAP, t-SNE or PCA on a canvas, colored by cluster with frosted labels that never overlap, or by a gene's expression with the highest on top)
- Violin Plot (new, biology: distributions by group as smooth violins with the middle half and median inside, or boxes with whiskers to 1.5 × IQR, replicates as jittered points, two conditions side by side or as the halves of one violin, brackets with p-values from an exact Mann–Whitney test, and focus on a group)
- Dot Plot (new, biology: marker genes across cell types, each dot sized by the share of cells expressing and colored by mean expression, scaled per gene or shared, rows on pale tracks, gene sets named over the columns, and focus on a dot)
- MA Plot (new, biology: a differential expression result on a canvas, fold change against mean expression on a log axis, significant genes up and down in color with the most significant on top and named in pills that never overlap, thresholds, genes past the axis as edge triangles, and focus on a gene)
- GSEA Plot (new, biology: a gene set enrichment as three panels over one ranked list, the running score with its peak named, the set's genes as a barcode with the leading edge in color, the ranking metric beneath, a focus line through all three, and enrichmentScore to compute it)
- Upset Plot (new, biology: how several sets overlap, a pill bar per exclusive intersection over a matrix of joined dots, set sizes growing to the left, sorting by size or degree, and focus on an intersection or a set)
- Sample QC (new, biology: a run's quality metrics as a sortable table of pill bars on each metric's scale, warn and fail thresholds as ticks, values past them in amber or red and said in words, and each sample marked by its worst metric)
- Manhattan Plot (new, biology: a GWAS along the genome on a canvas, chromosomes in two tones on alternating bands sized to GRCh38, genome-wide and suggestive lines, each locus past the line named once at its lead variant, and focus on a variant)
- QQ Plot (new, biology: observed against expected p-values thinned to what can be seen, the 95% band of the expected order statistics, the genomic inflation factor beside each series, and several series on one plot)
- Regional Plot (new, biology: one locus as LocusZoom draws it, variants coloured by LD with the lead, recombination rate behind, genes in lanes underneath)
- LD Heatmap (new, biology: Haploview's triangle of pairwise r² or D′, variants tied to their positions, haplotype blocks outlined, ldFromHaplotypes)
- Pedigree (new, biology: a family in the standard symbols, several traits as slices, carriers, deaths and the proband, laid out from the parents, parseFam for PLINK .fam)
- Haplotype Grid (new, biology: a block's haplotypes as rounded tiles, identical ones merged with their frequency, or every haplotype with runs as bars, uniqueHaplotypes)
- Frequency Spectrum (new, biology: the site frequency spectrum by series, binned on a log scale, against the neutral expectation, with Tajima's D)
- Copy Number Plot (new, biology: log2 ratio and B-allele frequency along the genome, segments coloured by call, copy-neutral LOH, copy number for a purity)
- Circos Plot (new, biology: chromosomes around a circle, tracks as rings, structural variants as links and ribbons by kind)
- Read Pileup (new, biology: aligned reads stacked over the reference, coverage split by base at variants, mismatches, deletions, insertions and clips, parseSam)
- Survival Plot (new, clinical: Kaplan–Meier curves with confidence bands, censoring, medians, log-rank test and a risk table)
- Forest Plot (new, clinical: effect sizes and intervals, pooled diamonds, subgroups, fixed and random-effects pooling)
- Genome Tracks (new, epigenomics: signal, peaks, methylation and genes on one axis)
- Contact Map (new, epigenomics: Hi-C as a square or triangle, log or observed/expected, domains and loops)
- Mass Spectrum (new, proteomics: annotated b/y fragments, peptide ladder, mirrored library spectra)
- Peptide Coverage (new, proteomics: peptides under the sequence, intensity, modifications, digest helper)
- Flow Plot (new, cytometry: density-coloured events, arcsinh axes, polygon, rectangle and quadrant gates)
- Spatial Plot (new, spatial: spots on tissue by domain or expression, tissue image, scale bar)
- Volcano Plot (new, transcriptomics: fold change against −log10 p, thresholds, named genes)
- Oncoprint (new, cancer genomics: alterations by gene and sample, exclusivity sort, clinical tracks)
- Lollipop Plot (new, cancer genomics: mutations along a protein over its domains, hotspots, mirrored cohorts)
- Signature Plot (new, cancer genomics: SBS96 spectra, comparison with cosine similarity)
- Trajectory Plot (new, single cell: lineages over an embedding, pseudotime trends per lineage)
- Composition Plot (new, single cell: cell-type shares per sample by condition)
- Gene Body Coverage (new, RNA-seq QC: 5′ to 3′ coverage lines and strips, 3′ bias)
- Fish Plot (new, cancer evolution: nested clone bands over time)
- Synteny Plot (new, comparative genomics: ribbons or dot plot of shared blocks, inversions)
- PAE Plot (new, protein design: predicted aligned error by chain pair, interaction PAE)
- pLDDT Plot (new, protein design: per-residue confidence in AlphaFold's bands, secondary structure, compared checks)
- Ramachandran Plot (new, structural biology: φ/ψ against regions from high-resolution structures, outliers named)
- Design Plot (new, protein design: designs against pass cutoffs, checks compared per design)
- Distance Map (new, protein design: alpha-carbon distances, two structures or their difference, contacts kept)
- Design Profile (new, protein design: ProteinMPNN probabilities by position against the native)
- Recovery Plot (new, protein design: native recovery by position and burial)
- Antibody Map (new, antibodies: CDRs, paratope contacts, sequence liabilities)
- Interface Map (new, binders: residue contacts between a binder and its target)
- Surface Track (new, binders: buried area per residue against CDRs or domains)
- Rarefaction Plot (new, microbiome: taxa seen against reads sampled per sample)
- Diversity Plot (new, microbiome: a diversity score per sample across groups, with Kruskal–Wallis)
- PCoA Plot (new, microbiome: samples on two axes with a blob per group and a PERMANOVA chip)
- Lineage Sunburst (new, microbiome: a taxonomy as rings of rounded arcs)
- Screen Rank Plot (new, CRISPR screens: every gene ranked by fold change with the hits named)
- Screen Scatter (new, CRISPR screens: selection score in two conditions with the diagonal)
- Guide Plot (new, CRISPR screens: the guides behind each gene on one axis)
- Structure Strip (new, structure: sequence with its secondary structure beneath)
- Motion Plot (new, structure: per-residue displacement between two forms, with B-factors)
- Contact Order Plot (new, structure: contact separation and relative contact order per protein)
- Dose-Response Plot (new, assays: four-parameter log-logistic fits with ED50)
- Standard Curve (new, assays: calibration with samples read off it and recovery)
- Plate Heatmap (new, assays: a microplate's readings with its layout)
- Growth Curves (new, assays: growth per well with a logistic fit and doubling time)
- Amplification Plot (new, qPCR: curves, threshold, Cq and efficiency)
- Melt Curve (new, qPCR: −dF/dT peaks with Tm)
- Pathway Plot (new, metabolomics: pathway enrichment bubbles)
- Metabolite Strip (new, metabolomics: groups compared, every sample a dot)
- Feature Map (new, metabolomics: LC-MS features by retention time and m/z)
- Sensorgram (new, binding: SPR/BLI curves with a global 1:1 fit, ka, kd and KD)
- Enzyme Kinetics (new, binding: Michaelis–Menten fit with Vmax and Km, or Lineweaver–Burk)
- ITC Plot (new, binding: thermogram and integrated heats with a one-site fit)
- CD Spectrum (new, biophysics: far-UV spectra with reference bands and secondary-structure bars)
- Thermal Shift (new, biophysics: DSF melts, derivative and Tm by the derivative peak)
- SAXS Plot (new, biophysics: log, Guinier and dimensionless Kratky views, automatic Rg)
- Admixture Plot (new, population genetics: ancestry bars per individual, several K matched row to row)
- Fst Scan (new, population genetics: windowed Fst between populations with top-tail windows and genes)
- Kinship Matrix (new, population genetics: pairwise kinship by degree, parent-offspring vs siblings from IBS0)
- Sweep Plot (new, electrophysiology: patch-clamp sweeps with a hue ramp, the command beneath)
- I–V Curve (new, electrophysiology: steady state and peak against current, input resistance and resting potential)
- Spike Raster (new, electrophysiology: spikes per sweep, rate bars, rheobase and a PSTH)
- Line Profile (new, microscopy: intensity per channel along a line, with the image and its line beside it)
- Colocalization Plot (new, microscopy: two channels' pixels, Costes thresholds, Pearson and Manders tM1/tM2)
- FRAP Recovery (new, microscopy: mean ± SEM recovery, exponential fit, half time and mobile fraction)
- Image Viewer (new, microscopy: multichannel image from raw values, per-channel contrast, scale bar, zoom and pan)
- Intensity Histogram (new, microscopy: per-channel histograms with draggable display-range handles)
- Segmentation Overlay (new, microscopy: object outlines over the image, linked to per-object measurements)
- Kymograph (new, microscopy: distance against time along a line, with tracked particles and the frame the line was drawn on)
- Track Plot (new, microscopy: particle tracks over the image, coloured by time, each with its own diffusion coefficient)
- MSD Plot (new, microscopy: mean squared displacement on log axes, per particle and ensemble, with a power-law fit for D and α)
- Orthogonal Views (new, microscopy: XY, XZ and YZ planes through a z-stack at one physical scale, with a crosshair to move)
- PSF Plot (new, microscopy: a bead's point spread function, Gaussian fits for lateral and axial FWHM, and a population of beads)
- Waterfall Plot (new, clinical oncology: each patient's best change in tumour size, sorted and coloured by response, with RECIST thresholds)
- Spider Plot (new, clinical oncology: every patient's change from baseline over time, one line each)
- Swimmer Plot (new, clinical oncology: time on study per patient, the stretch responding, and response, progression and other events)
- Base Quality Plot (new, sequencing QC: Phred quality along the read as percentile bands, median and mean, FastQC style)
- GC Content Plot (new, sequencing QC: reads per GC content against a fitted normal curve, with FastQC's deviation check)
- Duplication Plot (new, sequencing QC: share of reads by duplication level and what is left after deduplication)
- Coverage Plot (new, sequencing QC: depth along a genome with gaps marked, and the share of bases at each depth)
- Variant Spectrum Plot (new, variant calling QC: variant types, the six substitution classes with Ti/Tv, and indel lengths)
- Ti/Tv Plot (new, variant calling QC: the transition to transversion ratio by allele frequency over the band a clean call set stays in)
- Allele Balance Plot (new, variant calling QC: alt-allele fraction of het and hom-alt calls over the binomial expectation, with calls a truth set lacks marked)
- Genotype Summary Plot (new, variant calling QC: het against hom-alt calls per sample, by group, with each group's mean ratio)
- PK Plot (new, pharmacology: concentration against time per subject with Cmax, AUC and terminal half-life of the one in focus)
- Synergy Plot (new, pharmacology: a two-drug dose matrix as response and synergy score, against Bliss or the highest single agent)
- Isobologram (new, pharmacology: the doses of two drugs at one effect against the line of additivity, with combination indices)
- Questions (new, agents: one or several questions an AI agent asks, with option tiles, a recommended pick, an Other field, previews and an answered summary)
- Thinking Trace (new, agents: a collapsible reasoning timeline with live thinking, thoughts, tool calls with details, failed steps and a folded 'Thought for N s')
- Tool Approval (new, agents: the card before a command or file change, with the exact command, a risk tag, an editable command, how long the answer lasts and Allow or Deny)
- Plan View (new, agents: a proposed plan with steps to take out, pause after each step, approve or suggest changes, then live progress)
- Prompt Box (new, agents: a growing prompt field with files by paperclip, drop or paste, a model menu, tools slot, suggestions, and a send button that becomes Stop)

## License

Nelumbo is released under the [Apache License 2.0](LICENSE).
