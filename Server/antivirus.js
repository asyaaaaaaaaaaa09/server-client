
const net = require('net');
const fs = require('fs');

function scanFile(filePath) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({
      host: process.env.CLAMAV_HOST || 'localhost',
      port: Number(process.env.CLAMAV_PORT) || 3310
    });

    let response = '';
    let finished = false;

    function fail(error) {
      if (!finished) {
        finished = true;
        socket.destroy();
        reject(error);
      }
    }

    socket.setTimeout(30000);

    socket.on('connect', async () => {
      try {
        socket.write('zINSTREAM\0');

        const file = await fs.promises.readFile(filePath);
        const chunkSize = 64 * 1024;

        for (let i = 0; i < file.length; i += chunkSize) {
          const chunk = file.subarray(i, i + chunkSize);
          const size = Buffer.alloc(4);

          size.writeUInt32BE(chunk.length);

          socket.write(size);
          socket.write(chunk);
        }

        // Ende der Datei signalisieren
        socket.end(Buffer.alloc(4));

      } catch (error) {
        fail(error);
      }
    });

    socket.on('data', data => {
      response += data.toString();

      if (response.includes('\0')) {
        if (response.includes('OK')) {
          finished = true;
          resolve(true);
          socket.destroy();
        } else if (response.includes('FOUND')) {
          finished = true;
          resolve(false);
          socket.destroy();
        } else {
          fail(new Error('Unbekannte ClamAV-Antwort: ' + response));
        }
      }
    });

    socket.on('timeout', () => {
      fail(new Error('ClamAV hat nicht rechtzeitig geantwortet.'));
    });

    socket.on('error', fail);
  });
}

module.exports = { scanFile };
