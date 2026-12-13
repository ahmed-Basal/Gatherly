import * as fs from 'fs';
import * as path from 'path';

function collectTsFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectTsFiles(full));
    } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.spec.ts')) {
      results.push(full);
    }
  }
  return results;
}

describe('Architecture Fitness Tests (Constitution Principle I)', () => {
  const srcRoot = path.resolve(__dirname, '../../src');
  const commonRoot = path.join(srcRoot, 'common');
  const modulesRoot = path.join(srcRoot, 'modules');

  it('common/ must NEVER import from modules/*', () => {
    const commonFiles = collectTsFiles(commonRoot);
    expect(commonFiles.length).toBeGreaterThan(0);

    const violations: string[] = [];
    for (const file of commonFiles) {
      const content = fs.readFileSync(file, 'utf8');
      if (/from\s+['"][^'"]*modules\//.test(content)) {
        violations.push(path.relative(srcRoot, file));
      }
    }
    expect(violations).toEqual([]);
  });

  it('every feature directory under src/modules/ must declare a NestJS @Module()', () => {
    const dirs = fs
      .readdirSync(modulesRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    expect(dirs).toEqual(
      expect.arrayContaining([
        'auth',
        'activities',
        'payments',
        'comments',
        'notifications',
        'profiles',
        'admin',
        'audit',
        'mail',
        'health',
      ]),
    );

    for (const dir of dirs) {
      const moduleFile = path.join(modulesRoot, dir, `${dir}.module.ts`);
      expect(fs.existsSync(moduleFile)).toBe(true);
      const source = fs.readFileSync(moduleFile, 'utf8');
      expect(source).toContain('@Module(');
    }
  });

  it('every REST controller under src/modules/ must be Swagger-annotated with @ApiTags', () => {
    const controllerFiles = collectTsFiles(modulesRoot).filter((f) =>
      f.endsWith('.controller.ts'),
    );
    expect(controllerFiles.length).toBeGreaterThanOrEqual(8);

    for (const file of controllerFiles) {
      const source = fs.readFileSync(file, 'utf8');
      expect(source).toContain('@ApiTags(');
    }
  });
});
