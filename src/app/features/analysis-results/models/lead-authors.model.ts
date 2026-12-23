export interface LeadAuthorsDetails {
  path: string;
  /** Null for a file without a lead author. */
  leadAuthor: string | null;
}
