export type ListObjectsInput = {
  bucket: string;
  prefix?: string;
};

export type GetObjectInput = {
  bucket: string;
  key: string;
  inline?: string;
};

export type S3ObjectItem = {
  key: string;
  size: number;
  modified: string;
};

export type ListObjectsResponse = {
  prefixes: string[];
  objects: S3ObjectItem[];
};

export type DownloadedObject = {
  file: string;
  name: string;
  contentType: string;
};

export type StageUploadResponse = {
  uploadId: string;
  size: number;
};
