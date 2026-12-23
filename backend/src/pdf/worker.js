import { parentPort, workerData } from 'node:worker_threads';
import { PDFCheckBox, PDFDocument, PDFDropdown, PDFRadioGroup, PDFTextField } from 'pdf-lib';
import { mapFields } from './fields.js';

const pdf = await PDFDocument.load(workerData, { ignoreEncryption: true, updateMetadata: false, throwOnInvalidObject: false });
const raw = {};
for (const f of pdf.getForm().getFields().slice(0, 3000)) {
  try {
    raw[f.getName().slice(0, 200)] = f instanceof PDFTextField ? (f.getText() ?? '').slice(0, 20000) : f instanceof PDFCheckBox ? f.isChecked()
      : f instanceof PDFDropdown || f instanceof PDFRadioGroup ? String([f.getSelected()].flat()[0] ?? '') : '';
  } catch { /* campo ilegible: se omite */ }
}
parentPort.postMessage({ total: Object.keys(raw).length, ...mapFields(raw) });
