export type Level = "view" | "create" | "edit" | "delete";
export type Decision = "allowed" | "denied" | "unknown";
export type ServiceId = string;

export type Identity = { account: string; arn: string; type: "user" | "root" };

export type AppUser = {
	id: string;
	name: string;
	email: string;
};

export type AccountView = {
	id: string;
	name: string;
	maskedKeyId: string;
	region: string;
	endpointUrl: string | null;
	identity: Identity | null;
	active: boolean;
};

export type VaultState = {
	activeAccountId: string;
	accountName: string;
	identity: Identity | null;
	maskedKeyId: string;
	region: string;
	accounts: AccountView[];
	rootWarning?: boolean;
};

export type UnlockedStatus = VaultState & {
	state: "unlocked";
	user?: AppUser;
};

export type Status =
	| { state: "setup" }
	| { state: "signed_out" }
	| { state: "locked"; user?: AppUser }
	| { state: "needs_account"; user?: AppUser }
	| UnlockedStatus;

export type PermissionMap = {
	identity: Identity;
	source: "simulated" | "probed" | "root";
	services: Record<ServiceId, Record<Level, Decision>>;
	actions: Record<string, Decision>;
	refreshedAt: string;
};

export type Catalog = Record<ServiceId, { name: string; hasPage: boolean }>;

export type PlanStep = {
	id: string;
	kind: "read" | "write";
	summary: string;
	display: string;
};

export type PlanView = {
	actionId: string;
	accountId?: string;
	accountName?: string;
	title: string;
	destructive: boolean;
	warning?: string;
	facts: string[];
	steps: PlanStep[];
};

export type Bundle = {
	id: string;
	items: { toolUseId?: string; plan: PlanView }[];
	reason?: string;
};

export type StepEvent = {
	index: number;
	stepId: string;
	status: "running" | "ok" | "error";
	output?: string;
};

export type ResultEvent = {
	index: number;
	status: "ok" | "error";
	summary?: string;
	error?: string;
};
