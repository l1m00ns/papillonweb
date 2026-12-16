import { strToU8, unzipSync, zipSync } from "fflate";

export type ConvertKind = "text" | "docx" | "pdf" | "epub" | "image";

export interface ConvertFormat {
  id: string;
  label: string;
  ext: string;
  mime: string;
  group: "Documents" | "Bureautique" | "Code & données" | "Images";
  kind: ConvertKind;
  comment?: string;
}

const CODE_COMMENTS: Record<string, string> = {
  js: "//",
  ts: "//",
  jsx: "//",
  tsx: "//",
  css: "/*",
  scss: "/*",
  py: "#",
  java: "//",
  c: "//",
  cpp: "//",
  cs: "//",
  php: "//",
  rb: "#",
  go: "//",
  rs: "//",
  swift: "//",
  kt: "//",
  lua: "--",
  pl: "#",
  sh: "#",
  ps1: "#",
  r: "#",
  scala: "//",
  dart: "//",
  ex: "#",
  hs: "--",
  graphql: "#",
  dockerfile: "#",
  makefile: "#",
};

export const CONVERT_FORMATS: ConvertFormat[] = [
  // Documents texte
  { id: "txt", label: "Texte brut", ext: "txt", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "md", label: "Markdown", ext: "md", mime: "text/markdown;charset=utf-8", group: "Documents", kind: "text" },
  { id: "html", label: "HTML", ext: "html", mime: "text/html;charset=utf-8", group: "Documents", kind: "text" },
  { id: "json", label: "JSON", ext: "json", mime: "application/json;charset=utf-8", group: "Documents", kind: "text" },
  { id: "csv", label: "CSV", ext: "csv", mime: "text/csv;charset=utf-8", group: "Documents", kind: "text" },
  { id: "tsv", label: "TSV (tabulations)", ext: "tsv", mime: "text/tab-separated-values;charset=utf-8", group: "Documents", kind: "text" },
  { id: "xml", label: "XML", ext: "xml", mime: "application/xml;charset=utf-8", group: "Documents", kind: "text" },
  { id: "yml", label: "YAML", ext: "yml", mime: "text/yaml;charset=utf-8", group: "Documents", kind: "text" },
  { id: "rtf", label: "RTF", ext: "rtf", mime: "application/rtf", group: "Documents", kind: "text" },
  { id: "tex", label: "LaTeX", ext: "tex", mime: "application/x-tex", group: "Documents", kind: "text" },
  { id: "bbcode", label: "BBCode", ext: "bbcode", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "org", label: "Org-mode", ext: "org", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "rst", label: "reStructuredText", ext: "rst", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "adoc", label: "AsciiDoc", ext: "adoc", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "ini", label: "INI", ext: "ini", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "toml", label: "TOML", ext: "toml", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "log", label: "Journal (.log)", ext: "log", mime: "text/plain;charset=utf-8", group: "Documents", kind: "text" },
  { id: "svg", label: "SVG (texte)", ext: "svg", mime: "image/svg+xml", group: "Documents", kind: "text" },
  // Bureautique
  { id: "pdf", label: "PDF", ext: "pdf", mime: "application/pdf", group: "Bureautique", kind: "pdf" },
  { id: "docx", label: "Word (.docx)", ext: "docx", mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", group: "Bureautique", kind: "docx" },
  { id: "doc", label: "Word (.doc)", ext: "doc", mime: "application/msword", group: "Bureautique", kind: "text" },
  { id: "xls", label: "Excel (.xls)", ext: "xls", mime: "application/vnd.ms-excel", group: "Bureautique", kind: "text" },
  { id: "epub", label: "Livre (.epub)", ext: "epub", mime: "application/epub+zip", group: "Bureautique", kind: "epub" },
  // Code & données
  ...Object.entries(CODE_COMMENTS).map(
    ([id, comment]): ConvertFormat => ({
      id,
      label: id === "js" ? "JavaScript" : id === "ts" ? "TypeScript" : id === "py" ? "Python" : id === "cpp" ? "C++" : id === "cs" ? "C#" : id === "rb" ? "Ruby" : id === "rs" ? "Rust" : id === "kt" ? "Kotlin" : id === "ex" ? "Elixir" : id === "hs" ? "Haskell" : id === "sh" ? "Shell" : id === "ps1" ? "PowerShell" : id === "r" ? "R" : id === "pl" ? "Perl" : id === "go" ? "Go" : id === "php" ? "PHP" : id === "swift" ? "Swift" : id === "scala" ? "Scala" : id === "dart" ? "Dart" : id === "lua" ? "Lua" : id === "scss" ? "SCSS" : id === "css" ? "CSS" : id === "java" ? "Java" : id === "c" ? "C" : id === "jsx" ? "React JSX" : id === "tsx" ? "React TSX" : id === "graphql" ? "GraphQL" : id === "dockerfile" ? "Dockerfile" : id === "makefile" ? "Makefile" : id.toUpperCase(),
      ext: id === "dockerfile" ? "dockerfile" : id === "makefile" ? "mk" : id === "jsx" ? "jsx" : id === "tsx" ? "tsx" : id,
      mime: "text/plain;charset=utf-8",
      group: "Code & données",
      kind: "text",
      comment,
    }),
  ),
  // Images (uniquement depuis une image source)
  { id: "png", label: "Image PNG", ext: "png", mime: "image/png", group: "Images", kind: "image" },
  { id: "jpg", label: "Image JPEG", ext: "jpg", mime: "image/jpeg", group: "Images", kind: "image" },
  { id: "webp", label: "Image WebP", ext: "webp", mime: "image/webp", group: "Images", kind: "image" },
];

export function formatCount(): number {
  return CONVERT_FORMATS.length;
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function escapeXml(text: string): string {
  return escapeHtml(text).replace(/'/g, "&apos;");
}

function paragraphs(text: string): string[] {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);
}

function lines(text: string): string[] {
  return text.replace(/\r/g, "").split("\n");
}

function toBlob(content: string | Uint8Array | ArrayBuffer, mime: string): Blob {
  if (typeof content === "string") return new Blob([content], { type: mime });
  return new Blob([content as unknown as BlobPart], { type: mime });
}

function baseNameOf(filename: string): string {
  const clean = filename.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]+/g, "-").trim();
  return clean || "document";
}

export function safeFileName(filename: string): string {
  return filename.replace(/[\\/:*?"<>|]+/g, "-");
}

async function buildTextDocument(text: string, format: ConvertFormat, title: string): Promise<string> {
  const esc = escapeHtml(text);
  const paras = paragraphs(text);
  switch (format.id) {
    case "md":
      return text;
    case "html":
      return `<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<title>${escapedTitle(title)}</title>\n<style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;line-height:1.65;color:#1b2522}h1{font-size:1.5rem}p{margin:0 0 1rem}</style>\n</head>\n<body>\n<h1>${escapedTitle(title)}</h1>\n${paras.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("\n")}\n</body>\n</html>`;
    case "json":
      return JSON.stringify({ title, source: "PapillonWeb Client", exportedAt: new Date().toISOString(), content: text }, null, 2);
    case "csv": {
      const rows = lines(text).map((line, index) => `${index + 1},"${line.replace(/"/g, '""')}"`);
      return `ligne,texte\n${rows.join("\n")}`;
    }
    case "tsv": {
      const rows = lines(text).map((line, index) => `${index + 1}\t${line.replace(/\t/g, " ")}`);
      return `ligne\ttexte\n${rows.join("\n")}`;
    }
    case "xml":
      return `<?xml version="1.0" encoding="UTF-8"?>\n<document title="${escapeXml(title)}">\n${paras.map((p) => `  <paragraph>${escapeXml(p)}</paragraph>`).join("\n")}\n</document>`;
    case "yml": {
      const indented = lines(text).map((line) => `  ${line}`).join("\n");
      return `title: "${title.replace(/"/g, '\\"')}"\nsource: PapillonWeb\nexportedAt: ${new Date().toISOString()}\ncontent: |\n${indented}`;
    }
    case "rtf": {
      const body = text
        .replace(/\\/g, "\\\\")
        .replace(/\{/g, "\\{")
        .replace(/\}/g, "\\}")
        .replace(/\n/g, "\\par ");
      return `{\\rtf1\\ansi\\deff0{\\fonttbl{\\f0 Arial;}}\\fs24\\b ${title.replace(/[\\{}]/g, "")}\\b0\\par ${body}}`;
    }
    case "tex": {
      const body = text.replace(/\\/g, "\\textbackslash{}").replace(/[%$#&_{}]/g, (char) => `\\${char}`);
      return `\\documentclass[12pt]{article}\n\\usepackage[utf8]{inputenc}\n\\usepackage[T1]{fontenc}\n\\title{${title.replace(/[%$#&_{}]/g, "")}}\n\\date{}\n\\begin{document}\n\\maketitle\n${body}\n\\end{document}`;
    }
    case "bbcode":
      return `[b]${title}[/b]\n\n${paras.map((p) => `[p]${p}[/p]`).join("\n")}`;
    case "org":
      return `#+TITLE: ${title}\n#+AUTHOR: PapillonWeb\n\n${paras.map((p) => `* ${p}`).join("\n\n")}`;
    case "rst":
      return `${title}\n${"=".repeat(Math.max(title.length, 4))}\n\n${paras.join("\n\n")}`;
    case "adoc":
      return `= ${title}\n:lang: fr\n\n${paras.join("\n\n")}`;
    case "ini":
      return `[document]\ntitle=${title}\nexported=${new Date().toISOString()}\ntext=${text.replace(/\n/g, "\\n")}`;
    case "toml":
      return `title = "${title.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"\nexported = "${new Date().toISOString()}"\ncontent = """\n${text}\n"""`;
    case "log":
      return lines(text)
        .map((line, index) => `[${new Date().toISOString()}] [info] ${index + 1}: ${line}`)
        .join("\n");
    case "svg": {
      const maxLines = Math.min(lines(text).length, 60);
      const tspans = lines(text)
        .slice(0, maxLines)
        .map((line, index) => `<tspan x="24" dy="${index === 0 ? 0 : 20}">${escapeXml(line.slice(0, 110))}</tspan>`)
        .join("");
      const height = 70 + maxLines * 20;
      return `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="${height}" viewBox="0 0 900 ${height}"><rect width="100%" height="100%" fill="#ffffff"/><text x="24" y="34" font-family="Arial, sans-serif" font-size="18" font-weight="700" fill="#154338">${escapeXml(title)}</text><text x="24" y="64" font-family="Arial, sans-serif" font-size="13" fill="#1b2522">${tspans}</text></svg>`;
    }
    case "doc":
      return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>${escapedTitle(title)}</title></head><body><h1>${escapedTitle(title)}</h1>${paras.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`).join("")}</body></html>`;
    case "xls": {
      const rows = lines(text)
        .map((line, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(line)}</td></tr>`)
        .join("");
      return `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table border="1"><tr><th>#</th><th>${escapedTitle(title)}</th></tr>${rows}</table></body></html>`;
    }
    default:
      return text;
  }
}

function escapedTitle(title: string): string {
  return escapeHtml(title);
}

async function buildCodeDocument(text: string, format: ConvertFormat, title: string): Promise<string> {
  const marker = format.comment ?? "//";
  const bordered = marker === "/*";
  const header = bordered
    ? `/* ${title} — converti par PapillonWeb Client */`
    : lines(title).map((line) => `${marker} ${line} — converti par PapillonWeb Client`).join("\n");
  const body = lines(text)
    .map((line) => (line.trim() ? `${marker} ${line}` : marker))
    .join("\n");
  return `${header}\n\n${body}${bordered ? "\n/* fin du document */" : ""}\n`;
}

async function buildEpub(text: string, title: string): Promise<Uint8Array> {
  const id = `urn:papillonweb:${Date.now()}`;
  const xhtml = `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xml:lang="fr"><head><title>${escapeXml(title)}</title><meta charset="utf-8"/></head><body><h1>${escapeXml(title)}</h1>${paragraphs(text).map((p) => `<p>${escapeXml(p)}</p>`).join("")}</body></html>`;
  const opf = `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">${id}</dc:identifier><dc:title>${escapeXml(title)}</dc:title><dc:language>fr</dc:language><meta property="dcterms:modified">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</meta></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="content" href="content.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="content"/></spine></package>`;
  const nav = `<?xml version="1.0" encoding="UTF-8"?>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Sommaire</title></head><body><nav epub:type="toc"><ol><li><a href="content.xhtml">${escapeXml(title)}</a></li></ol></nav></body></html>`;
  const container = `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`;
  const zipped = zipSync({
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(container),
    "OEBPS/content.opf": strToU8(opf),
    "OEBPS/nav.xhtml": strToU8(nav),
    "OEBPS/content.xhtml": strToU8(xhtml),
  });
  return zipped;
}

export async function convertContent(input: {
  text: string;
  sourceName: string;
  format: ConvertFormat;
  isImage?: boolean;
  imageBlob?: Blob;
}): Promise<{ blob: Blob; filename: string }> {
  const { text, sourceName, format, isImage, imageBlob } = input;
  const base = baseNameOf(sourceName);
  const title = base;
  const filename = `${base}.${format.ext}`;

  if (format.kind === "image") {
    if (!isImage || !imageBlob) {
      throw new Error("Choisis une image comme fichier source pour convertir vers ce format.");
    }
    const bitmap = await createImageBitmap(imageBlob);
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Conversion d'image impossible dans ce navigateur.");
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, format.mime, 0.92));
    if (!blob) throw new Error("La conversion de l'image a échoué.");
    return { blob, filename };
  }

  if (!text.trim()) throw new Error("Ajoute du texte à convertir (ou choisis un fichier texte).");

  if (format.kind === "docx") {
    const { Document, Packer, Paragraph, TextRun } = await import("docx");
    const doc = new Document({
      sections: [
        {
          children: [
            new Paragraph({ children: [new TextRun({ text: title, bold: true, size: 34 })] }),
            ...paragraphs(text).flatMap((p) =>
              p.split("\n").map((line) => new Paragraph({ children: [new TextRun({ text: line, size: 22 })] })),
            ),
          ],
        },
      ],
    });
    const blob = await Packer.toBlob(doc);
    return { blob, filename };
  }

  if (format.kind === "pdf") {
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 48;
    let y = margin + 10;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(17);
    pdf.text(title.slice(0, 70), margin, y);
    y += 26;
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(11);
    const wrapped = pdf.splitTextToSize(text, pageWidth - margin * 2) as string[];
    for (const line of wrapped) {
      if (y > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
      pdf.text(line, margin, y);
      y += 16;
    }
    return { blob: pdf.output("blob"), filename };
  }

  if (format.kind === "epub") {
    const bytes = await buildEpub(text, title);
    return { blob: toBlob(bytes, format.mime), filename };
  }

  const content =
    format.group === "Code & données"
      ? await buildCodeDocument(text, format, title)
      : await buildTextDocument(text, format, title);
  return { blob: toBlob(content, format.mime), filename };
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "svg"]);

export async function extractSource(blob: Blob, filename: string): Promise<{ text: string; isImage: boolean }> {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (blob.type.startsWith("image/") || IMAGE_EXTENSIONS.has(ext)) {
    return { text: "", isImage: true };
  }
  if (ext === "docx" || blob.type.includes("wordprocessingml")) {
    try {
      const archive = unzipSync(new Uint8Array(await blob.arrayBuffer()));
      const docXml = archive["word/document.xml"];
      if (docXml) {
        const xml = new TextDecoder().decode(docXml);
        const withBreaks = xml
          .replace(/<\/w:p>/g, "\n")
          .replace(/<w:tab[^>]*\/>/g, "\t")
          .replace(/<[^>]+>/g, "");
        const decoded = withBreaks
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/&quot;/g, '"')
          .replace(/&apos;/g, "'")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (decoded) return { text: decoded, isImage: false };
      }
    } catch {
      // Archive illisible : on retombe sur une conversion texte vide.
    }
    return { text: "", isImage: false };
  }
  if (ext === "pdf" || blob.type === "application/pdf") {
    return { text: "", isImage: false };
  }
  try {
    const text = await blob.text();
    return { text, isImage: false };
  } catch {
    return { text: "", isImage: false };
  }
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
