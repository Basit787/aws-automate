export type StepAuditInput = {
  actionId: string;
  planTitle: string;
  stepId: string;
  cmd: string[];
  exitCode: number;
};

export type AuditEntryInput = StepAuditInput & {
  accountId: string;
  accountName: string;
};

export abstract class AuditRepository {
  abstract append(entry: AuditEntryInput): Promise<void>;
}
