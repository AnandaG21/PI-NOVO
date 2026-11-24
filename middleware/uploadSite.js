const multer = require('multer');

const extensoes = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg'
};

module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (extensoes[file.mimetype]) return cb(null, true);
    return cb(new Error('Envie uma imagem JPG, PNG, WebP ou SVG de até 3 MB.'));
  }
});
