import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * Creates a private S3-compatible object storage adapter (AWS S3 / Cloudflare R2 / MinIO).
 */
export function createStorageClient(config, { s3Client: injectedClient } = {}) {
  const client =
    injectedClient ||
    new S3Client({
      region: config.STORAGE_REGION || 'us-east-1',
      ...(config.STORAGE_ENDPOINT ? { endpoint: config.STORAGE_ENDPOINT } : {}),
      forcePathStyle: config.STORAGE_PROVIDER === 'minio',
      ...(config.STORAGE_ACCESS_KEY && config.STORAGE_SECRET_KEY
        ? {
            credentials: {
              accessKeyId: config.STORAGE_ACCESS_KEY,
              secretAccessKey: config.STORAGE_SECRET_KEY,
            },
          }
        : {}),
    });

  const bucket = config.STORAGE_BUCKET;
  const defaultTtlSeconds = config.STORAGE_SIGNED_URL_TTL_SECONDS || 300;

  return {
    async uploadPrivateFile({ key, body, contentType, metadata = {} }) {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        Metadata: metadata,
      });
      await client.send(command);
      return { bucket, key };
    },

    async getPrivateFileBuffer(key) {
      const command = new GetObjectCommand({ Bucket: bucket, Key: key });
      const response = await client.send(command);
      const bytes = await response.Body.transformToByteArray();
      return Buffer.from(bytes);
    },

    async getSignedDownloadUrl(key, ttlSeconds = defaultTtlSeconds) {
      const command = new GetObjectCommand({ Bucket: bucket, Key: key });
      return getSignedUrl(client, command, { expiresIn: ttlSeconds });
    },

    async deletePrivateFile(key) {
      const command = new DeleteObjectCommand({ Bucket: bucket, Key: key });
      await client.send(command);
    },
  };
}
