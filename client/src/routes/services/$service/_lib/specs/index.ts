import { apigatewaySpec } from './apigateway';
import { athenaSpec } from './athena';
import { azureSpecs } from './azure';
import { cloudfrontSpec } from './cloudfront';
import { cloudwatchSpec } from './cloudwatch';
import { dynamodbSpec } from './dynamodb';
import { ec2Spec } from './ec2';
import { ecrSpec } from './ecr';
import { ecsSpec } from './ecs';
import { eventsSpec } from './events';
import { iamSpec } from './iam';
import { kinesisSpec } from './kinesis';
import { lambdaSpec } from './lambda';
import { rdsSpec } from './rds';
import { route53Spec } from './route53';
import { s3Spec } from './s3';
import { secretsmanagerSpec } from './secretsmanager';
import { snsSpec } from './sns';
import { sqsSpec } from './sqs';
import { ssmSpec } from './ssm';
import type { ServiceSpec } from './types';

export { coerceValues } from './coerce-values';
export type {
  Field,
  FormExtra,
  FormSpec,
  Row,
  ServiceSpec,
} from './types';

export const SERVICE_SPECS: Record<string, ServiceSpec> = {
  s3: s3Spec,
  ec2: ec2Spec,
  lambda: lambdaSpec,
  ecs: ecsSpec,
  ecr: ecrSpec,
  rds: rdsSpec,
  dynamodb: dynamodbSpec,
  cloudfront: cloudfrontSpec,
  iam: iamSpec,
  sns: snsSpec,
  sqs: sqsSpec,
  cloudwatch: cloudwatchSpec,
  route53: route53Spec,
  apigateway: apigatewaySpec,
  secretsmanager: secretsmanagerSpec,
  athena: athenaSpec,
  kinesis: kinesisSpec,
  events: eventsSpec,
  ssm: ssmSpec,
  ...azureSpecs,
};
