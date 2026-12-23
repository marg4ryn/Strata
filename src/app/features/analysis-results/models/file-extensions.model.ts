export interface FileExtension {
  path: string;
  /** Null for a file whose type is not known. */
  type: string | null;
}
