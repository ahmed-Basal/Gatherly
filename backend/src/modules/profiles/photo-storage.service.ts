import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { v2 as cloudinary } from 'cloudinary';
import { PrismaService } from '../../common/prisma/prisma.service';
import { detectImageMagicBytes, MAX_IMAGE_BYTES } from '../../common/utils/magic-bytes.util';

export interface UploadedMediaResult {
  publicId: string;
  url: string;
  provider: 'cloudinary' | 'database';
}

@Injectable()
export class PhotoStorageService {
  private readonly logger = new Logger(PhotoStorageService.name);
  private readonly cloudinaryEnabled: boolean;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const cloudName = this.config.get<string>('app.cloudinary.cloudName');
    const apiKey = this.config.get<string>('app.cloudinary.apiKey');
    const apiSecret = this.config.get<string>('app.cloudinary.apiSecret');

    this.cloudinaryEnabled = Boolean(cloudName && apiKey && apiSecret);
    if (this.cloudinaryEnabled) {
      cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
    }
  }

  async uploadImage(buffer: Buffer, folder: 'avatars' | 'covers'): Promise<UploadedMediaResult> {
    if (!buffer || buffer.length === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }
    if (buffer.length > MAX_IMAGE_BYTES) {
      throw new BadRequestException('Image exceeds maximum allowed size of 5 MB');
    }

    const mime = detectImageMagicBytes(buffer);
    if (!mime) {
      throw new BadRequestException('Only valid JPEG, PNG, or WebP images are permitted');
    }

    if (this.cloudinaryEnabled) {
      try {
        const result = await new Promise<{ public_id: string; secure_url: string }>(
          (resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
              { folder: `gatherly/${folder}`, resource_type: 'image' },
              (error, uploadResult) => {
                if (error || !uploadResult) return reject(error || new Error('Upload failed'));
                resolve({ public_id: uploadResult.public_id, secure_url: uploadResult.secure_url });
              },
            );
            stream.end(buffer);
          },
        );
        return { publicId: result.public_id, url: result.secure_url, provider: 'cloudinary' };
      } catch (err) {
        this.logger.warn(
          `Cloudinary upload failed (${(err as Error).message}); falling back to database storage.`,
        );
      }
    }

    const stored = await this.prisma.storedPhoto.create({
      data: { contentType: mime, data: new Uint8Array(buffer) },
    });

    return {
      publicId: `db:${stored.id}`,
      url: `/api/profiles/photos/${stored.id}/image`,
      provider: 'database',
    };
  }

  async deleteImage(publicId: string): Promise<void> {
    if (publicId.startsWith('db:')) {
      const id = publicId.slice(3);
      await this.prisma.storedPhoto.deleteMany({ where: { id } });
      return;
    }

    if (this.cloudinaryEnabled && publicId) {
      try {
        await cloudinary.uploader.destroy(publicId);
      } catch (err) {
        this.logger.warn(`Failed to delete Cloudinary asset ${publicId}: ${(err as Error).message}`);
      }
    }
  }
}
