import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type Database from 'better-sqlite3';
import { openDatabase } from './db';
import {
  createCollectionNode,
  createRequest,
  getCollectionTree,
  getCollectionVariables,
  getOrCreateDefaultWorkspace,
  setCollectionVariables,
} from './repository';
import { applyWorkspaceFolder, findWorkspaceCredentials, workspaceFolderFiles } from './workspaceFolder';
import { exportNative } from '../export/nativeExport';
import { importNative, validateNativeExport } from '../import/nativeImport';
import { importPostmanCollection } from '../import/postmanCollection';
import { runnableRequestsFromExport } from '../runner/exportRunner';
import { runCollection } from '../runner/collectionRunner';
import { emptyScopes, type NativeExportDocument, type RequestConfig } from '../types';

// A top-level collection's own variables: stored, exported and imported, carried by workspace
// folders, imported from Postman, and resolved for its requests between the environment and the workspace.

let server: http.Server;
let baseUrl: string;
const seen: string[] = [];
beforeAll(async () => {
  server = http.createServer((req, res) => {
    seen.push(req.url ?? '');
    res.end('ok');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

const config = (url: string): RequestConfig => ({
  id: '',
  name: 'R',
  method: 'GET',
  url,
  params: [],
  headers: [],
  body: { mode: 'none' },
  auth: { type: 'none' },
});

/** A collection with variables, a folder in it, and a request in the folder. */
function fixture(db: Database.Database) {
  const { workspace } = getOrCreateDefaultWorkspace(db);
  const collection = createCollectionNode(db, {
    workspaceId: workspace.id,
    parentFolderId: null,
    name: 'Shop',
    kind: 'collection',
  });
  const folder = createCollectionNode(db, {
    workspaceId: workspace.id,
    parentFolderId: collection.id,
    name: 'Items',
    kind: 'folder',
  });
  createRequest(db, { collectionId: folder.id, name: 'Item', config: config('{{baseUrl}}/items/{{id}}') });
  setCollectionVariables(db, collection.id, { baseUrl: 'http://shop', id: '7', apiToken: 'tok-123' });
  return { workspace, collection, folder };
}

const SCRIPT = [
  "pm.test('collection', () => pm.expect(pm.collectionVariables.get('which')).to.eql('a'));",
  "pm.test('environment first', () => pm.expect(pm.variables.get('who')).to.eql('environment'));",
].join('\n');

describe('collection variables', () => {
  it('are kept on a top-level collection, read from its folders, and cleared when empty', () => {
    const db = openDatabase(':memory:');
    const { workspace, collection, folder } = fixture(db);
    expect(getCollectionVariables(db, folder.id)).toEqual({ baseUrl: 'http://shop', id: '7', apiToken: 'tok-123' });
    const tree = getCollectionTree(db, workspace.id).find((n) => n.id === collection.id)!;
    expect(tree.variables).toMatchObject({ id: '7' });
    expect(tree.children[0].variables).toBeUndefined();
    expect(() => setCollectionVariables(db, folder.id, { x: '1' })).toThrow(/top-level collection/);

    setCollectionVariables(db, collection.id, {});
    expect(getCollectionVariables(db, folder.id)).toEqual({});
    expect(getCollectionTree(db, workspace.id).find((n) => n.id === collection.id)!.variables).toBeUndefined();
  });

  it('go with an export (secret-named values blanked unless asked), a folder exported alone too, and come back on import', () => {
    const db = openDatabase(':memory:');
    const { workspace, collection, folder } = fixture(db);
    const stripped = exportNative(
      db,
      workspace.id,
      { scope: 'collection', nodeId: collection.id },
      { includeSecrets: false, environmentIds: [] },
    );
    expect(stripped.collections[0].variables).toEqual({ baseUrl: 'http://shop', id: '7', apiToken: '' });

    const full = exportNative(
      db,
      workspace.id,
      { scope: 'collection', nodeId: folder.id },
      { includeSecrets: true, environmentIds: [] },
    );
    expect(full.collections[0].name).toBe('Items');
    expect(full.collections[0].variables).toEqual({ baseUrl: 'http://shop', id: '7', apiToken: 'tok-123' });

    const other = openDatabase(':memory:');
    const { workspace: target } = getOrCreateDefaultWorkspace(other);
    const doc = validateNativeExport(JSON.parse(JSON.stringify(full)));
    const result = importNative(other, target.id, doc, { includeScripts: true, includeEnvironments: true });
    expect(getCollectionVariables(other, result.collections[0].id)).toEqual(full.collections[0].variables);
  });

  it('are left out of an export when there are none, and an export without them still imports', () => {
    const db = openDatabase(':memory:');
    const { workspace, collection } = fixture(db);
    setCollectionVariables(db, collection.id, {});
    const doc = exportNative(
      db,
      workspace.id,
      { scope: 'collection', nodeId: collection.id },
      { includeSecrets: true, environmentIds: [] },
    );
    expect('variables' in doc.collections[0]).toBe(false);
    expect(() =>
      validateNativeExport({ ...doc, collections: [{ ...doc.collections[0], variables: { a: 1 } }] }),
    ).toThrow(/collections\[0\]\.variables\.a/);
  });

  it('are carried by a workspace folder, and a secret-named value is a credential finding', () => {
    const db = openDatabase(':memory:');
    const { workspace, collection } = fixture(db);
    const files = workspaceFolderFiles(db, workspace.id);
    expect(JSON.parse(files[`collections/${collection.id}.json`]).variables).toMatchObject({ id: '7' });
    expect(findWorkspaceCredentials(files)).toContainEqual(
      expect.objectContaining({ file: `collections/${collection.id}.json`, field: 'variables.apiToken' }),
    );

    const other = openDatabase(':memory:');
    applyWorkspaceFolder(other, files);
    expect(getCollectionVariables(other, collection.id)).toMatchObject({ baseUrl: 'http://shop', id: '7' });

    const cleared = JSON.parse(files[`collections/${collection.id}.json`]);
    delete cleared.variables;
    applyWorkspaceFolder(other, { ...files, [`collections/${collection.id}.json`]: JSON.stringify(cleared) });
    expect(getCollectionVariables(other, collection.id)).toEqual({});
  });

  it("are imported from a Postman collection's variable list (enabled ones, values as text)", () => {
    const db = openDatabase(':memory:');
    const { workspace } = getOrCreateDefaultWorkspace(db);
    const { collectionId } = importPostmanCollection(db, workspace.id, {
      info: { name: 'Postman' },
      item: [],
      variable: [
        { key: 'baseUrl', value: 'http://pm' },
        { key: 'retries', value: 3 },
        { key: 'off', value: 'x', disabled: true },
        { key: 'empty' },
        { value: 'no key' },
      ],
    });
    expect(getCollectionVariables(db, collectionId)).toEqual({ baseUrl: 'http://pm', retries: '3', empty: '' });
  });

  it('resolve for its requests after the environment, and each collection with its own', async () => {
    const doc: NativeExportDocument = {
      format: 'jtaak-export',
      version: 1,
      scope: 'workspace',
      exportedAt: '',
      secretsStripped: false,
      environments: [],
      collections: [
        {
          name: 'A',
          category: 'api',
          variables: { baseUrl, which: 'a', who: 'collection' },
          folders: [],
          items: [
            {
              type: 'request',
              name: 'One',
              config: { ...config('{{baseUrl}}/{{which}}/{{who}}'), testScript: SCRIPT },
            },
          ],
        },
        {
          name: 'B',
          category: 'api',
          variables: { baseUrl, which: 'b' },
          folders: [
            {
              name: 'F',
              folders: [],
              items: [{ type: 'request', name: 'Two', config: config('{{baseUrl}}/{{which}}') }],
            },
          ],
          items: [],
        },
      ],
    };
    const { requests } = runnableRequestsFromExport(doc);
    expect(requests.map((r) => r.collectionVariables?.which)).toEqual(['a', 'b']);

    seen.length = 0;
    const report = await runCollection(requests, { ...emptyScopes(), environment: { who: 'environment' } });
    expect(report.requestsFailedToSend).toBe(0);
    expect(seen).toEqual(['/a/environment', '/b']);
    // Its scripts read them too, under the environment, as in Postman.
    expect(report.passedAssertions).toBe(2);
    expect(report.failedAssertions).toBe(0);
  });
});
