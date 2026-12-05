import { ActionError } from '../../actions/types.js';
import { assertSafeLocalPaths, commandKind, splitCommandLine } from './command-line.js';

describe('terminal command line', () => {
  it('splits quoted args and drops a leading aws', () => {
    expect(splitCommandLine(`aws lambda invoke --function-name f --payload '{"a": 1}' /dev/stdout`)).toEqual([
      'lambda',
      'invoke',
      '--function-name',
      'f',
      '--payload',
      '{"a": 1}',
      '/dev/stdout',
    ]);
    expect(() => splitCommandLine('s3 ls "oops')).toThrow(ActionError);
  });

  it('classifies reads and writes', () => {
    expect(commandKind(['s3', 'ls', 's3://b'])).toBe('read');
    expect(commandKind(['s3', 'rm', 's3://b/x'])).toBe('write');
    expect(commandKind(['ec2', 'describe-instances'])).toBe('read');
    expect(commandKind(['logs', 'tail', '/aws/lambda/f'])).toBe('read');
    expect(commandKind(['ec2', 'terminate-instances', '--instance-ids', 'i-1'])).toBe('write');
    expect(commandKind(['lambda', 'invoke', '--function-name', 'f'])).toBe('write');
  });

  it('blocks local paths outside the scratch folder', () => {
    expect(() => assertSafeLocalPaths(['s3', 'cp', 'fileb:///app/data/auth-secret', 's3://b/x'])).toThrow(ActionError);
    expect(() => assertSafeLocalPaths(['s3', 'cp', 's3://b/x', '/etc/passwd'])).toThrow(ActionError);
    expect(() => assertSafeLocalPaths(['s3', 'cp', 's3://b/x', '../x'])).toThrow(ActionError);
    expect(() => assertSafeLocalPaths(['s3', 'cp', 's3://b/x', './out.txt'])).not.toThrow();
    expect(() => assertSafeLocalPaths(['lambda', 'invoke', '--function-name', 'f', '/dev/stdout'])).not.toThrow();
    expect(() => assertSafeLocalPaths(['logs', 'tail', '/aws/lambda/f'])).not.toThrow();
    expect(() => assertSafeLocalPaths(['lambda', 'invoke', '--function-name', 'f', '/tmp/out.json'])).toThrow(ActionError);
  });
});
