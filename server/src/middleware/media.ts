import { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { isSupportedMediaType, validateFileSize, getMimeType } from '../utils/media-utils.js';

// Настройка multer для загрузки файлов
const storage = multer.memoryStorage();

const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (isSupportedMediaType(file.originalname)) {
    cb(null, true);
  } else {
    cb(new Error('Неподдерживаемый тип файла. Разрешены: jpeg, jpg, png, gif, mp4, webm, avi, mov, mp3, wav, aac'));
  }
};

export const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB
  },
  fileFilter,
});

// Middleware для валидации размера файла
export const validateFileSizeMiddleware = (maxSize: number = 100 * 1024 * 1024) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.file && !validateFileSize(req.file.size, maxSize)) {
      return res.status(400).json({
        error: `Файл слишком большой. Максимальный размер: ${Math.round(maxSize / 1024 / 1024)}MB`
      });
    }
    next();
  };
};

// Middleware для проверки типа файла
export const validateFileTypeMiddleware = (allowedTypes: string[] = []) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.file) {
      const mimeType = getMimeType(req.file.originalname);
      const isAllowed = allowedTypes.length === 0 || allowedTypes.includes(mimeType);
      
      if (!isAllowed) {
        return res.status(400).json({
          error: `Неподдерживаемый тип файла. Разрешены: ${allowedTypes.join(', ')}`
        });
      }
    }
    next();
  };
};

// Middleware для обработки ошибок multer
export const handleMulterError = (error: any, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        error: 'Файл слишком большой. Максимальный размер: 100MB'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        error: 'Слишком много файлов. Максимум: 1 файл'
      });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({
        error: 'Неожиданное поле файла'
      });
    }
  }
  
  if (error.message.includes('Неподдерживаемый тип файла')) {
    return res.status(400).json({
      error: error.message
    });
  }
  
  next(error);
};

// Middleware для логирования загрузок
export const logUploadMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.file) {
    console.log(`Upload: ${req.file.originalname} (${req.file.size} bytes, ${req.file.mimetype})`);
  }
  next();
};

// Middleware для добавления метаданных к файлу
export const addFileMetadataMiddleware = (req: Request, res: Response, next: NextFunction) => {
  if (req.file) {
    req.file.metadata = {
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      uploadedAt: new Date().toISOString(),
    };
  }
  next();
};

export default {
  upload,
  validateFileSizeMiddleware,
  validateFileTypeMiddleware,
  handleMulterError,
  logUploadMiddleware,
  addFileMetadataMiddleware,
};
