export type S3ObjectItem = {
  key: string;
  size: number;
  modified: string;
};

export type ListObjectsResponse = {
  prefixes: string[];
  objects: S3ObjectItem[];
};

export type StageUploadResponse = {
  uploadId: string;
  size: number;
};
