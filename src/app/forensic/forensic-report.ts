import { formatBytes } from "@/lib/utils";
import type { ForensicResult } from "./forensic-types";

function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ─── Markdown Report ──────────────────────────────────────────────────────────

export function generateMarkdownReport(result: ForensicResult): string {
  const { basic, corruption, zipBomb, polyglot, entropyRegions, exif, pdfMeta, officeMeta, mediaMeta, stringsData, flags, privacyScore } = result;
  if (!basic) return "";

  const lines: string[] = [];
  lines.push(`# Relatório Forense — ${basic.name}`);
  lines.push(`> Gerado em ${new Date().toLocaleString("pt-BR")} (análise 100% local no navegador)\n`);

  lines.push("## 1. Identificação & Hashes");
  lines.push(`- **Nome:** ${basic.name}`);
  lines.push(`- **Tamanho:** ${formatBytes(basic.size)} (${basic.size.toLocaleString("pt-BR")} bytes)`);
  lines.push(`- **MIME declarado:** ${basic.type}`);
  lines.push(`- **Tipo detectado (magic bytes):** ${basic.signature.detectedType} (\`${basic.signature.magicBytes}\`)`);
  lines.push(`- **Correspondência MIME / Extensão:** ${basic.signature.match ? "MIME OK" : "MIME incompatível"} · ${basic.signature.extensionMatch ? "Extensão OK" : "Extensão incompatível"}`);
  lines.push(`- **Modificado em:** ${basic.lastModified.toLocaleString("pt-BR")}`);
  lines.push(`- **Entropia de Shannon:** ${basic.entropy.toFixed(3)} bits/byte`);
  lines.push(`- **MD5:** \`${basic.md5}\``);
  lines.push(`- **SHA-1:** \`${basic.sha1}\``);
  lines.push(`- **SHA-256:** \`${basic.sha256}\`\n`);

  lines.push("## 2. Resumo Forense & Privacidade");
  if (privacyScore !== undefined) lines.push(`- **Score de Privacidade:** ${privacyScore}/100`);
  if (corruption) lines.push(`- **Integridade Estrutural:** ${corruption.status} (${corruption.details.join("; ")})`);
  if (zipBomb) lines.push(`- **Zip Bomb:** ${zipBomb.severity} (${zipBomb.details.join("; ")})`);

  const activeFlags = (flags ?? []).filter((f) => f.active);
  lines.push(`\n### Indicadores Ativos (${activeFlags.length})`);
  if (activeFlags.length === 0) {
    lines.push("- Nenhum indicador suspeito ativo.");
  } else {
    for (const f of activeFlags) {
      lines.push(`- **[${f.severity.toUpperCase()}] ${f.label}:** ${f.description}`);
    }
  }

  if (polyglot && polyglot.indicators.length > 0) {
    lines.push("\n### Indicadores Polyglot / Executáveis Embutidos");
    for (const ind of polyglot.indicators) {
      lines.push(`- **${ind.label}** (offset \`0x${ind.offset.toString(16).toUpperCase()}\`): ${ind.detail}`);
    }
  }

  if (entropyRegions && entropyRegions.highEntropyRegions.length > 0) {
    lines.push("\n### Regiões de Alta Entropia (> 7.5)");
    for (const r of entropyRegions.highEntropyRegions) {
      lines.push(`- \`0x${r.offsetStart.toString(16).toUpperCase()} – 0x${r.offsetEnd.toString(16).toUpperCase()}\`: ${r.entropy.toFixed(3)} bits/byte`);
    }
  }

  const gps = exif?.gps ?? mediaMeta?.gps;
  if (gps) {
    lines.push("\n## 3. Localização GPS");
    lines.push(`- **Latitude:** ${gps.latitude.toFixed(6)}`);
    lines.push(`- **Longitude:** ${gps.longitude.toFixed(6)}`);
    if (gps.altitude !== undefined) lines.push(`- **Altitude:** ${gps.altitude.toFixed(1)}m`);
  }

  if (exif && Object.keys(exif).length > 0) {
    lines.push("\n## Metadados EXIF");
    if (exif.make || exif.model) lines.push(`- **Câmera:** ${[exif.make, exif.model].filter(Boolean).join(" ")}`);
    if (exif.lensModel) lines.push(`- **Lente:** ${exif.lensModel}`);
    if (exif.serialNumber) lines.push(`- **Nº de série:** ${exif.serialNumber}`);
    if (exif.dateTimeOriginal) lines.push(`- **Data original:** ${exif.dateTimeOriginal}`);
    if (exif.software) lines.push(`- **Software:** ${exif.software}`);
    if (exif.iccProfile) lines.push(`- **Perfil ICC:** ${exif.iccProfile}`);
  }

  if (pdfMeta) {
    lines.push("\n## Metadados PDF");
    if (pdfMeta.title) lines.push(`- **Título:** ${pdfMeta.title}`);
    if (pdfMeta.author) lines.push(`- **Autor:** ${pdfMeta.author}`);
    if (pdfMeta.creator) lines.push(`- **Criador:** ${pdfMeta.creator}`);
    if (pdfMeta.producer) lines.push(`- **Produtor:** ${pdfMeta.producer}`);
    if (pdfMeta.pageCount !== undefined) lines.push(`- **Páginas:** ${pdfMeta.pageCount}`);
    if (pdfMeta.version) lines.push(`- **Versão:** ${pdfMeta.version}`);
    if (pdfMeta.threats) {
      lines.push(`- **Conteúdo ativo:** JS=${pdfMeta.threats.javascript ? "Sim" : "Não"}, OpenAction=${pdfMeta.threats.openAction ? "Sim" : "Não"}, Launch=${pdfMeta.threats.launch ? "Sim" : "Não"}, Anexos=${pdfMeta.threats.embeddedFiles}, Revisões(%%EOF)=${pdfMeta.threats.incrementalUpdates}`);
    }
    if (pdfMeta.signatures && pdfMeta.signatures.count > 0) {
      lines.push(`\n### Assinaturas Digitais PDF (${pdfMeta.signatures.count})`);
      for (const sig of pdfMeta.signatures.signatures) {
        const who = sig.signerCert?.subject.CN ?? sig.pdfName ?? "Signatário desconhecido";
        const kindLabel = sig.kind === "doc_timestamp" ? "Carimbo de Tempo (DocTimeStamp)" : "Assinatura Digital";
        lines.push(`- **#${sig.index} — ${kindLabel} (${who})**`);
        lines.push(`  - Status: \`${sig.status}\` · Digest: ${sig.digestValid === true ? "OK" : sig.digestValid === false ? "FALHOU" : "N/A"} · Criptografia: ${sig.cryptoValid === true ? "OK" : sig.cryptoValid === false ? "FALHOU" : "N/A"}`);
        if (sig.subFilter) lines.push(`  - SubFilter: \`${sig.subFilter}\`${sig.digestAlgo ? ` · Hash: ${sig.digestAlgo}` : ""}${sig.signatureAlgo ? ` · Algoritmo: ${sig.signatureAlgo}` : ""}`);
        lines.push(`  - ByteRange: \`[${sig.byteRange.join(", ")}]\` (${sig.coversWholeDocument ? "cobre 100% do arquivo" : `${sig.bytesAfterSignature} bytes após assinatura`})`);
        if (sig.signerCert) {
          lines.push(`  - Emissor: ${sig.signerCert.issuerSummary}`);
          lines.push(`  - Validade do certificado: ${sig.signerCert.notBefore ?? "?"} → ${sig.signerCert.notAfter ?? "?"}`);
          lines.push(`  - SHA-256 do certificado: \`${sig.signerCert.sha256Fingerprint}\``);
          if (sig.signerCert.icpBrasil?.cpf) lines.push(`  - ICP-Brasil CPF: ${sig.signerCert.icpBrasil.cpf}`);
          if (sig.signerCert.icpBrasil?.cnpj) lines.push(`  - ICP-Brasil CNPJ: ${sig.signerCert.icpBrasil.cnpj}`);
        }
        if (sig.timestamp?.genTime) lines.push(`  - Carimbo TSA: ${sig.timestamp.genTime}${sig.timestamp.tsaName ? ` (${sig.timestamp.tsaName})` : ""}`);
        if (sig.reason) lines.push(`  - Motivo: ${sig.reason}`);
        if (sig.location) lines.push(`  - Local: ${sig.location}`);
      }
    }
  }

  if (officeMeta && Object.values(officeMeta).some((v) => v !== undefined)) {
    lines.push("\n## Metadados Office");
    for (const [k, v] of Object.entries(officeMeta)) {
      if (v !== undefined) lines.push(`- **${k}:** ${v}`);
    }
  }

  if (mediaMeta) {
    lines.push("\n## Metadados de Mídia");
    if (mediaMeta.container) lines.push(`- **Container:** ${mediaMeta.container}`);
    if (mediaMeta.duration) lines.push(`- **Duração:** ${mediaMeta.duration}s`);
    if (mediaMeta.encoder) lines.push(`- **Encoder:** ${mediaMeta.encoder}`);
    if (mediaMeta.creationDate) lines.push(`- **Criação:** ${mediaMeta.creationDate}`);
  }

  if (stringsData) {
    const { iocs } = stringsData;
    const totalIocs = iocs.urls.length + iocs.emails.length + iocs.ips.length + iocs.paths.length + iocs.domains.length;
    if (totalIocs > 0) {
      lines.push(`\n## IOCs Extraídos (${totalIocs})`);
      if (iocs.urls.length) lines.push(`- **URLs:** ${iocs.urls.slice(0, 20).join(", ")}`);
      if (iocs.emails.length) lines.push(`- **E-mails:** ${iocs.emails.slice(0, 20).join(", ")}`);
      if (iocs.ips.length) lines.push(`- **IPs:** ${iocs.ips.slice(0, 20).join(", ")}`);
      if (iocs.paths.length) lines.push(`- **Caminhos:** ${iocs.paths.slice(0, 20).join(", ")}`);
    }
  }

  return lines.join("\n");
}

// ─── Printable HTML Report ────────────────────────────────────────────────────

export function generateHtmlReport(result: ForensicResult): string {
  const { basic, corruption, flags = [], privacyScore = 0, exif, pdfMeta, officeMeta, mediaMeta, stringsData, polyglot } = result;
  if (!basic) return "";

  const activeFlags = flags.filter((f) => f.active);
  const gps = exif?.gps ?? mediaMeta?.gps;

  const row = (label: string, val?: string | number | null) =>
    val === undefined || val === null || val === ""
      ? ""
      : `<tr><th>${escHtml(label)}</th><td>${escHtml(String(val))}</td></tr>`;

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<title>Relatório Forense — ${escHtml(basic.name)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #111; max-width: 860px; margin: 32px auto; padding: 0 20px; line-height: 1.5; }
  h1 { font-size: 22px; margin-bottom: 4px; }
  h2 { font-size: 15px; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 1px solid #ddd; padding-bottom: 4px; margin-top: 24px; color: #333; }
  .meta { color: #666; font-size: 12px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px; }
  th, td { text-align: left; padding: 6px 8px; border-bottom: 1px solid #eee; vertical-align: top; }
  th { width: 200px; color: #555; font-weight: 600; }
  td { word-break: break-all; }
  .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12px; }
  .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; }
  .danger { background: #fee2e2; color: #b91c1c; }
  .warning { background: #fef3c7; color: #92400e; }
  .info { background: #dbeafe; color: #1d4ed8; }
  .ok { background: #dcfce7; color: #15803d; }
  ul { padding-left: 18px; font-size: 13px; }
  @media print { body { margin: 0; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:16px;">
    <button onclick="window.print()" style="padding:6px 14px;cursor:pointer;border:1px solid #ccc;border-radius:6px;background:#fff;">Imprimir / Salvar PDF</button>
  </div>
  <h1>Relatório Forense — ${escHtml(basic.name)}</h1>
  <p class="meta">Gerado em ${escHtml(new Date().toLocaleString("pt-BR"))} · Score de Privacidade: <strong>${privacyScore}/100</strong></p>

  <h2>Identificação & Hashes</h2>
  <table>
    ${row("Nome", basic.name)}
    ${row("Tamanho", `${formatBytes(basic.size)} (${basic.size.toLocaleString("pt-BR")} bytes)`)}
    ${row("MIME declarado", basic.type)}
    ${row("Tipo detectado", basic.signature.detectedType)}
    ${row("Magic bytes", basic.signature.magicBytes)}
    ${row("Entropia de Shannon", `${basic.entropy.toFixed(3)} bits/byte`)}
    ${row("Modificado em", basic.lastModified.toLocaleString("pt-BR"))}
    <tr><th>MD5</th><td class="mono">${escHtml(basic.md5)}</td></tr>
    <tr><th>SHA-1</th><td class="mono">${escHtml(basic.sha1)}</td></tr>
    <tr><th>SHA-256</th><td class="mono">${escHtml(basic.sha256)}</td></tr>
  </table>

  <h2>Indicadores Forenses (${activeFlags.length} ativos)</h2>
  ${
    activeFlags.length === 0
      ? `<p><span class="badge ok">Nenhum indicador suspeito ativo</span></p>`
      : `<ul>${activeFlags.map((f) => `<li><span class="badge ${f.severity}">${escHtml(f.severity)}</span> <strong>${escHtml(f.label)}</strong> — ${escHtml(f.description)}</li>`).join("")}</ul>`
  }

  ${
    corruption
      ? `<h2>Integridade Estrutural</h2><p><strong>Status:</strong> ${escHtml(corruption.status)}</p><ul>${corruption.details.map((d) => `<li>${escHtml(d)}</li>`).join("")}</ul>`
      : ""
  }

  ${
    polyglot && polyglot.indicators.length > 0
      ? `<h2>Polyglot / Executáveis Embutidos</h2><ul>${polyglot.indicators.map((i) => `<li><strong>${escHtml(i.label)}</strong> (offset <span class="mono">0x${i.offset.toString(16).toUpperCase()}</span>): ${escHtml(i.detail)}</li>`).join("")}</ul>`
      : ""
  }

  ${
    gps
      ? `<h2>Localização GPS</h2><table>${row("Latitude", gps.latitude.toFixed(6))}${row("Longitude", gps.longitude.toFixed(6))}${gps.altitude !== undefined ? row("Altitude", `${gps.altitude.toFixed(1)}m`) : ""}</table>`
      : ""
  }

  ${
    exif && Object.values(exif).some(Boolean)
      ? `<h2>EXIF</h2><table>${row("Câmera", [exif.make, exif.model].filter(Boolean).join(" "))}${row("Lente", exif.lensModel)}${row("Nº de série", exif.serialNumber)}${row("Data original", exif.dateTimeOriginal)}${row("Software", exif.software)}${row("Perfil ICC", exif.iccProfile)}</table>`
      : ""
  }

  ${
    pdfMeta
      ? `<h2>PDF</h2><table>${row("Título", pdfMeta.title)}${row("Autor", pdfMeta.author)}${row("Criador", pdfMeta.creator)}${row("Produtor", pdfMeta.producer)}${row("Páginas", pdfMeta.pageCount)}${row("Versão", pdfMeta.version)}${pdfMeta.threats ? row("Revisões (%%EOF)", pdfMeta.threats.incrementalUpdates) : ""}${pdfMeta.signatures ? row("Assinaturas digitais", pdfMeta.signatures.count) : ""}</table>`
      : ""
  }

  ${
    pdfMeta?.signatures && pdfMeta.signatures.count > 0
      ? `<h2>Assinaturas Digitais PDF (${pdfMeta.signatures.count})</h2>${pdfMeta.signatures.signatures
          .map((sig) => {
            const badgeClass =
              sig.status === "valid"
                ? "ok"
                : sig.status === "valid_with_warnings"
                  ? "warning"
                  : sig.status === "tampered" || sig.status === "invalid"
                    ? "danger"
                    : "info";
            const who = sig.signerCert?.subject.CN ?? sig.pdfName ?? "Signatário desconhecido";
            return `<table>
              <tr><th>Assinatura #${sig.index}</th><td><strong>${escHtml(who)}</strong> <span class="badge ${badgeClass}">${escHtml(sig.status)}</span></td></tr>
              ${row("SubFilter / Hash", [sig.subFilter, sig.digestAlgo, sig.signatureAlgo].filter(Boolean).join(" · "))}
              ${row("ByteRange", `[${sig.byteRange.join(", ")}] — ${sig.coversWholeDocument ? "cobre 100% do arquivo" : `${sig.bytesAfterSignature} bytes após assinatura`}`)}
              ${row("Emissor", sig.signerCert?.issuerSummary)}
              ${row("Validade cert.", sig.signerCert ? `${sig.signerCert.notBefore ?? "?"} → ${sig.signerCert.notAfter ?? "?"}` : undefined)}
              ${sig.signerCert ? `<tr><th>SHA-256 Cert.</th><td class="mono">${escHtml(sig.signerCert.sha256Fingerprint)}</td></tr>` : ""}
              ${row("ICP-Brasil CPF", sig.signerCert?.icpBrasil?.cpf)}
              ${row("ICP-Brasil CNPJ", sig.signerCert?.icpBrasil?.cnpj)}
              ${row("Carimbo TSA", sig.timestamp?.genTime ? `${sig.timestamp.genTime}${sig.timestamp.tsaName ? ` (${sig.timestamp.tsaName})` : ""}` : undefined)}
              ${row("Motivo", sig.reason)}
              ${row("Local", sig.location)}
            </table>`;
          })
          .join("")}`
      : ""
  }

  ${
    officeMeta && Object.values(officeMeta).some((v) => v !== undefined)
      ? `<h2>Documento Office</h2><table>${row("Título", officeMeta.title)}${row("Criador", officeMeta.creator)}${row("Último editor", officeMeta.lastModifiedBy)}${row("Aplicação", officeMeta.application)}${row("Empresa", officeMeta.company)}${row("Criado em", officeMeta.created)}${row("Modificado em", officeMeta.modified)}</table>`
      : ""
  }

  ${
    stringsData && (stringsData.iocs.urls.length + stringsData.iocs.emails.length + stringsData.iocs.ips.length > 0)
      ? `<h2>IOCs Extraídos</h2><table>
          ${stringsData.iocs.urls.length ? row("URLs", stringsData.iocs.urls.slice(0, 20).join(", ")) : ""}
          ${stringsData.iocs.emails.length ? row("E-mails", stringsData.iocs.emails.slice(0, 20).join(", ")) : ""}
          ${stringsData.iocs.ips.length ? row("IPs", stringsData.iocs.ips.slice(0, 20).join(", ")) : ""}
          ${stringsData.iocs.paths.length ? row("Caminhos", stringsData.iocs.paths.slice(0, 20).join(", ")) : ""}
        </table>`
      : ""
  }
</body>
</html>`;
}
