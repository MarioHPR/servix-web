import {
  formatCurrency,
  formatDate,
  getServiceStatusLabel,
  type Service,
} from "../services/api";
import { formatCpfCnpj } from "./clientFields";

type DocumentKind = "ORDEM" | "ORCAMENTO";

const pageWidth = 210;
const pageHeight = 297;
const margin = 15;
const contentWidth = pageWidth - margin * 2;
const bottomMargin = 20;

export async function downloadServicePdf(service: Service, kind: DocumentKind): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const isBudget = kind === "ORCAMENTO";
  const prefix = isBudget ? "ORC" : "OS";
  const documentNumber = `${prefix}-${String(service.idServico).padStart(4, "0")}`;
  const documentTitle = isBudget ? "ORÇAMENTO DE SERVIÇO" : "REGISTRO DE ORDEM DE SERVIÇO";
  const date = isBudget ? service.dataOrcamento : service.dataOrdem;
  const doc = new jsPDF({ format: "a4", unit: "mm" });
  const logo = await loadLogo();
  let y = 16;

  doc.setProperties({
    title: `${documentTitle} ${documentNumber}`,
    subject: "Documento de serviço",
    author: "Mecânica dos Guri",
  });

  doc.addImage(logo, "PNG", margin, y, 52, 17);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(34, 39, 45);
  doc.text("Mecânica dos Guri", 75, y + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 107, 114);
  doc.text("Mecânica em geral · carros e caminhonetes", 75, y + 12);
  y += 24;
  doc.setDrawColor(215, 219, 223);
  doc.line(margin, y, pageWidth - margin, y);
  y += 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(34, 39, 45);
  doc.text(`${documentTitle} · ${documentNumber}`, pageWidth / 2, y, { align: "center" });
  y += 8;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(82, 88, 94);
  doc.text(`${isBudget ? "Emissão" : "Abertura"}: ${formatDate(date)}`, margin, y);
  doc.text(`Status: ${getServiceStatusLabel(service)}`, pageWidth - margin, y, { align: "right" });
  y += 5;
  if (isBudget) {
    doc.text("Validade: Não informada", margin, y);
    y += 5;
  }
  y += 4;

  drawInfoPanel("DADOS DO CLIENTE", [
    ["Nome", service.cliente?.nome],
    ["CPF/CNPJ", formatCpfCnpj(service.cliente?.cpfCnpj)],
    ["Celular", service.cliente?.celular],
    ["Endereço", formatAddress(service)],
  ]);
  drawInfoPanel("INFORMAÇÕES DO VEÍCULO", [
    ["Veículo", [service.veiculo?.marca, service.veiculo?.modelo].filter(Boolean).join(" ")],
    ["Placa", service.veiculo?.placa],
    ["Ano", [service.veiculo?.anoFabricacao, service.veiculo?.anoModelo].filter(Boolean).join(" / ")],
    ["Detalhes", [service.veiculo?.cor, service.veiculo?.combustivel].filter(Boolean).join(" · ")],
  ]);

  drawTable("PRODUTOS / PEÇAS", [
    { title: "ITEM", width: 13 },
    { title: "QTD.", width: 15 },
    { title: "DESCRIÇÃO", width: 78 },
    { title: "VALOR UNIT.", width: 34, align: "right" },
    { title: "VALOR TOTAL", width: 40, align: "right" },
  ], service.itensServico?.length
    ? service.itensServico.map((item, index) => [
        String(index + 1).padStart(2, "0"),
        String(item.quantidade),
        item.descricao,
        formatCurrency(Number(item.valorUnidade)),
        formatCurrency(Number(item.valorTotal)),
      ])
    : [["—", "—", "Nenhum produto ou peça informado", "—", "—"]]);

  const laborRows = getLaborRows(service);
  drawTable("SERVIÇOS / MÃO DE OBRA", [
    { title: "DESCRIÇÃO", width: 140 },
    { title: "VALOR", width: 40, align: "right" },
  ], laborRows.length
    ? laborRows
    : [["Nenhum serviço ou mão de obra informado", "—"]]);

  const productsTotal = (service.itensServico ?? []).reduce(
    (sum, item) => sum + Number(item.valorTotal || 0),
    0,
  );
  const laborTotal = Number(service.valorMaoDeObra || 0);
  const total = productsTotal + laborTotal;
  ensureSpace(23);
  doc.setDrawColor(42, 48, 54);
  doc.setLineWidth(0.5);
  doc.line(margin, y, pageWidth - margin, y);
  y += 8;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(34, 39, 45);
  doc.text(isBudget ? "TOTAL DO ORÇAMENTO" : "VALOR TOTAL DA ORDEM", margin, y);
  doc.setFontSize(17);
  doc.text(formatCurrency(total), pageWidth - margin, y + 1, { align: "right" });
  y += 7;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 107, 114);
  doc.text(
    `Produtos: ${formatCurrency(productsTotal)} · Serviços / mão de obra: ${formatCurrency(laborTotal)}`,
    margin,
    y,
  );
  y += 9;

  drawTextSection(
    isBudget ? "OBSERVAÇÕES E APROVAÇÃO" : "OBSERVAÇÕES",
    service.observacao || "Nenhuma observação informada.",
  );
  if (isBudget) {
    drawTextSection(
      "APROVAÇÃO",
      "A execução dos serviços depende da aprovação do cliente. Os valores e itens deste orçamento ficam registrados neste documento.",
    );
  }

  drawSignatures(service.cliente?.nome || "Cliente");
  addFooters();
  doc.save(`${isBudget ? "orcamento" : "ordem-de-servico"}-${service.idServico}.pdf`);

  function drawInfoPanel(title: string, entries: [string, string | null | undefined][]) {
    const columnWidth = (contentWidth - 12) / 2;
    const rowHeights = Array.from({ length: Math.ceil(entries.length / 2) }, (_, row) => {
      const rowEntries = entries.slice(row * 2, row * 2 + 2);
      return Math.max(...rowEntries.map(([, value]) =>
        Math.max(1, doc.splitTextToSize(value || "Não informado", columnWidth - 25).length),
      )) * 4.2 + 5;
    });
    const panelHeight = 12 + rowHeights.reduce((sum, height) => sum + height, 0);
    ensureSpace(panelHeight + 4);
    doc.setFillColor(247, 248, 249);
    doc.setDrawColor(224, 227, 230);
    doc.roundedRect(margin, y, contentWidth, panelHeight, 1.5, 1.5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(34, 39, 45);
    doc.text(title, pageWidth / 2, y + 6, { align: "center" });
    let panelY = y + 12;

    entries.forEach(([label, rawValue], index) => {
      const column = index % 2;
      const x = margin + 4 + column * (columnWidth + 4);
      const value = rawValue?.trim() || "Não informado";
      const lines = doc.splitTextToSize(value, columnWidth - 25);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7);
      doc.setTextColor(100, 107, 114);
      doc.text(`${label}:`, x, panelY);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(34, 39, 45);
      doc.text(lines, x + 24, panelY);
      if (column === 1 || index === entries.length - 1) {
        panelY += rowHeights[Math.floor(index / 2)];
      }
    });
    y += panelHeight + 5;
  }

  function drawTable(
    title: string,
    columns: { title: string; width: number; align?: "left" | "right" }[],
    rows: string[][],
  ) {
    drawSectionTitle(title);
    drawTableHeader();
    rows.forEach((row) => {
      const cellLines = columns.map((column, index) =>
        doc.splitTextToSize(row[index] || "—", column.width - 4),
      );
      const rowHeight = Math.max(8, ...cellLines.map((lines) => lines.length * 4 + 3));
      if (y + rowHeight > pageHeight - bottomMargin) {
        startContinuationPage();
        drawTableHeader();
      }
      let x = margin;
      cellLines.forEach((lines, index) => {
        const column = columns[index];
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(48, 54, 60);
        if (column.align === "right") {
          doc.text(lines, x + column.width - 2, y + 5, { align: "right" });
        } else {
          doc.text(lines, x + 2, y + 5);
        }
        x += column.width;
      });
      y += rowHeight;
      doc.setDrawColor(229, 232, 235);
      doc.line(margin, y, pageWidth - margin, y);
    });
    y += 7;

    function drawTableHeader() {
      doc.setFillColor(244, 246, 247);
      doc.rect(margin, y, contentWidth, 7, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6.5);
      doc.setTextColor(90, 97, 104);
      let x = margin;
      columns.forEach((column) => {
        const align = column.align === "right" ? "right" : "left";
        const textX = align === "right" ? x + column.width - 2 : x + 2;
        doc.text(column.title, textX, y + 4.7, { align });
        x += column.width;
      });
      y += 7;
    }
  }

  function drawSectionTitle(title: string) {
    ensureSpace(12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(34, 39, 45);
    doc.text(title, margin, y + 4);
    y += 7;
  }

  function drawTextSection(title: string, text: string) {
    drawSectionTitle(title);
    const lines = doc.splitTextToSize(text, contentWidth);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(83, 90, 97);
    lines.forEach((line: string) => {
      ensureSpace(5);
      doc.text(line, margin, y + 3);
      y += 4.5;
    });
    y += 5;
  }

  function drawSignatures(clientName: string) {
    ensureSpace(27);
    const signatureWidth = 78;
    const rightX = pageWidth - margin - signatureWidth;
    doc.setDrawColor(170, 175, 180);
    doc.line(margin, y + 12, margin + signatureWidth, y + 12);
    doc.line(rightX, y + 12, rightX + signatureWidth, y + 12);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(48, 54, 60);
    doc.text(clientName, margin + signatureWidth / 2, y + 17, { align: "center" });
    doc.text("Responsável técnico", rightX + signatureWidth / 2, y + 17, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(115, 121, 127);
    doc.text("Assinatura do cliente", margin + signatureWidth / 2, y + 21, { align: "center" });
    doc.text("Assinatura do responsável", rightX + signatureWidth / 2, y + 21, { align: "center" });
  }

  function ensureSpace(height: number) {
    if (y + height > pageHeight - bottomMargin) {
      startContinuationPage();
    }
  }

  function startContinuationPage() {
    doc.addPage();
    y = 18;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(100, 107, 114);
    doc.text(`${documentTitle} · ${documentNumber} · continuação`, margin, y);
    y += 8;
  }

  function addFooters() {
    const pageCount = doc.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      doc.setPage(page);
      doc.setDrawColor(220, 223, 226);
      doc.setLineWidth(0.2);
      doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7);
      doc.setTextColor(120, 126, 132);
      doc.text("Mecânica dos Guri · Documento informativo, não fiscal", margin, pageHeight - 8);
      doc.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 8, { align: "right" });
    }
  }
}

function getLaborRows(service: Service): string[][] {
  const costs = service.custosMaoDeObra ?? [];
  const knownTotal = costs.reduce((sum, cost) => sum + Number(cost.valor || 0), 0);
  const otherLabor = Math.max(0, Number(service.valorMaoDeObra || 0) - knownTotal);
  const rows = costs.map((cost) => [
    cost.observacao ? `${cost.servico} · ${cost.observacao}` : cost.servico,
    formatCurrency(Number(cost.valor)),
  ]);
  if (otherLabor > 0 || rows.length === 0 && Number(service.valorMaoDeObra || 0) > 0) {
    rows.push([
      "Mão de obra — execução do serviço",
      formatCurrency(otherLabor || Number(service.valorMaoDeObra)),
    ]);
  }
  return rows;
}

function formatAddress(service: Service): string {
  const client = service.cliente;
  return [
    [client?.rua, client?.numero].filter(Boolean).join(", "),
    client?.bairro,
    client?.cidade,
  ].filter(Boolean).join(" · ");
}

function loadLogo(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Não foi possível carregar o logo para o PDF."));
    image.src = "/assets/ad872.png";
  });
}
