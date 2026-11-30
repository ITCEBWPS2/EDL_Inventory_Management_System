import fs from 'fs';
import path from 'path';
import { Packer } from 'docx';
import { buildAppointmentLetterDocument } from './src/utils/appointmentLetterDocxGenerator.js';
import {
  buildDefaultCopies,
  buildDefaultInstructions,
  DEFAULT_SENDER_ADDRESS,
  DEFAULT_SENDER_NAME,
  DEFAULT_FOOTER_TEXT,
  formatOrdinalDate
} from './src/config/appointmentLetterConfig.js';

async function generateSampleLetters() {
  const year = 2026;
  const deadline = '2026-12-27';

  // Location 1: CSC BANDARAGAMA
  const loc1 = {
    locationName: 'CSC BANDARAGAMA',
    year,
    deadline,
    letterDate: formatOrdinalDate('2026-11-30'),
    myNo: `Director/WPS II/CE (Commercial)/Annual Stock Survey/${year}`,
    receiverTitle: 'Mr.',
    receiverName: 'J.H.K.A. Fernando',
    receiverPosition: 'Electrical Engineer (Bandaragama)',
    senderName: DEFAULT_SENDER_NAME,
    senderAddress: DEFAULT_SENDER_ADDRESS,
    footerText: DEFAULT_FOOTER_TEXT,
    members: [
      { name: 'J.H.K.A. Fernando', designation: 'Electrical Engineer (Bandaragama)' },
      { name: 'M.D.C.P. Mapatunage', designation: 'Electrical Superintendent (CE - Construction)' },
      { name: 'A.P.V. Sandamali', designation: 'Clerk (EE - Bandaragama)' }
    ],
    instructions: buildDefaultInstructions(deadline),
  };
  loc1.copies = buildDefaultCopies(loc1.locationName, loc1.members);

  const doc1 = buildAppointmentLetterDocument(loc1);
  const buf1 = await Packer.toBuffer(doc1);
  const out1 = path.resolve('Appointment-Letter_CSC_BANDARAGAMA_2026.docx');
  fs.writeFileSync(out1, buf1);
  console.log(`Generated: ${out1} (${buf1.length} bytes)`);

  // Location 2: CSC KESBEWA
  const loc2 = {
    locationName: 'CSC KESBEWA',
    year,
    deadline,
    letterDate: formatOrdinalDate('2026-11-30'),
    myNo: `Director/WPS II/CE (Commercial)/Annual Stock Survey/${year}`,
    receiverTitle: 'Eng.',
    receiverName: 'S.K. Perera',
    receiverPosition: 'Electrical Engineer (Kesbewa)',
    senderName: DEFAULT_SENDER_NAME,
    senderAddress: DEFAULT_SENDER_ADDRESS,
    footerText: DEFAULT_FOOTER_TEXT,
    members: [
      { name: 'S.K. Perera', designation: 'Electrical Engineer (Kesbewa)' },
      { name: 'K.L. Wickramasinghe', designation: 'Electrical Superintendent' },
      { name: 'W.M. Disanayake', designation: 'Management Assistant' }
    ],
    instructions: buildDefaultInstructions(deadline),
  };
  loc2.copies = buildDefaultCopies(loc2.locationName, loc2.members);

  const doc2 = buildAppointmentLetterDocument(loc2);
  const buf2 = await Packer.toBuffer(doc2);
  const out2 = path.resolve('Appointment-Letter_CSC_KESBEWA_2026.docx');
  fs.writeFileSync(out2, buf2);
  console.log(`Generated: ${out2} (${buf2.length} bytes)`);
}

generateSampleLetters().catch(err => {
  console.error('Error generating sample letters:', err);
  process.exit(1);
});
