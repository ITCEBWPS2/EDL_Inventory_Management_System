/**
 * AppointmentLetterModal.jsx
 * Modal for editing and generating an Inventory Survey Appointment Letter
 * for a SINGLE location, following the official EDL WPS-II template.
 *
 * Mounted via React Portal (createPortal) into document.body to prevent stacking context
 * issues with AppShell's sidebar (z-50) and sticky header (z-30).
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, FileText, Loader2, AlertCircle, Printer, Plus, Trash2 } from 'lucide-react';
import {
  generateAppointmentLetterDocx,
} from '../../utils/appointmentLetterDocxGenerator';
import {
  DEFAULT_SENDER_ADDRESS,
  DEFAULT_SENDER_NAME,
  DEFAULT_SENDER_DESIGNATION,
  DEFAULT_SENDER_BRANCH,
  DEFAULT_FOOTER_TEXT,
  TITLE_OPTIONS,
  MEMBER_PARTICIPATION_NOTE,
  formatOrdinalDate,
  defaultDeadlineISO,
  buildDefaultInstructions,
  buildDefaultCopies,
} from '../../config/appointmentLetterConfig';

// ─── Sub-components ───────────────────────────────────────────────────────────

function FieldLabel({ children, required }) {
  return (
    <label className="block text-[11px] font-bold text-[#5a1230] uppercase tracking-wider mb-0.5">
      {children}{required && <span className="text-red-500 ml-0.5">*</span>}
    </label>
  );
}

function TextInput({ value, onChange, placeholder, className = '' }) {
  return (
    <input
      type="text"
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      className={`w-full h-7 px-2 text-[11px] bg-white border border-[#eee6e1] rounded-lg focus:outline-none focus:border-[#5a1230] text-[#280818] placeholder-[#b0a0a8] transition-colors ${className}`}
    />
  );
}

function SectionCard({ title, children, count }) {
  return (
    <div className="bg-white rounded-xl border border-[#eee6e1] p-3.5 space-y-2.5">
      <div className="flex items-center justify-between pb-1 border-b border-[#eee6e1]">
        <h3 className="text-[11px] font-bold text-[#5a1230] uppercase tracking-wide">{title}</h3>
        {count !== undefined && <span className="text-[10px] text-[#b0a0a8] font-mono">{count}</span>}
      </div>
      {children}
    </div>
  );
}

// ─── Main Modal ───────────────────────────────────────────────────────────────

export function AppointmentLetterModal({ open, onClose, year, location }) {
  // Letter header fields
  const [senderAddress, setSenderAddress] = useState(DEFAULT_SENDER_ADDRESS.join('\n'));
  const [letterDate, setLetterDate] = useState('');
  const [myNo, setMyNo] = useState('');
  const [receiverTitle, setReceiverTitle] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPosition, setReceiverPosition] = useState('');
  const [deadline, setDeadline] = useState('');
  const [senderName, setSenderName] = useState(DEFAULT_SENDER_NAME);
  const [footerText, setFooterText] = useState(DEFAULT_FOOTER_TEXT);

  // Members (single location)
  const [members, setMembers] = useState([
    { name: '', designation: '' },
    { name: '', designation: '' },
    { name: '', designation: '' },
  ]);

  // Instructions (editable list)
  const [instructions, setInstructions] = useState([]);

  // Copies (editable list)
  const [copies, setCopies] = useState([]);

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState(null);

  const printFrameRef = useRef(null);
  const isBackdropMouseDownRef = useRef(false);
  const locationName = location?.unit_name || location?.name || '';

  // Body scroll lock & Escape key listener
  useEffect(() => {
    if (!open) return;

    const originalOverflow = document.body.style.overflow;
    const originalPaddingRight = document.body.style.paddingRight;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;

    document.body.style.overflow = 'hidden';
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`;
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      document.body.style.paddingRight = originalPaddingRight;
    };
  }, [open, onClose]);

  // Reset state when modal opens
  useEffect(() => {
    if (open && location) {
      const rawMembers = location.team?.members || [];
      const m = [0, 1, 2].map(i => ({
        name: rawMembers[i]?.name || '',
        designation: rawMembers[i]?.designation || '',
      }));
      setMembers(m);

      setReceiverTitle('');
      setReceiverName(m[0]?.name || '');
      setReceiverPosition(m[0]?.designation || '');
      setLetterDate(formatOrdinalDate(new Date()));
      setMyNo(`Director/WPS II/CE (Commercial)/Annual Stock Survey/${year}`);
      const dl = defaultDeadlineISO();
      setDeadline(dl);
      setSenderName(DEFAULT_SENDER_NAME);
      setSenderAddress(DEFAULT_SENDER_ADDRESS.join('\n'));
      setFooterText(DEFAULT_FOOTER_TEXT);
      setInstructions(buildDefaultInstructions(dl));
      setCopies(buildDefaultCopies(locationName, m));
      setError(null);
    }
  }, [open, location, year]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-update instruction 4 when deadline changes if user hasn't heavily modified it
  const handleDeadlineChange = (val) => {
    setDeadline(val);
    setInstructions(prev => {
      if (prev.length >= 4 && prev[3].startsWith('A report on the condition of those inventory items')) {
        const updated = [...prev];
        updated[3] = `A report on the condition of those inventory items should be prepared and forwarded to the Director (WPS II) Branch on or before ${val || '____________'}.`;
        return updated;
      }
      return prev;
    });
  };

  const updateMember = useCallback((idx, field, value) => {
    setMembers(prev => prev.map((m, i) => i === idx ? { ...m, [field]: value } : m));
  }, []);

  const updateInstruction = useCallback((idx, value) => {
    setInstructions(prev => prev.map((item, i) => i === idx ? value : item));
  }, []);

  const updateCopy = useCallback((idx, value) => {
    setCopies(prev => prev.map((item, i) => i === idx ? value : item));
  }, []);

  const getOpts = () => ({
    year,
    locationName,
    members,
    receiverTitle: receiverTitle.trim(),
    receiverName: receiverName.trim(),
    receiverPosition: receiverPosition.trim(),
    letterDate: letterDate.trim(),
    myNo: myNo.trim(),
    deadline: deadline.trim(),
    senderName: senderName.trim(),
    senderAddress: senderAddress.split('\n').map(l => l.trim()).filter(Boolean),
    instructions,
    copies,
    footerText: footerText.trim(),
  });

  const handleGenerate = async () => {
    if (!receiverName.trim()) { setError('Receiver name is required.'); return; }
    setError(null);
    setGenerating(true);
    try {
      await generateAppointmentLetterDocx(getOpts());
    } catch (err) {
      console.error('Letter generation error:', err);
      setError('Failed to generate the document. Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  // Safe backdrop click handlers (prevents accidental close when selecting text)
  const handleBackdropMouseDown = (e) => {
    isBackdropMouseDownRef.current = (e.target === e.currentTarget);
  };

  const handleBackdropMouseUp = (e) => {
    if (e.target !== e.currentTarget) {
      isBackdropMouseDownRef.current = false;
    }
  };

  const handleBackdropClick = (e) => {
    if (isBackdropMouseDownRef.current && e.target === e.currentTarget) {
      onClose();
    }
    isBackdropMouseDownRef.current = false;
  };

  // Browser print / Save as PDF using dedicated hidden iframe
  const handlePrint = () => {
    if (!receiverName.trim()) { setError('Receiver name is required.'); return; }
    setError(null);

    const opts = getOpts();
    const addressLines = opts.senderAddress.length > 0 ? opts.senderAddress : DEFAULT_SENDER_ADDRESS;
    const fullReceiver = [opts.receiverTitle, opts.receiverName].filter(Boolean).join(' ');

    let copyNum = 1;
    const copiesHtml = opts.copies.map(line => {
      const trimmed = (line || '').trim();
      if (!trimmed) return '';
      const isNote = trimmed === MEMBER_PARTICIPATION_NOTE ||
        trimmed.startsWith('As you have been appointed as a member of the survey board');
      if (isNote) {
        return `<div class="copy-note">${trimmed}</div>`;
      }
      const num = String(copyNum++).padStart(2, '0');
      return `<div class="copy-row"><span class="copy-num">${num}.</span><span class="copy-text">${trimmed}</span></div>`;
    }).join('');

    const instructionsHtml = opts.instructions.map((text, i) =>
      `<div class="instr-row"><span class="instr-num">${i + 1}.</span><span class="instr-text">${text}</span></div>`
    ).join('');

    const membersHtml = opts.members.map((m, i) =>
      `<div>${m.name || '—'} - ${m.designation || '—'}${i === 0 ? ' (Chairman)' : ''}</div>`
    ).join('');

    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <title>Appointment-Letter_${locationName}_${year}</title>
        <style>
          @page {
            size: A4 portrait;
            margin-top: 0.75in;
            margin-right: 0.7in;
            margin-bottom: 0.5in;
            margin-left: 0.9in;
          }
          * { box-sizing: border-box; }
          body {
            font-family: 'Times New Roman', Times, serif;
            font-size: 12pt;
            line-height: 1.25;
            color: #000000;
            margin: 0;
            padding: 0;
            background: #ffffff;
          }
          .sender-address { margin-bottom: 12pt; line-height: 1.2; }
          .sender-address div { margin-bottom: 1pt; }
          .date-line { margin-bottom: 4pt; }
          .ref-line { margin-bottom: 12pt; }
          .receiver-block { margin-bottom: 12pt; }
          .subject-line {
            font-weight: bold;
            text-decoration: underline;
            margin-bottom: 10pt;
          }
          .body-p {
            text-align: justify;
            margin-bottom: 8pt;
            line-height: 1.25;
          }
          table.members-table {
            width: 100%;
            border-collapse: collapse;
            margin: 8pt 0 10pt 0;
            page-break-inside: avoid;
          }
          table.members-table td {
            border: 1px solid #777777;
            padding: 6pt 8pt;
            vertical-align: middle;
            font-size: 12pt;
          }
          .loc-col { width: 35%; font-weight: bold; }
          .members-col { width: 65%; line-height: 1.35; }
          .instr-row {
            display: flex;
            align-items: flex-start;
            margin-bottom: 4pt;
            text-align: justify;
          }
          .instr-num { width: 20pt; font-weight: bold; flex-shrink: 0; }
          .instr-text { flex: 1; }
          .signature-block {
            margin-top: 36pt;
            margin-bottom: 14pt;
            page-break-inside: avoid;
            font-weight: bold;
            line-height: 1.2;
          }
          .copies-heading {
            margin-bottom: 4pt;
          }
          .copies-container {
            page-break-inside: avoid;
          }
          .copy-row {
            display: flex;
            align-items: flex-start;
            margin-bottom: 3pt;
            text-align: justify;
          }
          .copy-num { width: 22pt; font-weight: bold; flex-shrink: 0; }
          .copy-text { flex: 1; }
          .copy-note {
            padding-left: 22pt;
            font-style: italic;
            margin-top: 1pt;
            margin-bottom: 4pt;
            text-align: justify;
          }
          .page-footer {
            margin-top: 24pt;
            padding-top: 4pt;
            border-top: 1px solid #bbbbbb;
            text-align: center;
            font-size: 8pt;
            color: #444444;
          }
        </style>
      </head>
      <body>
        <div class="sender-address">
          ${addressLines.map(l => `<div>${l}</div>`).join('')}
        </div>
        <div class="date-line">Date : ${opts.letterDate}</div>
        <div class="ref-line">My No: ${opts.myNo}</div>
        <div class="receiver-block">
          <div>${fullReceiver}</div>
          <div>${opts.receiverPosition}</div>
        </div>
        <div class="subject-line">Inventory Survey of Units under Western Province South II - Year ${year}</div>
        <div class="body-p">As specified in General Manager's Circular No. 2023/GM/47/FM, Accounts Circular No. 620, arrangements have been made to carry out the survey of inventory items / office items and equipment of the units under Western Province South II.</div>
        <div class="body-p">Accordingly, you are hereby kindly informed that you have been appointed as the Chairman of the Inventory Survey Board for the following unit.</div>
        <div class="body-p">Further, the other members of the Inventory Survey Board are as follows.</div>
        <table class="members-table">
          <tr>
            <td class="loc-col">${opts.locationName}</td>
            <td class="members-col">${membersHtml}</td>
          </tr>
        </table>
        <div class="body-p">Further, you are informed that the membership of the survey board will not be changed while this survey work is being carried out.</div>
        <div class="body-p">You are kindly requested to carry out the relevant survey work in accordance with the following instructions.</div>
        <div class="instructions-container">
          ${instructionsHtml}
        </div>
        <div class="signature-block">
          <div>${opts.senderName}</div>
          <div>${DEFAULT_SENDER_DESIGNATION}</div>
          <div>${DEFAULT_SENDER_BRANCH}</div>
        </div>
        <div class="copies-container">
          <div class="copies-heading">Copies :</div>
          ${copiesHtml}
        </div>
        <div class="page-footer">
          ${opts.footerText}
        </div>
      </body>
      </html>
    `;

    const iframe = printFrameRef.current;
    if (iframe) {
      const doc = iframe.contentWindow?.document || iframe.contentDocument;
      if (doc) {
        doc.open();
        doc.write(htmlContent);
        doc.close();
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        }, 300);
      }
    }
  };

  if (!open || !location) return null;
  if (typeof document === 'undefined') return null;

  const currentOpts = getOpts();
  const addressLines = currentOpts.senderAddress;
  const fullReceiver = [currentOpts.receiverTitle, currentOpts.receiverName].filter(Boolean).join(' ');

  let previewCopyNum = 1;

  return createPortal(
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-2 sm:p-4 bg-black/60 backdrop-blur-xs overflow-hidden no-print animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="appointment-letter-modal-title"
      onMouseDown={handleBackdropMouseDown}
      onMouseUp={handleBackdropMouseUp}
      onClick={handleBackdropClick}
    >
      <div
        className="relative w-[calc(100vw-16px)] sm:w-[min(1200px,calc(100vw-32px))] max-h-[calc(100vh-16px)] sm:max-h-[calc(100vh-32px)] max-h-[calc(100dvh-32px)] flex flex-col bg-[#fbf6f1] rounded-2xl border border-[#eee6e1] shadow-2xl overflow-hidden m-auto shrink-0 animate-scale-up"
        onClick={e => e.stopPropagation()}
        onMouseDown={e => e.stopPropagation()}
      >

        {/* ── Fixed Header ── */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-gradient-to-r from-[#5a1230] to-[#7a1a3c] text-white shrink-0">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[#f6c026] shrink-0" />
            <div>
              <h2 id="appointment-letter-modal-title" className="text-sm font-bold leading-tight">
                Appointment Letter (Single Location)
              </h2>
              <p className="text-[11px] text-white/70 mt-0.5">{locationName} &mdash; Year {year}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/20 transition-colors cursor-pointer text-white"
            title="Close modal (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ── Middle Scrollable Area: Stacked on mobile (<1024px), Independent 2-column scroll on desktop ── */}
        <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 bg-[#f7f3ef]">

          {/* Left Column: Form Editor */}
          <div className="lg:col-span-6 xl:col-span-5 lg:h-full lg:overflow-y-auto p-4 sm:p-5 space-y-3.5 border-b lg:border-b-0 lg:border-r border-[#eee6e1]">

            {error && (
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />{error}
              </div>
            )}

            {/* ── Sender Address ── */}
            <SectionCard title="1. Sender Address (Left-Aligned)">
              <textarea
                value={senderAddress}
                onChange={e => setSenderAddress(e.target.value)}
                rows={5}
                className="w-full px-2.5 py-1.5 text-[11px] bg-[#fbf6f1] border border-[#eee6e1] rounded-lg focus:outline-none focus:border-[#5a1230] text-[#280818] resize-none font-sans leading-relaxed"
              />
              <p className="text-[9px] text-[#b0a0a8]">One line per row. Appears at top left as plain text without centered banner.</p>
            </SectionCard>

            {/* ── Letter Details ── */}
            <SectionCard title="2. Letter Reference & Receiver">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <FieldLabel>Letter Date</FieldLabel>
                  <TextInput value={letterDate} onChange={setLetterDate} placeholder="27th November 2026" />
                </div>
                <div>
                  <FieldLabel>My No (Reference)</FieldLabel>
                  <TextInput value={myNo} onChange={setMyNo} placeholder="Director/WPS II/CE (Commercial)/..." />
                </div>
              </div>

              <div className="grid grid-cols-[72px_1fr_1fr] gap-2 items-end mt-2">
                <div>
                  <FieldLabel>Title</FieldLabel>
                  <select
                    value={receiverTitle}
                    onChange={e => setReceiverTitle(e.target.value)}
                    className="w-full h-7 px-1.5 text-[11px] bg-white border border-[#eee6e1] rounded-lg focus:outline-none focus:border-[#5a1230] text-[#280818] cursor-pointer"
                  >
                    {TITLE_OPTIONS.map(t => <option key={t} value={t}>{t || '— None —'}</option>)}
                  </select>
                </div>
                <div>
                  <FieldLabel required>Receiver Name</FieldLabel>
                  <TextInput value={receiverName} onChange={setReceiverName} placeholder="J.H.K.A. Fernando" />
                </div>
                <div>
                  <FieldLabel>Position</FieldLabel>
                  <TextInput value={receiverPosition} onChange={setReceiverPosition} placeholder="Electrical Engineer (Bandaragama)" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-2">
                <div>
                  <FieldLabel>Report Deadline</FieldLabel>
                  <TextInput value={deadline} onChange={handleDeadlineChange} placeholder="YYYY-MM-DD" />
                  <p className="text-[9px] text-[#b0a0a8] mt-0.5">Format: YYYY-MM-DD (syncs with Instruction 4)</p>
                </div>
                <div>
                  <FieldLabel>Sender Name</FieldLabel>
                  <TextInput value={senderName} onChange={setSenderName} placeholder="Eng. H.P.C.S. Manchanayake" />
                </div>
              </div>
            </SectionCard>

            {/* ── Members ── */}
            <SectionCard title={`3. Survey Board Members — ${locationName}`}>
              <p className="text-[9px] text-[#5a1230]/70 italic">
                Edits here apply to the letter only. Member 1 is appointed as Chairman.
              </p>
              <div className="space-y-2">
                {members.map((m, mi) => (
                  <div key={mi} className="grid grid-cols-[20px_1fr_1fr] items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full bg-[#5a1230] text-white text-[10px] flex items-center justify-center font-bold shrink-0">
                      {mi + 1}
                    </span>
                    <input
                      type="text"
                      value={m.name}
                      onChange={e => updateMember(mi, 'name', e.target.value)}
                      placeholder={mi === 0 ? 'Chairman name' : `Member ${mi + 1} name`}
                      className="h-7 px-2 text-[11px] bg-[#fbf6f1] border border-[#eee6e1] rounded-lg focus:outline-none focus:border-[#5a1230] text-[#280818] placeholder-[#c0b0b8]"
                    />
                    <input
                      type="text"
                      value={m.designation}
                      onChange={e => updateMember(mi, 'designation', e.target.value)}
                      placeholder="Designation"
                      className="h-7 px-2 text-[11px] bg-[#fbf6f1] border border-[#eee6e1] rounded-lg focus:outline-none focus:border-[#5a1230] text-[#280818] placeholder-[#c0b0b8]"
                    />
                  </div>
                ))}
              </div>
            </SectionCard>

            {/* ── Instructions ── */}
            <SectionCard title="4. Instructions" count={`${instructions.length} items`}>
              <div className="space-y-1.5">
                {instructions.map((text, i) => (
                  <div key={i} className="flex gap-1.5 items-start">
                    <span className="text-[10px] font-bold text-[#5a1230] mt-1.5 shrink-0 w-4 text-right">{i + 1}.</span>
                    <textarea
                      value={text}
                      onChange={e => updateInstruction(i, e.target.value)}
                      rows={2}
                      className="flex-1 px-2 py-1 text-[11px] bg-[#fbf6f1] border border-[#eee6e1] rounded-lg focus:outline-none focus:border-[#5a1230] text-[#280818] resize-none leading-relaxed"
                    />
                    <button
                      type="button"
                      onClick={() => setInstructions(prev => prev.filter((_, j) => j !== i))}
                      className="text-red-400 hover:text-red-600 mt-1 cursor-pointer shrink-0"
                      title="Remove instruction"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setInstructions(prev => [...prev, ''])}
                className="inline-flex items-center gap-1 text-[10px] text-[#5a1230] font-semibold hover:underline cursor-pointer mt-1"
              >
                <Plus className="w-3 h-3" /> Add instruction
              </button>
            </SectionCard>

            {/* ── Copies ── */}
            <SectionCard title="5. Copies" count={`${copies.length} items`}>
              <p className="text-[9px] text-[#5a1230]/70 italic">
                Add, remove, or edit copies. Extra release rows can be added as needed.
              </p>
              <div className="space-y-2">
                {copies.map((text, i) => {
                  const isNote = text === MEMBER_PARTICIPATION_NOTE ||
                    text.startsWith('As you have been appointed as a member of the survey board');
                  return (
                    <div key={i} className="flex gap-1.5 items-start">
                      <span className={`text-[10px] font-bold mt-1.5 shrink-0 w-5 text-right ${isNote ? 'text-amber-600' : 'text-[#5a1230]'}`}>
                        {isNote ? '↳' : `${i + 1}.`}
                      </span>
                      <div className="flex-1">
                        <textarea
                          value={text}
                          onChange={e => updateCopy(i, e.target.value)}
                          rows={2}
                          className={`w-full px-2 py-1 text-[11px] rounded-lg focus:outline-none text-[#280818] resize-none leading-relaxed ${
                            isNote
                              ? 'bg-amber-50/70 border border-amber-200/80 italic text-amber-900 focus:border-amber-400'
                              : 'bg-[#fbf6f1] border border-[#eee6e1] focus:border-[#5a1230]'
                          }`}
                        />
                        {isNote && (
                          <span className="text-[9px] text-amber-700/80 italic block">
                            (Participation instruction under member lines)
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setCopies(prev => prev.filter((_, j) => j !== i))}
                        className="text-red-400 hover:text-red-600 mt-1 cursor-pointer shrink-0"
                        title="Remove copy line"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setCopies(prev => [...prev, ''])}
                className="inline-flex items-center gap-1 text-[10px] text-[#5a1230] font-semibold hover:underline cursor-pointer mt-1"
              >
                <Plus className="w-3 h-3" /> Add copy line
              </button>
            </SectionCard>

            {/* ── Footer Text ── */}
            <SectionCard title="6. Page Footer (8pt)">
              <TextInput
                value={footerText}
                onChange={setFooterText}
                placeholder="Tel: +94 11 288 0600 ..."
              />
            </SectionCard>
          </div>

          {/* Right Column: Live A4 Document Preview */}
          <div className="lg:col-span-6 xl:col-span-7 lg:h-full lg:overflow-y-auto p-4 sm:p-6 flex flex-col items-center bg-[#eae4dd]">

            <div className="w-full max-w-[620px] bg-white text-black shadow-xl border border-neutral-300 rounded-sm p-6 sm:p-10 font-serif text-[11.5px] leading-relaxed transition-all">

              {/* Sender Address */}
              <div className="space-y-0.5 text-left mb-4 text-[12px] leading-tight">
                {addressLines.map((line, idx) => (
                  <div key={idx}>{line}</div>
                ))}
              </div>

              {/* Date & Ref */}
              <div className="space-y-1 mb-4 text-[12px]">
                <div>Date : {currentOpts.letterDate}</div>
                <div>My No: {currentOpts.myNo}</div>
              </div>

              {/* Receiver */}
              <div className="space-y-0.5 mb-4 text-[12px]">
                <div>{fullReceiver || <span className="text-neutral-400 italic">[Receiver Name]</span>}</div>
                <div>{currentOpts.receiverPosition || <span className="text-neutral-400 italic">[Receiver Designation]</span>}</div>
              </div>

              {/* Subject */}
              <div className="font-bold underline mb-3 text-[12.5px]">
                Inventory Survey of Units under Western Province South II - Year {year}
              </div>

              {/* Intro paragraphs */}
              <div className="space-y-2 mb-3 text-justify text-[12px]">
                <p>
                  As specified in General Manager's Circular No. 2023/GM/47/FM, Accounts Circular No. 620,
                  arrangements have been made to carry out the survey of inventory items / office items and equipment
                  of the units under Western Province South II.
                </p>
                <p>
                  Accordingly, you are hereby kindly informed that you have been appointed as the Chairman of the
                  Inventory Survey Board for the following unit.
                </p>
                <p>
                  Further, the other members of the Inventory Survey Board are as follows.
                </p>
              </div>

              {/* Members Table */}
              <div className="my-3">
                <table className="w-full border-collapse border border-neutral-400 text-[11.5px]">
                  <tbody>
                    <tr>
                      <td className="w-[35%] font-bold align-middle p-2 border border-neutral-400 bg-neutral-50/50">
                        {currentOpts.locationName || '[Unit Name]'}
                      </td>
                      <td className="w-[65%] align-middle p-2 border border-neutral-400 space-y-1">
                        {currentOpts.members.map((m, i) => (
                          <div key={i} className="leading-snug">
                            {m.name || '—'} - {m.designation || '—'}{i === 0 ? ' (Chairman)' : ''}
                          </div>
                        ))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Follow-up paragraphs */}
              <div className="space-y-2 mb-3 text-justify text-[12px]">
                <p>
                  Further, you are informed that the membership of the survey board will not be changed while this
                  survey work is being carried out.
                </p>
                <p>
                  You are kindly requested to carry out the relevant survey work in accordance with the following
                  instructions.
                </p>
              </div>

              {/* Instructions list */}
              <div className="space-y-1 mb-4 text-[12px]">
                {currentOpts.instructions.map((text, i) => (
                  <div key={i} className="flex items-start gap-1.5 text-justify">
                    <span className="font-bold shrink-0 w-4">{i + 1}.</span>
                    <span>{text}</span>
                  </div>
                ))}
              </div>

              {/* Signature block */}
              <div className="pt-6 pb-2 space-y-0.5 text-left font-bold text-[12px]">
                <div>{currentOpts.senderName}</div>
                <div>{DEFAULT_SENDER_DESIGNATION}</div>
                <div>{DEFAULT_SENDER_BRANCH}</div>
              </div>

              {/* Copies */}
              <div className="mt-4 pt-2 border-t border-neutral-200 text-[11.5px]">
                <div className="font-bold mb-1">Copies :</div>
                <div className="space-y-1">
                  {currentOpts.copies.map((line, idx) => {
                    const trimmed = (line || '').trim();
                    if (!trimmed) return null;
                    const isNote = trimmed === MEMBER_PARTICIPATION_NOTE ||
                      trimmed.startsWith('As you have been appointed as a member of the survey board');
                    if (isNote) {
                      return (
                        <div key={idx} className="pl-6 italic text-neutral-700 text-justify">
                          {trimmed}
                        </div>
                      );
                    }
                    const num = String(previewCopyNum++).padStart(2, '0');
                    return (
                      <div key={idx} className="flex items-start gap-1.5 text-justify">
                        <span className="font-bold shrink-0 w-5">{num}.</span>
                        <span>{trimmed}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Footer */}
              <div className="mt-6 pt-2 border-t border-neutral-300 text-center text-[9px] text-neutral-600">
                {currentOpts.footerText}
              </div>
            </div>

            <p className="text-[10px] text-neutral-500 mt-3 text-center">
              A4 Portrait Preview &bull; Times New Roman 12pt &bull; Margins: Top 0.75in, Right 0.7in, Bottom 0.5in, Left 0.9in
            </p>
          </div>
        </div>

        {/* ── Fixed Footer Action Buttons ── */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-5 py-2.5 sm:py-3 bg-white border-t border-[#eee6e1]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-[#5a1230] hover:bg-[#fbf6f1] rounded-lg border border-[#eee6e1] cursor-pointer transition-colors"
          >
            Cancel
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={generating}
              className="flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold text-[#5a1230] bg-[#fbf6f1] rounded-lg border border-[#eee6e1] hover:bg-[#f5ede5] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print / Save as PDF
            </button>

            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="flex items-center gap-2 px-4 sm:px-5 py-2 text-xs font-bold bg-gradient-to-r from-[#5a1230] to-[#7a1a3c] text-white rounded-lg hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer shadow-sm"
            >
              {generating ? (
                <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating…</>
              ) : (
                <><FileText className="w-3.5 h-3.5" /> Generate &amp; Download (.docx)</>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Hidden iframe for native clean printing */}
      <iframe
        ref={printFrameRef}
        title="Print Appointment Letter"
        style={{ position: 'absolute', width: 0, height: 0, border: 'none', visibility: 'hidden' }}
      />
    </div>,
    document.body
  );
}

export default AppointmentLetterModal;
