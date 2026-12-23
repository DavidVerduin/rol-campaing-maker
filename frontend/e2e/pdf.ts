import { PDFDocument } from 'pdf-lib';
/** Hoja con los nombres de campo de la oficial de 5e. */
export async function sheetPdf() {
  const pdf = await PDFDocument.create(), page = pdf.addPage(), form = pdf.getForm();
  const T: Record<string, string> = { CharacterName: 'Lía Vientogrís', ClassLevel: 'Pícara 3', 'Race ': 'Elfa', Background: 'Criminal', STR: '8', DEX: '17', CON: '14', INT: '12', WIS: '10', CHA: '13', ProfBonus: '+2', AC: '14', Speed: '9', HPMax: '24', HPCurrent: '18', HDTotal: '3d8', 'Stealth ': '+7', Acrobatics: '+5', Perception: '+2', 'Wpn Name': 'Estoque', 'Wpn1 AtkBonus': '+5', 'Wpn1 Damage': '1d8+3 perforante', 'Wpn Name 2': 'Arco corto', 'Wpn2 AtkBonus ': '+5', 'Wpn2 Damage ': '1d6+3 perforante', GP: '45', Equipment: 'Ganzúas, capa oscura, 20 flechas', 'Features and Traits': 'Ataque furtivo 2d6\nAcción astuta', 'Spells 1014': 'Mano de mago', 'Spells 1015': 'Disfrazarse', 'Spellcasting Ability 2': 'INT' };
  for (const [k, v] of Object.entries(T)) { const f = form.createTextField(k); if (v.includes('\n')) f.enableMultiline(); f.setText(v); f.addToPage(page, { width: 50, height: 10 }); }
  return Buffer.from(await pdf.save());
}
export async function flatPdf() { const p = await PDFDocument.create(); p.addPage(); return Buffer.from(await p.save()); }
