
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { validateMetadata } = require('./validation');
const { checkFile } = require('./upload');
const { scanFile } = require('./antivirus');

const app = express();
const PORT = process.env.PORT || 3000;

const upload = multer({
  dest: '/app/tmp',
  limits: {
    fileSize: 10 * 1024 * 1024
  }
});

const filesDir = '/app/storage/uploads';
const metadataDir = '/app/storage/metadata';

// Ordner erstellen
for (const dir of ['/app/tmp', filesDir, metadataDir]) {
  fs.mkdirSync(dir, { recursive: true });
}

app.use(express.json());

// Client darf den Server aufrufen
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }

  next();
});

// Server testen
app.get('/health', (req, res) => {
  res.json({ status: 'Server läuft!' });
});

// Datei hochladen
app.post('/upload', upload.single('file'), async (req, res) => {
  let savedFile = null;
  let savedMetadata = null;

  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'Keine Datei ausgewählt.'
      });
    }

    // Metadaten prüfen
    const result = validateMetadata(req.body.metadata);

    if (!result.valid) {
      return res.status(400).json({
        success: false,
        errors: result.errors
      });
    }

    // Dateiformat prüfen
    const extension = await checkFile(req.file.path);

    // Virenprüfung
    const clean = await scanFile(req.file.path);

    if (!clean) {
      return res.status(400).json({
        success: false,
        error: 'Die Datei enthält einen Virus!'
      });
    }

    // Datei speichern
    const id = crypto.randomUUID();
    const filename = id + extension;

    savedFile = path.join(filesDir, filename);
    savedMetadata = path.join(metadataDir, id + '.json');

    await fs.promises.copyFile(req.file.path, savedFile);

    // Metadaten speichern
    const record = {
      id: id,
      filename: filename,
      metadata: result.data
    };

    await fs.promises.writeFile(
      savedMetadata,
      JSON.stringify(record, null, 2)
    );

    res.status(201).json({
      success: true,
      message: 'Datei erfolgreich geprüft und gespeichert.',
      data: record
    });

  } catch (error) {
    // Bei Fehlern gespeicherte Dateien löschen
    if (savedFile) {
      await fs.promises.unlink(savedFile).catch(() => {});
    }

    if (savedMetadata) {
      await fs.promises.unlink(savedMetadata).catch(() => {});
    }

    console.error(error);

    res.status(500).json({
      success: false,
      error: 'Upload fehlgeschlagen: ' + error.message
    });

  } finally {
    // Temporäre Datei immer löschen
    if (req.file) {
      await fs.promises.unlink(req.file.path).catch(() => {});
    }
  }
});

// Upload-Fehler behandeln
app.use((err, req, res, next) => {
  res.status(400).json({
    success: false,
    error: err.message
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log('Server läuft auf Port ' + PORT);
});
