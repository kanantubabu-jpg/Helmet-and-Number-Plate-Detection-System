const fs = require('fs');
const PDFDocument = require('pdfkit');

// Usage: node scripts/generate_challan.js <challanId> <plate> <amount> <ownerName>
const [,, challanId = 'CHALLAN123', plate = 'KA01AB1234', amount = '500', ownerName = 'John Doe'] = process.argv;

const doc = new PDFDocument({ size: 'A4' });
const outPath = `./challans/${challanId}.pdf`;
if (!fs.existsSync('./challans')) fs.mkdirSync('./challans');

doc.pipe(fs.createWriteStream(outPath));

doc.fontSize(20).text('Traffic Challan', { align: 'center' });
doc.moveDown();

doc.fontSize(12).text(`Challan ID: ${challanId}`);
doc.text(`Plate Number: ${plate}`);
doc.text(`Issued To: ${ownerName}`);
doc.text(`Amount: INR ${amount}`);
doc.moveDown();

doc.text('This is an auto-generated challan for the detected traffic violation. Please follow the instructions on your municipality portal to pay the fine.', { align: 'left' });

doc.end();

console.log('Generated challan at', outPath);
