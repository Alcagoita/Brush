/**
 * KAN-634 — no blind spots: every place in the app that catches an error either
 * reports it, throws it on, or says in a comment why it stays quiet.
 *
 * If this fails on your change: call `reportHandledError('[Screen] what failed', err)`
 * (src/services/crashlytics.ts) in that catch. It already leaves out what is part
 * of normal use, like no connection. If the error is an ordinary answer, write why.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';

const ROOT = path.join(__dirname, '..');
const REPORTS = /\b(reportHandledError|tellCrashlytics|recordError|reportProximityError|syncFailed)\b/;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { return entry.name === '__mocks__' ? [] : sourceFiles(full); }
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

/** What handles the error at `node`: a catch block, or the function given to .catch(). */
function handlerOf(node: ts.Node): ts.Node | undefined {
  if (ts.isCatchClause(node)) { return node.block; }
  if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'catch') {
    return node.arguments[0];
  }
  return undefined;
}

function quietCatches(file: string, text: string): string[] {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const quiet: string[] = [];
  const visit = (node: ts.Node) => {
    const handler = handlerOf(node);
    if (handler) {
      const code = handler.getFullText(source);
      const line = source.getLineAndCharacterOfPosition(handler.getStart(source)).line + 1;
      const lines = text.split('\n');
      // Inside the catch, at the end of its line, or on the line above.
      const explained = /\/\/|\/\*/.test(code) || /\/\/ /.test(lines[line - 1])
        || /^\s*(\/\/|\*|\/\*)/.test(lines[line - 2] ?? '');
      // A named handler (`.catch(onSearchError)`) is judged where it is written.
      const named = ts.isIdentifier(handler);
      if (!named && !explained && !REPORTS.test(code) && !/\bthrow\b/.test(code)) { quiet.push(`${file}:${line}`); }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return quiet;
}

it('every caught error is reported, thrown on, or explained', () => {
  const files = [...sourceFiles(path.join(ROOT, 'src')), path.join(ROOT, 'App.tsx')];
  const quiet = files.flatMap(file => quietCatches(path.relative(ROOT, file), fs.readFileSync(file, 'utf8')));
  expect(quiet).toEqual([]);
});

it.each([
  ['an empty catch', 'try { a(); } catch {}', 1],
  ['one that only logs', "a().catch(err => console.warn('x', err));", 1],
  ['one that only answers', 'a().catch(() => null);', 1],
  ['one that reports', "a().catch(err => reportHandledError('x', err));", 0],
  ['one that throws on', 'try { a(); } catch (err) { throw err; }', 0],
  ['one that says why', 'try { a(); } catch { /* not there is an answer */ }', 0],
  ['one that says why on its line', 'a().catch(() => null); // not there is an answer', 0],
])('spots %s', (_what, code, found) => {
  expect(quietCatches('x.ts', code)).toHaveLength(found);
});
