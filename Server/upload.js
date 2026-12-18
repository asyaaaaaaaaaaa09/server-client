
const fs = require('fs');

async function checkFile(filePath) {
  const buffer = await fs.promises.readFile(filePath);

  // JPG prüfen
  if (
    buffer[0] === 0xFF &&
    buffer[1] === 0xD8 &&
    buffer[2] === 0xFF
  ) {
    return '.jpg';
  }

  // PNG prüfen
  if (
    buffer.subarray(0, 8).equals(
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
    )
  ) {
    return '.png';
  }

  // PDF prüfen
  if (buffer.subarray(0, 5).toString() === '%PDF-') {
    return '.pdf';
  }

  throw new Error('Nur echte JPG-, PNG- und PDF-Dateien sind erlaubt.');
}

module.exports = { checkFile };
