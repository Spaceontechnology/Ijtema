import { v2 as cloudinary } from 'cloudinary';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from './env.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads');

const hasCloudinary =
  Boolean(env.cloudinary.cloudName) &&
  Boolean(env.cloudinary.apiKey) &&
  Boolean(env.cloudinary.apiSecret);

if (hasCloudinary) {
  cloudinary.config({
    cloud_name: env.cloudinary.cloudName,
    api_key: env.cloudinary.apiKey,
    api_secret: env.cloudinary.apiSecret,
    secure: true,
  });
}

export interface StoredFileResult {
  url: string;
  publicId?: string;
  storage: 'cloudinary' | 'local';
}

export async function storeUploadedFile(
  file: Express.Multer.File,
  folder = 'ijtema-india',
): Promise<StoredFileResult> {
  if (hasCloudinary) {
    const resourceType = file.mimetype.startsWith('image/') ? 'image' : 'raw';
    const result = await new Promise<{ secure_url: string; public_id: string }>(
      (resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder, resource_type: resourceType },
          (error, res) => {
            if (error || !res) return reject(error ?? new Error('Upload failed'));
            resolve({ secure_url: res.secure_url, public_id: res.public_id });
          },
        );
        stream.end(file.buffer);
      },
    );
    return {
      url: result.secure_url,
      publicId: result.public_id,
      storage: 'cloudinary',
    };
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const safeName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const target = path.join(UPLOADS_DIR, safeName);
  await fs.writeFile(target, file.buffer);
  return {
    url: `/uploads/${safeName}`,
    storage: 'local',
  };
}

export async function deleteStoredFile(params: {
  storage?: string;
  url?: string;
  publicId?: string;
}): Promise<void> {
  if (params.storage === 'cloudinary' && hasCloudinary && params.publicId) {
    await cloudinary.uploader.destroy(params.publicId).catch(() => undefined);
    return;
  }

  if (params.storage === 'local' && params.url?.startsWith('/uploads/')) {
    const fileName = path.basename(params.url);
    const resolved = path.resolve(UPLOADS_DIR, fileName);
    if (resolved.startsWith(UPLOADS_DIR + path.sep)) {
      await fs.unlink(resolved).catch(() => undefined);
    }
  }
}
