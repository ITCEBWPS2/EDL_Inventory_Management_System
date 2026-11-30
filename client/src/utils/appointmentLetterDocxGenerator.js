/**
 * appointmentLetterDocxGenerator.js
 * Generates a formal English Inventory Survey Appointment Letter (.docx)
 * for a SINGLE location, adhering precisely to the WPS-II reference template.
 */

import {
  Document,
  Paragraph,
  Table,
  TableRow,
  TableCell,
  TextRun,
  AlignmentType,
  WidthType,
  BorderStyle,
  Packer,
  VerticalAlign,
  convertInchesToTwip,
  Footer,
} from 'docx';

import {
  DEFAULT_SENDER_ADDRESS,
  DEFAULT_SENDER_NAME,
  DEFAULT_SENDER_DESIGNATION,
  DEFAULT_SENDER_BRANCH,
  DEFAULT_FOOTER_TEXT,
  MEMBER_PARTICIPATION_NOTE,
  formatOrdinalDate,
} from '../config/appointmentLetterConfig.js';

// ─── Constants ──────────────────────────────────────────────────────────────

const FONT = 'Times New Roman';
const FONT_SIZE = 24;      // 12pt in half-points
const FONT_SIZE_SM = 16;   // 8pt in half-points
const COLOR_BLACK = '000000';

// ─── Helpers ────────────────────────────────────────────────────────────────

function run(text, opts = {}) {
  return new TextRun({ text, font: FONT, size: FONT_SIZE, color: COLOR_BLACK, ...opts });
}

function para(children, opts = {}) {
  return new Paragraph({
    children,
    alignment: AlignmentType.LEFT,
    spacing: { after: 100, line: 260 },
    ...opts,
  });
}

function emptyPara(linesBefore = 0, linesAfter = 1) {
  return new Paragraph({
    children: [new TextRun({ text: '', font: FONT, size: FONT_SIZE })],
    spacing: { before: linesBefore * 200, after: linesAfter * 200 },
  });
}

function lightBorder() {
  return { style: BorderStyle.SINGLE, size: 4, color: 'B0B0B0' };
}

function tableGridBorders() {
  return {
    top: lightBorder(),
    bottom: lightBorder(),
    left: lightBorder(),
    right: lightBorder(),
    insideHorizontal: lightBorder(),
    insideVertical: lightBorder(),
  };
}

// ─── Document Construction ──────────────────────────────────────────────────

export function buildAppointmentLetterDocument({
  year = new Date().getFullYear(),
  locationName = '',
  members = [],
  receiverTitle = '',
  receiverName = '',
  receiverPosition = '',
  letterDate = '',
  myNo = '',
  deadline = '',
  senderName = DEFAULT_SENDER_NAME,
  senderAddress = DEFAULT_SENDER_ADDRESS,
  instructions = [],
  copies = [],
  footerText = DEFAULT_FOOTER_TEXT,
}) {
  const dateStr = formatOrdinalDate(letterDate) || formatOrdinalDate(new Date());
  const refNo = myNo || `Director/WPS II/CE (Commercial)/Annual Stock Survey/${year}`;
  const fullReceiverName = [receiverTitle, receiverName].filter(Boolean).join(' ');

  const addressLines = (senderAddress && senderAddress.length > 0)
    ? senderAddress
    : DEFAULT_SENDER_ADDRESS;

  const sName = senderName || DEFAULT_SENDER_NAME;
  const footer = footerText || DEFAULT_FOOTER_TEXT;

  // ── Members Table (single location, 2 columns) ──────────────────────────
  const memberParagraphs = members.map((m, i) => {
    const chairLabel = i === 0 ? ' (Chairman)' : '';
    const mName = m?.name || '—';
    const mDesig = m?.designation || '—';
    return new Paragraph({
      children: [run(`${mName} - ${mDesig}${chairLabel}`)],
      spacing: { after: 60, line: 240 },
    });
  });

  const membersTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: tableGridBorders(),
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: 35, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: {
              top: convertInchesToTwip(0.08),
              bottom: convertInchesToTwip(0.08),
              left: convertInchesToTwip(0.12),
              right: convertInchesToTwip(0.12),
            },
            children: [
              para([run(locationName || '—', { bold: true })], { spacing: { after: 0 } }),
            ],
          }),
          new TableCell({
            width: { size: 65, type: WidthType.PERCENTAGE },
            verticalAlign: VerticalAlign.CENTER,
            margins: {
              top: convertInchesToTwip(0.08),
              bottom: convertInchesToTwip(0.08),
              left: convertInchesToTwip(0.12),
              right: convertInchesToTwip(0.12),
            },
            children: memberParagraphs,
          }),
        ],
      }),
    ],
  });

  // ── Copies Processing (numbered list with unnumbered note under members) ──
  let copyIndex = 1;
  const copyParagraphs = [];

  copies.forEach(rawLine => {
    const line = (typeof rawLine === 'string' ? rawLine : rawLine?.text || '').trim();
    if (!line) return;

    // Check if this line is the member participation note sentence
    const isNote = line === MEMBER_PARTICIPATION_NOTE ||
      line.startsWith('As you have been appointed as a member of the survey board');

    if (isNote) {
      copyParagraphs.push(
        new Paragraph({
          children: [run(line, { italics: true })],
          indent: { left: convertInchesToTwip(0.4) },
          spacing: { after: 40, line: 240 },
          alignment: AlignmentType.BOTH,
        })
      );
    } else {
      const numLabel = `${String(copyIndex).padStart(2, '0')}. `;
      copyIndex += 1;
      copyParagraphs.push(
        new Paragraph({
          children: [
            run(numLabel, { bold: true }),
            run(line),
          ],
          indent: { left: convertInchesToTwip(0.35), hanging: convertInchesToTwip(0.35) },
          spacing: { after: 40, line: 240 },
          alignment: AlignmentType.BOTH,
        })
      );
    }
  });

  // ── Document Definition ──────────────────────────────────────────────────
  return new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: FONT_SIZE, color: COLOR_BLACK },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            // A4 portrait dimensions
            size: {
              width: convertInchesToTwip(8.27),
              height: convertInchesToTwip(11.69),
            },
            margin: {
              top: convertInchesToTwip(0.75),      // 1080 twips
              right: convertInchesToTwip(0.7),     // 1008 twips
              bottom: convertInchesToTwip(0.5),    // 720 twips
              left: convertInchesToTwip(0.9),      // 1296 twips
              footer: convertInchesToTwip(0.3),    // 432 twips
            },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: footer, font: FONT, size: FONT_SIZE_SM, color: '444444' }),
                ],
                alignment: AlignmentType.CENTER,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC', space: 2 },
                },
              }),
            ],
          }),
        },
        children: [
          // 1. SENDER ADDRESS (left aligned, plain text)
          ...addressLines.map(line =>
            para([run(line)], { spacing: { after: 20, line: 240 } })
          ),

          // Blank line
          emptyPara(0, 0),

          // 2. DATE
          para([
            run('Date : '),
            run(dateStr),
          ], { spacing: { after: 40 } }),

          // 3. MY NO
          para([
            run('My No: '),
            run(refNo),
          ], { spacing: { after: 40 } }),

          // Blank line
          emptyPara(0, 0),

          // 4. RECEIVER (2 lines, left aligned)
          para([run(fullReceiverName || '')], { spacing: { after: 20 } }),
          para([run(receiverPosition || '')], { spacing: { after: 40 } }),

          // Blank line
          emptyPara(0, 0),

          // 5. SUBJECT (bold + underlined)
          para([
            run(`Inventory Survey of Units under Western Province South II - Year ${year}`, {
              bold: true,
              underline: { type: 'single' },
            }),
          ], { spacing: { after: 140 } }),

          // 6. BODY PARAGRAPHS
          para([
            run("As specified in General Manager's Circular No. 2023/GM/47/FM, Accounts Circular No. 620, arrangements have been made to carry out the survey of inventory items / office items and equipment of the units under Western Province South II."),
          ], { spacing: { after: 120, line: 260 }, alignment: AlignmentType.BOTH }),

          para([
            run('Accordingly, you are hereby kindly informed that you have been appointed as the Chairman of the Inventory Survey Board for the following unit.'),
          ], { spacing: { after: 120, line: 260 }, alignment: AlignmentType.BOTH }),

          para([
            run('Further, the other members of the Inventory Survey Board are as follows.'),
          ], { spacing: { after: 100, line: 260 }, alignment: AlignmentType.BOTH }),

          // 7. MEMBERS TABLE (2 columns)
          membersTable,

          emptyPara(0, 0),

          // 8. FIXED POST-TABLE PARAGRAPHS & INSTRUCTIONS
          para([
            run('Further, you are informed that the membership of the survey board will not be changed while this survey work is being carried out.'),
          ], { spacing: { after: 120, line: 260 }, alignment: AlignmentType.BOTH }),

          para([
            run('You are kindly requested to carry out the relevant survey work in accordance with the following instructions.'),
          ], { spacing: { after: 80, line: 260 }, alignment: AlignmentType.BOTH }),

          // NUMBERED INSTRUCTIONS
          ...instructions.map((text, i) =>
            new Paragraph({
              children: [
                run(`${i + 1}. `, { bold: true }),
                run(text),
              ],
              indent: { left: convertInchesToTwip(0.35), hanging: convertInchesToTwip(0.35) },
              spacing: { after: 60, line: 250 },
              alignment: AlignmentType.BOTH,
            })
          ),

          // 9. SENDER SIGNATURE (4 blank lines of space above, all 3 lines bold, keepWithNext)
          emptyPara(0, 0),
          emptyPara(0, 0),
          emptyPara(0, 0),
          emptyPara(0, 0),

          para([run(sName, { bold: true })], { spacing: { after: 20 }, keepWithNext: true }),
          para([run(DEFAULT_SENDER_DESIGNATION, { bold: true })], { spacing: { after: 20 }, keepWithNext: true }),
          para([run(DEFAULT_SENDER_BRANCH, { bold: true })], { spacing: { after: 60 }, keepWithNext: true }),

          emptyPara(0, 0),

          // 10. COPIES
          para([run('Copies :')], { spacing: { after: 60 }, keepWithNext: true }),
          ...copyParagraphs,
        ],
      },
    ],
  });
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Generate and trigger download of .docx appointment letter for a single location.
 */
export async function generateAppointmentLetterDocx(opts) {
  const doc = buildAppointmentLetterDocument(opts);
  const blob = await Packer.toBlob(doc);
  const safeLocation = (opts.locationName || 'Location').replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_');
  const filename = `Appointment-Letter_${safeLocation}_${opts.year || new Date().getFullYear()}.docx`;

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

/**
 * Generate blob only (for previews or printing).
 */
export async function generateAppointmentLetterBlob(opts) {
  const doc = buildAppointmentLetterDocument(opts);
  return await Packer.toBlob(doc);
}
