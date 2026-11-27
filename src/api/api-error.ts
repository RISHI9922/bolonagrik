/** A failed request or save. Status 0 means there was no answer at all. */
export class ApiError extends Error {
  status: number;
  details: Record<string, string> | undefined;

  constructor(status: number, message: string, details?: Record<string, string>) {
    super(message);
    this.status = status;
    this.details = details;
  }
}
