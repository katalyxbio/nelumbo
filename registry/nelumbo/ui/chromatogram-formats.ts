/**
 * Nelumbo Chromatogram: reading the files instruments write.
 *
 *   const run = await readChromatogram(file)          // one File, or several from one run
 *   const run = parseChromatogram(buffer, "run.cdf")  // an ArrayBuffer and its name
 *
 * Every reader returns the same `ChromatogramRun`: signals against retention
 * time (minutes) or elution volume (mL), with the peaks, fractions and
 * injections the file holds. Read by their bytes, not their extension:
 *
 * - ANDI / AIA chromatography (.cdf): netCDF 3, ASTM E1947, the exchange
 *   format every vendor's software exports (Agilent, Shimadzu, Waters,
 *   Thermo, Bruker). Its peak table comes with it.
 * - Agilent ChemStation and OpenLab CDS (.ch): one detector channel of a .D
 *   folder, in the 130, 30, 179 and 181 layouts (DAD, VWD, FID, ADC). Drop
 *   several channels of one run together and they become its signals.
 * - Cytiva ÄKTA, UNICORN 3 to 5 results (.res): every curve, the fractions
 *   and the injections.
 * - Cytiva ÄKTA, UNICORN 6 and 7 curve exports (.csv, .asc, .txt): the
 *   Evaluation module's export, a volume column before each curve, UTF-16
 *   or not, fractions and injections included.
 * - Shimadzu LabSolutions ASCII exports (.txt): every detector channel and
 *   its peak table.
 * - Text and CSV from anything else (Chromeleon, ChemStation's CSV export,
 *   a spreadsheet): a time or volume column and one or more signals, comma,
 *   tab or semicolon, decimal comma or point, with or without a header.
 *
 * Not read: UNICORN 6+ result archives (.zip; export the curves instead),
 * vendor binaries other than those above (Waters .raw, Thermo .raw,
 * Shimadzu .lcd), and netCDF 4 / HDF5.
 */

export type ChromatogramXUnit = "min" | "mL"

export type ChromatogramSignalKind =
  | "absorbance"
  | "fluorescence"
  | "fid"
  | "refractive"
  | "conductivity"
  | "gradient"
  | "ph"
  | "pressure"
  | "temperature"
  | "flow"
  | "other"

export type ChromatogramSignal = {
  /** As the file names it: "UV 1_280", "Cond", "DAD1 A, 254 nm". */
  name: string
  unit?: string
  /** Read from the name and unit when left out. */
  kind?: ChromatogramSignalKind
  /** In the chromatogram's x unit, rising. */
  x: ArrayLike<number>
  y: ArrayLike<number>
}

export type ChromatogramPeak = {
  /** Where the peak tops, in x units. */
  apex: number
  start: number
  end: number
  /** Above the baseline, in the signal's unit. */
  height?: number
  /** Under the peak above the baseline, in the signal's unit times the x unit (mAU·min, mAU·mL). */
  area?: number
  /** Full width at half height, in x units. */
  width?: number
  name?: string
  /** The baseline's value at the start and the end, when the file says. */
  baseline?: [number, number]
}

export type ChromatogramFraction = {
  /** "A1", "1.B.3", "Waste". */
  label: string
  start: number
  end: number
  waste?: boolean
}

export type ChromatogramRun = {
  name?: string
  /** Retention time in minutes, or elution volume in mL. */
  x: ChromatogramXUnit
  /** The first is the one peaks are found on, unless told otherwise. */
  signals: ChromatogramSignal[]
  /** The file's own peak table, for signals[0], areas brought to the signal's unit times the x unit. */
  peaks?: ChromatogramPeak[]
  fractions?: ChromatogramFraction[]
  /** Where samples went on, in x units. */
  injections?: number[]
  /** Anything else the file says: instrument, method, date, sample, operator. */
  meta?: Record<string, string>
  /** Which reader read it. */
  format?: string
}

export class ChromatogramFormatError extends Error {}
function fail(message: string): never {
  throw new ChromatogramFormatError(message)
}

// ---------------------------------------------------------------- entry

/** Reads one file, or several channels of one run, into a chromatogram. */
export async function readChromatogram(input: File | Blob | File[] | FileList): Promise<ChromatogramRun> {
  const files = input instanceof Blob ? [input] : Array.from(input)
  if (!files.length) fail("No file")
  const runs = await Promise.all(files.map(async (f) => parseChromatogram(await f.arrayBuffer(), (f as File).name ?? "")))
  return runs.length === 1 ? runs[0] : mergeChromatograms(runs)
}

/** Reads a file's bytes. `name` only names the run when the file doesn't. */
export function parseChromatogram(buffer: ArrayBuffer, name = ""): ChromatogramRun {
  const b = new Uint8Array(buffer)
  const ascii = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n))
  const base = name.replace(/\.[^.]+$/, "")
  let run: ChromatogramRun
  if (b.length < 4) fail("The file is empty")
  if (ascii(0, 3) === "CDF" && (b[3] === 1 || b[3] === 2)) run = parseAndi(buffer)
  else if (b[0] === 0x89 && ascii(1, 3) === "HDF") fail("This is netCDF 4 (HDF5). Export it as AIA / ANDI, which is netCDF 3")
  else if ((b[0] === 3 && ["130", "179", "181"].includes(ascii(1, 3))) || (b[0] === 2 && ascii(1, 2) === "30")) run = parseChemStation(buffer)
  else if (b[0] === 0x11 && b[1] === 0x47 && b[2] === 0x11 && b[3] === 0x47) run = parseUnicornRes(buffer)
  else if (ascii(0, 4) === "PK\x03\x04")
    fail("This is a UNICORN 6 or 7 result archive. In UNICORN's Evaluation, export the chromatogram's curves as .csv or .asc and open that")
  else if (ascii(0, 4) === "ABIF") fail("This is a Sanger sequencing trace (.ab1), not a chromatogram of a separation")
  else run = parseChromatogramText(decodeText(b))
  if (!run.signals.length) fail("No signal was found in the file")
  return { ...run, name: run.name || base || undefined }
}

/** Puts channels of one run side by side: same x unit, signals in order. */
export function mergeChromatograms(runs: ChromatogramRun[]): ChromatogramRun {
  const [first] = runs
  const same = runs.filter((r) => r.x === first.x)
  return {
    ...first,
    signals: same.flatMap((r) => r.signals),
    peaks: first.peaks,
    fractions: same.find((r) => r.fractions?.length)?.fractions,
    injections: same.find((r) => r.injections?.length)?.injections,
    meta: Object.assign({}, ...same.map((r) => r.meta ?? {})),
  }
}

// ---------------------------------------------------------------- what a signal is

/** What a signal measures, read from its name and unit. */
export function signalKind(signal: Pick<ChromatogramSignal, "name" | "unit" | "kind">): ChromatogramSignalKind {
  if (signal.kind) return signal.kind
  const n = signal.name.toLowerCase()
  const u = (signal.unit ?? "").toLowerCase()
  if (/\bcond|conductiv/.test(n) || /s\/cm/.test(u)) return "conductivity"
  if (/conc|%\s*b|gradient|\bpump\b.*b|\bbuffer b/.test(n) || (u === "%" && /\bb\b/.test(n))) return "gradient"
  if (/\bph\b/.test(n)) return "ph"
  if (/press|delta.?c|ΔP|precol/.test(n) || /mpa|bar|psi/.test(u)) return "pressure"
  if (/temp/.test(n) || /°c/.test(u)) return "temperature"
  if (/flow/.test(n) || /ml\/min/.test(u)) return "flow"
  if (/fld|fluor|\bex\b|\bem\b/.test(n)) return "fluorescence"
  if (/\bfid\b|front signal|back signal/.test(n) || u === "pa") return "fid"
  if (/\bri\b|\brid\b|refract/.test(n) || u === "riu") return "refractive"
  if (/uv|dad|vwd|mwd|pda|abs|\d{3}\s*nm|sig=/.test(n) || /mau|\bau\b/.test(u)) return "absorbance"
  return "other"
}

// ---------------------------------------------------------------- text

/** UTF-16 with or without its mark, UTF-8, else Latin-1 (UNICORN and ChemStation write all three). */
export function decodeText(b: Uint8Array) {
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder("utf-16le").decode(b.subarray(2))
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder("utf-16be").decode(b.subarray(2))
  // UTF-16 without a mark: every other byte is zero
  let zeroOdd = 0
  let zeroEven = 0
  const n = Math.min(b.length, 400)
  for (let i = 0; i < n; i++) {
    if (b[i] !== 0) continue
    if (i % 2) zeroOdd++
    else zeroEven++
  }
  if (zeroOdd > n / 4) return new TextDecoder("utf-16le").decode(b)
  if (zeroEven > n / 4) return new TextDecoder("utf-16be").decode(b)
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(b).replace(/^﻿/, "")
  } catch {
    return new TextDecoder("latin1").decode(b)
  }
}

type Table = string[][]

function splitLines(text: string) {
  return text.split(/\r\n|\r|\n/)
}

/** The delimiter that splits the most lines into the same number of cells. */
function sniffDelimiter(lines: string[]) {
  const sample = lines.filter((l) => l.trim()).slice(0, 400)
  let best = { d: ",", score: -1 }
  for (const d of ["\t", ";", ","]) {
    const counts = new Map<number, number>()
    for (const l of sample) {
      const c = l.split(d).length
      if (c > 1) counts.set(c, (counts.get(c) ?? 0) + 1)
    }
    const top = Math.max(0, ...counts.values())
    // a tab or a semicolon wins a tie: a decimal comma would split on commas
    const score = top + (d === "," ? 0 : 0.5)
    if (score > best.score) best = { d, score }
  }
  return best.d
}

function splitRow(line: string, d: string) {
  if (!line.includes('"')) return line.split(d).map((c) => c.trim())
  const out: string[] = []
  let cur = ""
  let q = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (q && line[i + 1] === '"') {
        cur += '"'
        i++
      } else q = !q
    } else if (ch === d && !q) {
      out.push(cur.trim())
      cur = ""
    } else cur += ch
  }
  out.push(cur.trim())
  return out
}

/** A number as people's software writes it: "1.5", "1,5" (where the delimiter isn't a comma), "1.2E+03". */
function num(cell: string | undefined, decimalComma: boolean) {
  if (cell == null) return NaN
  let s = cell.trim()
  if (!s) return NaN
  if (decimalComma) s = s.replace(/\./g, "").replace(",", ".")
  // thousands separators in an otherwise plain number
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, "")
  return /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s) ? Number(s) : NaN
}

function usesDecimalComma(rows: Table, d: string) {
  if (d === ",") return false
  let comma = 0
  let point = 0
  for (const r of rows.slice(0, 300))
    for (const c of r) {
      if (/^-?\d+,\d+$/.test(c)) comma++
      else if (/^-?\d+\.\d+$/.test(c)) point++
    }
  return comma > point
}

/** Parses text from any of the text formats above. */
export function parseChromatogramText(text: string): ChromatogramRun {
  if (/^\s*\[Header\]/m.test(text) && /\[(?:LC |GC |PDA )?ChromatogramRun/i.test(text)) return parseShimadzuAscii(text)
  const lines = splitLines(text)
  const d = sniffDelimiter(lines)
  const rows = lines.map((l) => splitRow(l, d))
  const dc = usesDecimalComma(rows, d)
  return parseUnicornExport(rows, dc) ?? parseDelimited(rows, dc)
}

// ---- UNICORN 6/7 curve export

/**
 * UNICORN's Evaluation export: each curve is a pair of columns, volume then
 * value, under a row naming the curve and a row of units ("ml", "mAU").
 * Fractions, injections and the logbook are pairs too, volume then text.
 */
function parseUnicornExport(rows: Table, dc: boolean): ChromatogramRun | null {
  // the row of units: "ml" in every other column
  const unitRow = rows.slice(0, 6).findIndex((r) => r.filter((c, i) => i % 2 === 0 && /^(ml|min)$/i.test(c)).length >= 1 && r.length >= 2 && /^(ml|min)$/i.test(r[0]))
  if (unitRow < 1) return null
  const units = rows[unitRow]
  const names = rows[unitRow - 1]
  const runName = unitRow >= 2 ? rows[unitRow - 2].find((c) => c) : undefined
  const xUnit: ChromatogramXUnit = /^min$/i.test(units[0]) ? "min" : "mL"
  const body = rows.slice(unitRow + 1)
  const signals: ChromatogramSignal[] = []
  let fractions: ChromatogramFraction[] | undefined
  const injections: number[] = []
  const meta: Record<string, string> = {}
  for (let c = 0; c + 1 < units.length; c += 2) {
    if (!/^(ml|min)$/i.test(units[c])) continue
    const name = (names[c] || names[c + 1] || "").replace(/^.*?:\s*/, "").trim()
    const unit = units[c + 1] ?? ""
    const xs: number[] = []
    const ys: number[] = []
    const marks: [number, string][] = []
    for (const r of body) {
      const x = num(r[c], dc)
      if (Number.isNaN(x)) continue
      const v = r[c + 1] ?? ""
      const y = num(v, dc)
      if (!Number.isNaN(y) && !/frac|inject|logbook|run log|event/i.test(name)) {
        xs.push(x)
        ys.push(y)
      } else if (v) marks.push([x, v.replace(/^"|"$/g, "")])
    }
    if (/frac/i.test(name)) fractions = fractionsFromMarks(marks, body.length ? lastNumber(body, c, dc) : undefined)
    else if (/inject/i.test(name)) injections.push(...marks.map((m) => m[0]))
    else if (/logbook|run log/i.test(name)) {
      const method = marks.find((m) => /method/i.test(m[1]))
      if (method) meta.method = method[1].replace(/^.*?method\s*/i, "").trim() || method[1]
    } else if (xs.length > 1) signals.push({ name: name || `Curve ${signals.length + 1}`, unit: unit || undefined, x: xs, y: ys })
  }
  if (!signals.length) return null
  signals.sort((a, b) => order(a) - order(b))
  return { name: runName, x: xUnit, signals, fractions, injections: injections.length ? injections : undefined, meta, format: "UNICORN curve export" }
}

const lastNumber = (body: Table, c: number, dc: boolean) => {
  for (let i = body.length - 1; i >= 0; i--) {
    const v = num(body[i][c], dc)
    if (!Number.isNaN(v)) return v
  }
  return undefined
}

/** The absorbance first, so peaks are found on it. */
const order = (s: ChromatogramSignal) => {
  const k = signalKind(s)
  return k === "absorbance" || k === "fluorescence" || k === "fid" || k === "refractive" ? 0 : 1
}

/** A fraction runs from its mark to the next one. */
function fractionsFromMarks(marks: [number, string][], runEnd?: number): ChromatogramFraction[] {
  const sorted = [...marks].sort((a, b) => a[0] - b[0])
  const widths = sorted.slice(1).map((m, i) => m[0] - sorted[i][0]).filter((w) => w > 0)
  const typical = widths.length ? widths.sort((a, b) => a - b)[widths.length >> 1] : 1
  return sorted.map(([x, label], i) => {
    const next = sorted[i + 1]?.[0] ?? Math.min(x + typical, runEnd ?? x + typical)
    return { label: label.trim(), start: x, end: Math.max(next, x), waste: /waste/i.test(label) || undefined }
  })
}

// ---- Shimadzu LabSolutions ASCII

/**
 * LabSolutions' "ASCII Data Output": sections in brackets, each detector
 * channel's chromatogram as "R.Time (min)" and "Intensity" under a few lines
 * of settings, its peak table in "[Peak Table(Detector A-Ch1)]".
 */
function parseShimadzuAscii(text: string): ChromatogramRun {
  const lines = splitLines(text)
  const sections: { title: string; rows: string[] }[] = []
  for (const l of lines) {
    const m = /^\s*\[(.+)\]\s*$/.exec(l)
    if (m) sections.push({ title: m[1], rows: [] })
    else sections.at(-1)?.rows.push(l)
  }
  const d = sniffDelimiter(sections.flatMap((s) => s.rows))
  const dc = usesDecimalComma(sections.flatMap((s) => s.rows.map((r) => splitRow(r, d))), d)
  const kv = (rows: string[]) => {
    const out: Record<string, string> = {}
    for (const r of rows) {
      const c = splitRow(r, d)
      if (c.length >= 2 && c[0] && !(c[0] in out)) out[c[0]] = c[1]
    }
    return out
  }
  const meta: Record<string, string> = {}
  for (const s of sections) {
    if (/^(header|sample information|file information)$/i.test(s.title)) {
      const k = kv(s.rows)
      for (const [from, to] of [
        ["Sample Name", "sample"],
        ["Sample ID", "sampleId"],
        ["Acquired", "date"],
        ["Method File", "method"],
        ["Data File Name", "file"],
        ["Operator Name", "operator"],
        ["Instrument Name", "instrument"],
      ])
        if (k[from] && !meta[to]) meta[to] = k[from]
    }
  }
  const signals: ChromatogramSignal[] = []
  let peaks: ChromatogramPeak[] | undefined
  for (const s of sections) {
    const chrom = /chromatogram\s*\((.+)\)/i.exec(s.title)
    const table = /peak table\s*\((.+)\)/i.exec(s.title)
    if (chrom) {
      const rows = s.rows.map((r) => splitRow(r, d))
      const settings = kv(s.rows)
      const head = rows.findIndex((r) => /r\.?\s*time/i.test(r[0] ?? ""))
      if (head < 0) continue
      const mult = num(settings["Intensity Multiplier"], dc) || 1
      const x: number[] = []
      const y: number[] = []
      for (const r of rows.slice(head + 1)) {
        const t = num(r[0], dc)
        const v = num(r[1], dc)
        if (Number.isNaN(t) || Number.isNaN(v)) continue
        x.push(t)
        y.push(v * mult)
      }
      const wl = settings["Wavelength(nm)"]
      const unit = settings["Intensity Units"] || undefined
      if (x.length > 1) signals.push({ name: `${chrom[1]}${wl ? `, ${wl} nm` : ""}`, unit, x, y, kind: wl ? "absorbance" : undefined })
    } else if (table && !peaks) {
      const rows = s.rows.map((r) => splitRow(r, d))
      const head = rows.findIndex((r) => r.some((c) => /^r\.?\s*time$/i.test(c)))
      if (head < 0) continue
      const col = (re: RegExp) => rows[head].findIndex((c) => re.test(c))
      const [rt, it, ft, area, height, nm] = [col(/^r\.?\s*time$/i), col(/^i\.?\s*time$/i), col(/^f\.?\s*time$/i), col(/^area$/i), col(/^height$/i), col(/^name$/i)]
      peaks = []
      for (const r of rows.slice(head + 1)) {
        const apex = num(r[rt], dc)
        if (Number.isNaN(apex)) continue
        peaks.push({
          apex,
          start: it >= 0 ? num(r[it], dc) : apex,
          end: ft >= 0 ? num(r[ft], dc) : apex,
          // LabSolutions gives areas in intensity × seconds
          area: area >= 0 ? num(r[area], dc) / 60 : undefined,
          height: height >= 0 ? num(r[height], dc) : undefined,
          name: nm >= 0 && r[nm] ? r[nm] : undefined,
        })
      }
    }
  }
  return { name: meta.sample, x: "min", signals, peaks: peaks?.length ? peaks : undefined, meta, format: "Shimadzu LabSolutions ASCII" }
}

// ---- anything else delimited

/**
 * The longest run of numeric rows is the data; the row above it, if it isn't
 * numbers, names the columns ("Time (min)", "Value (mAU)"). Chromeleon's
 * "Step (s)" column is left out.
 */
function parseDelimited(rows: Table, dc: boolean): ChromatogramRun {
  let best = { start: 0, end: 0 }
  let start = -1
  const numeric = (r: string[]) => r.filter((c) => c !== "").length >= 2 && r.filter((c) => c !== "").every((c) => !Number.isNaN(num(c, dc)))
  for (let i = 0; i <= rows.length; i++) {
    if (i < rows.length && numeric(rows[i])) {
      if (start < 0) start = i
    } else if (i < rows.length && start >= 0 && rows[i].every((c) => !c)) {
      // a blank line inside the data ends it
      if (i - start > best.end - best.start) best = { start, end: i }
      start = -1
    } else if (start >= 0) {
      if (i - start > best.end - best.start) best = { start, end: i }
      start = -1
    }
  }
  if (best.end - best.start < 3) fail("No columns of numbers were found. A chromatogram needs a time or volume column and a signal")
  const data = rows.slice(best.start, best.end)
  const header = best.start > 0 && !numeric(rows[best.start - 1]) ? rows[best.start - 1] : []
  const cols = Math.max(...data.slice(0, 50).map((r) => r.length))
  const parsed = Array.from({ length: cols }, (_, c) => data.map((r) => num(r[c], dc)))
  const named = (c: number) => header[c] ?? ""
  // the x column: one named as time, volume or retention, else the first
  let xc = Array.from({ length: cols }, (_, c) => c).find((c) => /time|volume|retention|^rt\b|\bml\b|\bmin\b/i.test(named(c)) && !/step/i.test(named(c)))
  if (xc === undefined) xc = 0
  const xName = named(xc)
  let xs = parsed[xc]
  const unitOf = (h: string) => /\(([^)]+)\)|\[([^\]]+)\]/.exec(h)?.slice(1).find(Boolean)
  const xu = (unitOf(xName) ?? xName).toLowerCase()
  let x: ChromatogramXUnit = /ml|volume/.test(xu) ? "mL" : "min"
  if (/^s(ec(onds?)?)?$/.test(xu.trim())) xs = xs.map((v) => v / 60)
  else if (/^ms$/.test(xu.trim())) xs = xs.map((v) => v / 60000)
  // a time column with no unit that runs past 300 is in seconds
  else if (!unitOf(xName) && x === "min" && xs[xs.length - 1] > 300 && !/min/.test(xu)) xs = xs.map((v) => v / 60)
  if (/^ml$/.test(xu.trim())) x = "mL"
  const meta: Record<string, string> = {}
  // "Key: value" or "Key<TAB>value" lines above the data: Chromeleon's and ChemStation's headers
  for (const r of rows.slice(0, best.start)) {
    const k = (r[0] ?? "").replace(/:$/, "").trim()
    const v = r.slice(1).find((c) => c)
    if (k && v && k.length < 40) {
      if (/^(sample|sample name|injection)$/i.test(k)) meta.sample ??= v
      else if (/instrument/i.test(k)) meta.instrument ??= v
      else if (/method/i.test(k)) meta.method ??= v
      else if (/date|time stamp|acquired/i.test(k)) meta.date ??= v
      else if (/^signal|detector|channel/i.test(k)) meta.signal ??= v
    }
  }
  const signals: ChromatogramSignal[] = []
  for (let c = 0; c < cols; c++) {
    if (c === xc || /step/i.test(named(c))) continue
    const keep = xs.map((v, i) => !Number.isNaN(v) && !Number.isNaN(parsed[c][i]))
    const sx = xs.filter((_, i) => keep[i])
    const sy = parsed[c].filter((_, i) => keep[i])
    if (sx.length < 3) continue
    const h = named(c)
    const unit = unitOf(h)
    const name = h.replace(/\s*[([].*$/, "").trim() || meta.signal || (cols === 2 ? "Signal" : `Signal ${signals.length + 1}`)
    signals.push({ name: /^value$/i.test(name) && meta.signal ? meta.signal : name, unit, x: sx, y: sy })
  }
  signals.sort((a, b) => order(a) - order(b))
  return { name: meta.sample, x, signals, meta, format: "Delimited text" }
}

// ---------------------------------------------------------------- ANDI / AIA (netCDF 3)

type NcVar = { name: string; dims: number[]; attrs: Record<string, string | number[]>; type: number; vsize: number; begin: number }
type NcFile = {
  dims: { name: string; size: number }[]
  attrs: Record<string, string | number[]>
  vars: Map<string, NcVar>
  numrecs: number
  read: (name: string) => number[] | string[] | string | null
}

/** A netCDF classic (CDF-1) or 64-bit offset (CDF-2) file. */
export function readNetCdf(buffer: ArrayBuffer): NcFile {
  const v = new DataView(buffer)
  const version = v.getUint8(3)
  let o = 4
  const u32 = () => {
    const x = v.getUint32(o)
    o += 4
    return x
  }
  const off = () => {
    if (version === 2) {
      const hi = v.getUint32(o)
      const lo = v.getUint32(o + 4)
      o += 8
      return hi * 2 ** 32 + lo
    }
    return u32()
  }
  const name = () => {
    const n = u32()
    const s = new TextDecoder().decode(new Uint8Array(buffer, o, n))
    o += Math.ceil(n / 4) * 4
    return s
  }
  const SIZE = [0, 1, 1, 2, 4, 4, 8]
  const values = (type: number, n: number, at: number): number[] | string => {
    if (type === 2) {
      const bytes = new Uint8Array(buffer, at, n)
      let s: string
      try {
        s = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
      } catch {
        s = new TextDecoder("latin1").decode(bytes)
      }
      return s.replace(/\0+$/, "")
    }
    const out = new Array<number>(n)
    for (let i = 0; i < n; i++) {
      const p = at + i * SIZE[type]
      out[i] =
        type === 1 ? v.getInt8(p) : type === 3 ? v.getInt16(p) : type === 4 ? v.getInt32(p) : type === 5 ? v.getFloat32(p) : v.getFloat64(p)
    }
    return out
  }
  const attrList = () => {
    const out: Record<string, string | number[]> = {}
    const tag = u32()
    const n = u32()
    if (tag !== 0x0c && n) fail("A damaged netCDF header")
    for (let i = 0; i < n; i++) {
      const k = name()
      const type = u32()
      const count = u32()
      out[k] = values(type, count, o)
      o += Math.ceil((count * SIZE[type]) / 4) * 4
    }
    return out
  }
  const numrecs = u32()
  const dims: NcFile["dims"] = []
  {
    const tag = u32()
    const n = u32()
    if (tag !== 0x0a && n) fail("A damaged netCDF header")
    for (let i = 0; i < n; i++) dims.push({ name: name(), size: u32() })
  }
  const attrs = attrList()
  const vars = new Map<string, NcVar>()
  {
    const tag = u32()
    const n = u32()
    if (tag !== 0x0b && n) fail("A damaged netCDF header")
    for (let i = 0; i < n; i++) {
      const vname = name()
      const nd = u32()
      const vd: number[] = []
      for (let k = 0; k < nd; k++) vd.push(u32())
      const vattrs = attrList()
      const type = u32()
      const vsize = u32()
      const begin = off()
      vars.set(vname, { name: vname, dims: vd, attrs: vattrs, type, vsize, begin })
    }
  }
  const isRecord = (x: NcVar) => x.dims.length > 0 && dims[x.dims[0]].size === 0
  const recVars = [...vars.values()].filter(isRecord)
  const recSize = recVars.length === 1 ? recVars[0].vsize : recVars.reduce((s, x) => s + x.vsize, 0)
  const read = (n: string) => {
    const x = vars.get(n)
    if (!x) return null
    const shape = x.dims.map((d) => (dims[d].size === 0 ? numrecs : dims[d].size))
    const count = shape.reduce((a, b) => a * b, 1)
    if (x.type === 2 && shape.length === 2) {
      // a list of fixed-width strings
      const [rows, width] = shape
      const s = values(2, rows * width, x.begin)
      const all = typeof s === "string" ? s.padEnd(rows * width, "\0") : ""
      return Array.from({ length: rows }, (_, i) => all.slice(i * width, (i + 1) * width).replace(/\0[\s\S]*$/, "").trim())
    }
    if (!isRecord(x)) return values(x.type, count, x.begin) as number[] | string
    const per = count / Math.max(1, numrecs)
    const out: number[] = []
    for (let r = 0; r < numrecs; r++) out.push(...(values(x.type, per, x.begin + r * recSize) as number[]))
    return out
  }
  return { dims, attrs, vars, numrecs, read }
}

/** ANDI chromatography (ASTM E1947), as AIA export writes it. */
export function parseAndi(buffer: ArrayBuffer): ChromatogramRun {
  const nc = readNetCdf(buffer)
  const nums = (n: string) => {
    const r = nc.read(n)
    return Array.isArray(r) && typeof r[0] !== "string" ? (r as number[]) : null
  }
  const strs = (n: string) => {
    const r = nc.read(n)
    return Array.isArray(r) && typeof r[0] === "string" ? (r as string[]) : typeof r === "string" ? [r] : null
  }
  const y = nums("ordinate_values")
  if (!y) {
    if (nc.vars.has("mass_values") || nc.vars.has("scan_index")) fail("This is an AIA mass spectrometry file. Export the chromatogram (AIA chromatography) rather than the MS data")
    fail("No ordinate_values in this netCDF file: it isn't an AIA chromatogram")
  }
  const a = nc.attrs
  const s = (k: string) => (typeof a[k] === "string" ? (a[k] as string).trim() : "")
  const one = (n: string) => nums(n)?.[0]
  // times are in seconds unless retention_unit says minutes
  const unit = (s("retention_unit") || "seconds").toLowerCase()
  const toMin = /min/.test(unit) ? 1 : 1 / 60
  const fill = (v: number | undefined) => (v === undefined || !Number.isFinite(v) || Math.abs(v) > 1e30 || v === -9999 ? undefined : v)
  let x: number[]
  const raw = nums("raw_data_retention")
  if (raw && raw.length === y.length && fill(raw[0]) !== undefined) x = raw.map((t) => t * toMin)
  else {
    const dt = fill(one("actual_sampling_interval")) ?? fail("The file gives no sampling interval")
    const delay = fill(one("actual_delay_time")) ?? 0
    x = y.map((_, i) => (delay + i * dt) * toMin)
  }
  const detectorUnit = s("detector_unit") || undefined
  const detector = s("detector_name") || s("raw_data_table_name") || "Detector"
  const signal: ChromatogramSignal = { name: detector, unit: detectorUnit, x, y }
  const rt = nums("peak_retention_time")
  let peaks: ChromatogramPeak[] | undefined
  if (rt?.length) {
    const st = nums("peak_start_time")
    const en = nums("peak_end_time")
    const h = nums("peak_height")
    const ar = nums("peak_area")
    const w = nums("peak_width")
    const names = strs("peak_name")
    const bs = nums("baseline_start_value")
    const be = nums("baseline_stop_value")
    peaks = rt.map((t, i) => {
      const apex = t * toMin
      const start = fill(st?.[i])
      const end = fill(en?.[i])
      const b0 = fill(bs?.[i])
      const b1 = fill(be?.[i])
      return {
        apex,
        start: start !== undefined ? start * toMin : apex,
        end: end !== undefined ? end * toMin : apex,
        height: fill(h?.[i]),
        // areas are in detector units × the retention unit; bring them to minutes
        area: fill(ar?.[i]) !== undefined ? ar![i] * toMin : undefined,
        width: fill(w?.[i]) !== undefined ? w![i] * toMin : undefined,
        name: names?.[i] || undefined,
        baseline: b0 !== undefined && b1 !== undefined ? [b0, b1] : undefined,
      }
    })
  }
  const meta: Record<string, string> = {}
  for (const [k, to] of [
    ["sample_name", "sample"],
    ["sample_id", "sampleId"],
    ["injection_date_time_stamp", "date"],
    ["experiment_title", "title"],
    ["operator_name", "operator"],
    ["detection_method_name", "method"],
    ["separation_experiment_type", "separation"],
    ["column_type", "column"],
    ["company_method_name", "method"],
    ["source_file_reference", "source"],
  ]) {
    const val = s(k)
    if (val && !meta[to]) meta[to] = val
  }
  if (meta.date) meta.date = andiDate(meta.date)
  return { name: meta.sample || meta.title, x: "min", signals: [signal], peaks, meta, format: "ANDI / AIA" }
}

/** "20240311142233+0100" → "2024-03-11 14:22". */
function andiDate(s: string) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(s)
  return m ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : s
}

// ---------------------------------------------------------------- Agilent ChemStation .ch

/**
 * One channel of a ChemStation or OpenLab .D folder. The version at the head
 * says how the values are stored, not what measured them:
 * - "130" and "30": 16-bit deltas in segments, with full 32-bit values where
 *   a delta won't do (LC detectors: DAD, VWD, ADC).
 * - "179": 64-bit floats (FID, and DAD in newer ChemStation).
 * - "181": second-order deltas (FID).
 * Times are the first and last in ms, spread evenly; values are scaled by
 * the header's factor; strings are UTF-16 in 130/179/181, bytes in 30.
 */
export function parseChemStation(buffer: ArrayBuffer): ChromatogramRun {
  const v = new DataView(buffer)
  const b = new Uint8Array(buffer)
  const head = String.fromCharCode(...b.subarray(1, 1 + b[0]))
  const wide = head !== "30"
  const str = (o: number) => {
    if (o + 1 > b.length) return ""
    const n = b[o]
    if (!wide) return new TextDecoder("latin1").decode(b.subarray(o + 1, o + 1 + n)).trim()
    return new TextDecoder("utf-16le").decode(b.subarray(o + 1, o + 1 + n * 2)).trim()
  }
  const L = wide
    ? { sample: 0x35a, date: 0x957, method: 0xa0e, instrument: 0xc11, unit: 0x104c, signal: 0x1075 }
    : { sample: 0x18, date: 0xb2, method: 0xe4, instrument: 0xda, unit: 0x244, signal: 0x254 }
  let y: number[]
  let t0: number
  let t1: number
  let scale: number
  if (head === "130" || head === "30") {
    const start = head === "130" ? 0x1800 : 0x400
    y = []
    let o = start
    let acc = 0
    while (o + 2 <= b.length && b[o] === 0x10) {
      const n = b[o + 1]
      o += 2
      for (let i = 0; i < n && o + 2 <= b.length; i++) {
        const d = v.getInt16(o)
        o += 2
        if (d === -0x8000) {
          acc = v.getInt32(o)
          o += 4
        } else acc += d
        y.push(acc)
      }
    }
    t0 = v.getInt32(0x11a)
    t1 = v.getInt32(0x11e)
    scale = v.getFloat64(head === "130" ? 0x127c : 0x284)
  } else if (head === "179") {
    const n = Math.floor((b.length - 0x1800) / 8)
    y = new Array(n)
    for (let i = 0; i < n; i++) y[i] = v.getFloat64(0x1800 + i * 8, true)
    t0 = v.getFloat32(0x11a)
    t1 = v.getFloat32(0x11e)
    scale = v.getFloat64(0x127c)
  } else {
    // 181: second-order deltas, a full 48-bit value after 0x7fff
    y = []
    let o = 0x1800
    let value = 0
    let delta = 0
    while (o + 2 <= b.length) {
      const d = v.getInt16(o)
      o += 2
      if (d === 0x7fff) {
        value = v.getInt16(o) * 2 ** 32 + v.getUint32(o + 2)
        o += 6
        delta = 0
      } else {
        delta += d
        value += delta
      }
      y.push(value)
    }
    t0 = v.getFloat32(0x11a)
    t1 = v.getFloat32(0x11e)
    scale = v.getFloat64(0x127c)
  }
  if (y.length < 2) fail("No data in this ChemStation file")
  if (!Number.isFinite(scale) || scale === 0) scale = 1
  const dt = (t1 - t0) / (y.length - 1)
  const x = y.map((_, i) => (t0 + i * dt) / 60000)
  const ys = y.map((val) => val * scale)
  const signalText = str(L.signal)
  const unit = str(L.unit) || undefined
  const meta: Record<string, string> = {}
  for (const k of ["sample", "date", "method", "instrument"] as const) {
    const s = str(L[k])
    if (s) meta[k] = s
  }
  return { name: meta.sample, x: "min", signals: [{ name: chemStationName(signalText) || (head === "181" || head === "179" ? "FID" : "Signal"), unit, x, y: ys }], meta, format: `Agilent ChemStation (${head})` }
}

/** "DAD1 A, Sig=254,4 Ref=360,100" → "DAD1 A, 254 nm". */
function chemStationName(s: string) {
  const sig = /Sig=\s*([\d.]+)/i.exec(s)
  const head = s.split(",")[0].trim()
  return sig ? `${head}, ${Number(sig[1])} nm` : s.trim()
}

// ---------------------------------------------------------------- UNICORN 3 to 5 .res

/**
 * A UNICORN result file: a table of entries from byte 686, 344 bytes apart,
 * each a type, a "run:name" label and where its data is. Curves are pairs of
 * 32-bit integers (volume in hundredths of a mL, value in thousandths for
 * UV, conductivity and flow, hundredths for pressure, tenths otherwise);
 * fractions and injections are 180-byte records of time, volume and label.
 */
export function parseUnicornRes(buffer: ArrayBuffer): ChromatogramRun {
  const v = new DataView(buffer)
  const b = new Uint8Array(buffer)
  const latin = (o: number, n: number) => new TextDecoder("latin1").decode(b.subarray(o, o + n)).replace(/\0[\s\S]*$/, "").trim()
  const id = (o: number) => Array.from(b.subarray(o, o + 8), (x) => x.toString(16).padStart(2, "0")).join("")
  const CURVE = ["0000010004000114", "0000010004000214"]
  const FRACTIONS = ["0000010004004404", "0000010004004504"]
  const INJECT = ["0000010004004604", "0000010004004704"]
  const LOGBOOK = "0000010002000113"
  const signals: ChromatogramSignal[] = []
  let fractionMarks: [number, string][] = []
  const injections: number[] = []
  let runName = ""
  let methodText = ""
  for (let o = 686; o + 320 <= b.length; o += 344) {
    const type = id(o)
    const label = latin(o + 8, 296)
    const size = v.getInt32(o + 304, true)
    const address = v.getInt32(o + 312, true)
    const offset = v.getInt32(o + 316, true)
    const run = label.includes(":") ? label.slice(0, label.indexOf(":")) : ""
    const name = label.includes(":") ? label.slice(label.indexOf("_") + 1) : label
    if (run && !runName) runName = run
    const start = address + offset
    const end = address + size
    if (size > 0 && end <= b.length) {
      if (CURVE.includes(type)) {
        const div = /UV/.test(name) || name === "Cond" || name === "Flow" ? 1000 : /Pressure/.test(name) ? 100 : 10
        let unit = latin(address + 207, 15)
        if (unit === "C") unit = "°C"
        const n = Math.floor((end - start) / 8)
        const x = new Array<number>(n)
        const y = new Array<number>(n)
        for (let i = 0; i < n; i++) {
          x[i] = v.getInt32(start + i * 8, true) / 100
          y[i] = v.getInt32(start + i * 8 + 4, true) / div
        }
        if (n > 1) signals.push({ name, unit: unit || undefined, x, y })
      } else if (FRACTIONS.includes(type) || INJECT.includes(type)) {
        const marks: [number, string][] = []
        for (let p = start; p + 174 <= end; p += 180) marks.push([v.getFloat64(p + 8, true), latin(p + 16, 158)])
        if (FRACTIONS.includes(type)) fractionMarks = marks
        else injections.push(...marks.map((m) => m[0]).filter((x) => x !== 0))
      } else if (type === "0000010002000102" && !methodText) methodText = latin(start, Math.min(400, end - start))
    }
    if (type === LOGBOOK) break
  }
  if (!signals.length) fail("No curves in this UNICORN file")
  signals.sort((a, c) => order(a) - order(c))
  const runEnd = Math.max(...signals.map((s) => s.x[s.x.length - 1]))
  const meta: Record<string, string> = {}
  const user = latin(118, 40)
  if (user) meta.operator = user
  const method = /^Method:?\s*(.+)$/im.exec(methodText)?.[1]
  if (method) meta.method = method.trim()
  return {
    name: runName || undefined,
    x: "mL",
    signals,
    fractions: fractionMarks.length ? fractionsFromMarks(fractionMarks, runEnd) : undefined,
    injections: injections.length ? injections : undefined,
    meta,
    format: "UNICORN .res",
  }
}
