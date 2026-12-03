import type { Level } from "./types";

export type Field = {
	name: string;
	label: string;
	type: "text" | "number" | "select" | "checkbox" | "textarea";
	options?: string[];
	default?: string | number | boolean;
	optional?: boolean;
	placeholder?: string;
	hint?: string;
};

export type Row = Record<string, unknown>;

export type FormSpec = {
	actionId: string;
	label: string;
	level: Level;
	fields: Field[];
	/** values taken from the selected table row */
	fromRow?: (row: Row) => Record<string, unknown>;
	/** turn form values into the action input */
	build?: (values: Record<string, unknown>) => Record<string, unknown>;
	/** only show the row button when this returns true */
	when?: (row: Row) => boolean;
};

export type ServiceSpec = {
	title: string;
	columns: string[];
	create: FormSpec[];
	row: FormSpec[];
};

const RUNTIMES = [
	"nodejs22.x",
	"nodejs20.x",
	"python3.13",
	"python3.12",
	"python3.11",
];
const NODE_SAMPLE =
	"export const handler = async (event) => {\n  return { statusCode: 200, body: JSON.stringify({ ok: true }) };\n};\n";

export const SERVICE_SPECS: Record<string, ServiceSpec> = {
	s3: {
		title: "S3 buckets",
		columns: ["name", "created"],
		create: [
			{
				actionId: "s3_create_bucket",
				label: "Create bucket",
				level: "create",
				fields: [
					{
						name: "bucket",
						label: "Bucket name",
						type: "text",
						placeholder: "my-app-logs-123",
					},
				],
			},
		],
		row: [
			{
				actionId: "s3_set_versioning",
				label: "Versioning",
				level: "edit",
				fields: [
					{
						name: "enabled",
						label: "Enable versioning",
						type: "checkbox",
						default: true,
					},
				],
				fromRow: (r) => ({ bucket: r.name }),
			},
			{
				actionId: "s3_empty_bucket",
				label: "Empty",
				level: "delete",
				fields: [],
				fromRow: (r) => ({ bucket: r.name }),
			},
			{
				actionId: "s3_delete_bucket",
				label: "Delete",
				level: "delete",
				fields: [],
				fromRow: (r) => ({ bucket: r.name }),
			},
		],
	},
	ec2: {
		title: "EC2 instances",
		columns: ["id", "name", "state", "type", "publicIp", "launched"],
		create: [
			{
				actionId: "ec2_launch_instance",
				label: "Launch instance",
				level: "create",
				fields: [
					{ name: "name", label: "Name", type: "text", placeholder: "web-1" },
					{
						name: "instanceType",
						label: "Instance type",
						type: "text",
						default: "t3.micro",
					},
					{ name: "count", label: "Count", type: "number", default: 1 },
					{
						name: "keyName",
						label: "Key pair name",
						type: "text",
						optional: true,
						hint: "optional, for SSH",
					},
				],
			},
		],
		row: [
			{
				actionId: "ec2_start_instances",
				label: "Start",
				level: "edit",
				fields: [],
				fromRow: (r) => ({ ids: [r.id] }),
				when: (r) => r.state === "stopped",
			},
			{
				actionId: "ec2_stop_instances",
				label: "Stop",
				level: "edit",
				fields: [],
				fromRow: (r) => ({ ids: [r.id] }),
				when: (r) => r.state === "running",
			},
			{
				actionId: "ec2_reboot_instances",
				label: "Reboot",
				level: "edit",
				fields: [],
				fromRow: (r) => ({ ids: [r.id] }),
				when: (r) => r.state === "running",
			},
			{
				actionId: "ec2_terminate_instances",
				label: "Terminate",
				level: "delete",
				fields: [],
				fromRow: (r) => ({ ids: [r.id] }),
				when: (r) => r.state !== "terminated",
			},
		],
	},
	lambda: {
		title: "Lambda functions",
		columns: ["name", "runtime", "memory", "modified"],
		create: [
			{
				actionId: "lambda_create_function",
				label: "Create function",
				level: "create",
				fields: [
					{
						name: "name",
						label: "Function name",
						type: "text",
						placeholder: "hello-world",
					},
					{
						name: "runtime",
						label: "Runtime",
						type: "select",
						options: RUNTIMES,
						default: "nodejs22.x",
					},
					{
						name: "handler",
						label: "Handler",
						type: "text",
						default: "index.handler",
					},
					{
						name: "filename",
						label: "File name",
						type: "text",
						default: "index.mjs",
					},
					{
						name: "source",
						label: "Code",
						type: "textarea",
						default: NODE_SAMPLE,
					},
					{
						name: "memory",
						label: "Memory (MB)",
						type: "number",
						default: 128,
					},
					{
						name: "timeout",
						label: "Timeout (s)",
						type: "number",
						default: 10,
					},
				],
				build: ({ filename, source, ...rest }) => ({
					...rest,
					code: { files: [{ path: filename, content: source }] },
				}),
			},
		],
		row: [
			{
				actionId: "lambda_update_code",
				label: "Update code",
				level: "edit",
				fields: [
					{
						name: "filename",
						label: "File name",
						type: "text",
						default: "index.mjs",
					},
					{
						name: "source",
						label: "Code",
						type: "textarea",
						default: NODE_SAMPLE,
					},
				],
				fromRow: (r) => ({ name: r.name }),
				build: ({ filename, source, ...rest }) => ({
					...rest,
					code: { files: [{ path: filename, content: source }] },
				}),
			},
			{
				actionId: "lambda_delete_function",
				label: "Delete",
				level: "delete",
				fields: [],
				fromRow: (r) => ({ name: r.name }),
			},
		],
	},
	ecs: {
		title: "ECS clusters and services",
		columns: [
			"cluster",
			"service",
			"status",
			"desired",
			"running",
			"taskDefinition",
		],
		create: [
			{
				actionId: "ecs_deploy_github",
				label: "Deploy from GitHub",
				level: "create",
				fields: [
					{
						name: "repoUrl",
						label: "Public GitHub repo URL",
						type: "text",
						placeholder: "https://github.com/owner/repo",
						hint: "needs a Dockerfile at the root",
					},
					{
						name: "branch",
						label: "Branch",
						type: "text",
						optional: true,
						hint: "default branch if empty",
					},
					{
						name: "containerPort",
						label: "Container port",
						type: "number",
						default: 3000,
					},
					{
						name: "cpu",
						label: "CPU units",
						type: "select",
						options: ["256", "512", "1024", "2048", "4096"],
						default: "256",
					},
					{
						name: "memory",
						label: "Memory (MB)",
						type: "select",
						options: ["512", "1024", "2048", "3072", "4096", "8192"],
						default: "512",
					},
					{
						name: "cluster",
						label: "Cluster",
						type: "text",
						default: "aa-default",
					},
				],
			},
			{
				actionId: "ecs_create_cluster",
				label: "Create cluster",
				level: "create",
				fields: [{ name: "name", label: "Cluster name", type: "text" }],
			},
		],
		row: [
			{
				actionId: "ecs_scale_service",
				label: "Scale",
				level: "edit",
				fields: [
					{
						name: "desiredCount",
						label: "Desired tasks",
						type: "number",
						default: 1,
					},
				],
				fromRow: (r) => ({ cluster: r.cluster, service: r.service }),
				when: (r) => !!r.service,
			},
			{
				actionId: "ecs_redeploy",
				label: "Redeploy",
				level: "edit",
				fields: [],
				fromRow: (r) => ({ cluster: r.cluster, service: r.service }),
				when: (r) => !!r.service,
			},
			{
				actionId: "ecs_delete_service",
				label: "Delete service",
				level: "delete",
				fields: [],
				fromRow: (r) => ({ cluster: r.cluster, service: r.service }),
				when: (r) => !!r.service,
			},
			{
				actionId: "ecs_delete_cluster",
				label: "Delete cluster",
				level: "delete",
				fields: [],
				fromRow: (r) => ({ name: r.cluster }),
				when: (r) => !r.service,
			},
		],
	},
};

const listOnly = (title: string, columns: string[]): ServiceSpec => ({
	title,
	columns,
	create: [],
	row: [],
});

Object.assign(SERVICE_SPECS, {
	ecr: listOnly("ECR repositories", ["name", "uri", "created"]),
	rds: listOnly("RDS databases", [
		"id",
		"engine",
		"status",
		"class",
		"endpoint",
	]),
	dynamodb: listOnly("DynamoDB tables", ["name"]),
	cloudfront: listOnly("CloudFront distributions", [
		"id",
		"domain",
		"status",
		"enabled",
	]),
	iam: listOnly("IAM users", ["name", "arn", "created"]),
	sns: listOnly("SNS topics", ["name", "arn"]),
	sqs: listOnly("SQS queues", ["name", "url"]),
	cloudwatch: listOnly("CloudWatch log groups", [
		"name",
		"retentionDays",
		"storedBytes",
	]),
	route53: listOnly("Route 53 hosted zones", [
		"name",
		"id",
		"records",
		"private",
	]),
	apigateway: listOnly("API Gateway REST APIs", ["id", "name", "created"]),
	secretsmanager: listOnly("Secrets Manager secrets", [
		"name",
		"arn",
		"changed",
	]),
});

/** Convert raw form strings to typed values and drop empty optionals. */
export function coerceValues(
	spec: FormSpec,
	raw: Record<string, unknown>,
): Record<string, unknown> {
	const out: Record<string, unknown> = {};
	for (const f of spec.fields) {
		const v = raw[f.name];
		if (f.type === "checkbox") out[f.name] = !!v;
		else if (f.type === "number")
			out[f.name] = v === "" || v === undefined ? undefined : Number(v);
		else if (f.optional && (v === "" || v === undefined)) continue;
		else out[f.name] = v;
	}
	return out;
}
