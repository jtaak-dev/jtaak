// Explicit named re-exports, not `export *`: under the CommonJS build,
// `export *` compiles to a runtime copy-loop that bundlers' static export
// analysis (Vite/esbuild's CJS interop) can't see through, which breaks
// named ESM imports of these values from bundled browser code. `export { X } from`
// compiles to a directly analyzable per-property getter instead.
export type {
  HttpMethod,
  FormField,
  KeyValue,
  RequestBody,
  ScriptIteration,
  ResponseExample,
  ResponseExampleSummary,
  ApiSpec,
  NativeExportSpec,
  WebSocketMock,
  McpServerMock,
  ApiSpecKind,
  ApiSpecSummary,
  RequestSource,
  ExampleRequest,
  ExampleMatch,
  NativeExportExample,
  AuthConfig,
  OAuth2Config,
  OAuth2GrantType,
  OAuth2Token,
  ClientCertificate,
  NetworkSettings,
  ProxyConfig,
  RequestConfig,
  ConnectionTls,
  ExecutedResponse,
  TlsCertificateSummary,
  RequestTimingPhases,
  Protocol,
  StreamingProtocol,
  StreamEvent,
  StreamHandle,
  SseMessage,
  WebSocketProtocolConfig,
  WebSocketMessage,
  WebSocketConnection,
  GrpcProtocolConfig,
  GrpcFieldSummary,
  GrpcMessageSummary,
  GrpcMethodSummary,
  GrpcServiceSummary,
  GrpcProtoSummary,
  GrpcUnaryResult,
  GrpcStreamHandle,
  GrpcStreamMessage,
  GrpcStreamStatus,
  MessagingProtocol,
  MessagingConnection,
  MessagingSubscription,
  MessagingPublish,
  MessagingPublishResult,
  MessagingMessage,
  MessagingStreamHandle,
  MqttProtocolConfig,
  SocketIoProtocolConfig,
  NatsProtocolConfig,
  AmqpProtocolConfig,
  KafkaProtocolConfig,
  McpTransportKind,
  McpProtocolConfig,
  McpServerInfo,
  McpInitializeResult,
  McpToolSummary,
  McpResourceSummary,
  McpPromptArgumentSummary,
  McpPromptSummary,
  McpContentBlock,
  McpToolCallResult,
  McpResourceContent,
  McpPromptMessage,
  McpPromptResult,
  McpServerConnection,
  JsonRpcRequest,
  JsonRpcNotification,
  JsonRpcResponse,
  GraphQlProtocolConfig,
  SoapProtocolConfig,
  GraphQlFieldSummary,
  GraphQlTypeSummary,
  GraphQlSchemaSummary,
  VariableScope,
  Workspace,
  CollectionNodeKind,
  CollectionCategory,
  CollectionNode,
  SavedRequestSummary,
  SavedRequest,
  CollectionTreeNode,
  ConnectionTreeNode,
  Environment,
  AssertionResult,
  HistoryEntryInput,
  HistoryEntrySummary,
  HistoryEntry,
  HistoryQuery,
  ScriptLogEntry,
  RequestRunResult,
  CollectionRunItemResult,
  CollectionRunReport,
  ImportResult,
  CodegenLanguage,
  ExportScope,
  NativeExportItem,
  NativeExportFolder,
  NativeExportCollection,
  NativeExportEnvironment,
  NativeExportDocument,
  NativeExportGenerator,
  NativeExportTarget,
  NativeExportOptions,
  NativeImportPreview,
  NativeImportOptions,
  NativeImportResult,
  EngineProfile,
  EnvironmentUpdates,
  WorkspaceFolderFiles,
  WorkspaceFolderChanges,
  WorkspaceCredentialFinding,
  WorkspaceItemKind,
  WorkspaceMergeConflict,
  WorkspaceMergeNote,
  WorkspaceMergeResult,
  WorkspaceMergeChoices,
} from './types.js';
export { emptyScopes, DEFAULT_ENGINE_PROFILE, NATIVE_EXPORT_VERSION, MESSAGING_PROTOCOLS } from './types.js';

export { executeRequest, buildRequestHeaders, type ExecuteOptions } from './request/executor.js';
export { proxyFromEnvironment, proxyFor, hostMatches } from './request/network.js';
export { openStream } from './request/streamExecutor.js';
export type { McpStreamHandle } from './request/mcp.js';

export type { FetchGraphQlSchemaOptions } from './graphql/introspection.js';
export { fetchGraphQlSchema, clearGraphQlSchemaCache } from './graphql/introspection.js';

export { parseGrpcProto, clearGrpcProtoCache, summarizeGrpcSchema } from './request/grpcProto.js';
export { executeGrpcUnaryCall, grpcServerMethod, type GrpcServerMethod } from './request/grpc.js';
export { reflectGrpcServer, type GrpcReflectionResult } from './request/grpcReflection.js';
export { probeTls, type ProbeTlsOptions } from './request/tlsProbe.js';

export { resolveVariables, resolveDeep, findVariables, type VariableReference } from './variables/resolver.js';
export { parseSetCookie, type SetCookie } from './request/cookies.js';
export {
  soapAsHttp,
  soapEnvelopeTemplate,
  parseSoapFault,
  SOAP_ENVELOPE_NAMESPACES,
  type SoapFault,
} from './request/soap.js';
export {
  aiCost,
  aiModelPrice,
  aiStreamText,
  aiUsage,
  type AiModelPrice,
  type AiStreamFormat,
  type AiStreamText,
  type AiUsage,
} from './request/aiStream.js';
export { CookieJar, type CookieKey, type StoredCookie } from './request/cookieJar.js';
export { parseDigestChallenge, digestAuthorization, type DigestChallenge, type DigestInput } from './request/digest.js';
export {
  MemoryOAuth2TokenStore,
  oauth2TokenKey,
  isOAuth2TokenValid,
  createPkce,
  buildAuthorizationUrl,
  fetchClientCredentialsToken,
  fetchPasswordToken,
  refreshOAuth2Token,
  authorizeInBrowser,
  getOAuth2Token,
  type OAuth2TokenStore,
  type OAuth2RequestOptions,
  type BrowserAuthorizationOptions,
  type GetOAuth2TokenOptions,
} from './request/oauth2.js';
export { sqliteOAuth2TokenStore, clearOAuth2Tokens } from './storage/oauth2Tokens.js';
export {
  listCookies,
  saveCookie,
  deleteCookie,
  clearCookies,
  loadCookieJar,
  saveCookieJar,
} from './storage/cookies.js';
export { applyEnvironmentUpdates, diffEnvironment } from './variables/environmentUpdates.js';

export type {
  ScriptContext,
  ScriptCookie,
  ScriptStreamMessage,
  ScriptResponse,
  ScriptRunResult,
} from './scripting/sandbox.js';
export { preloadScriptEngine, runScript, ScriptSession, type ScriptSessionOptions } from './scripting/sandbox.js';
export { runRequestWithScripts, type RunRequestOptions } from './scripting/runRequest.js';
export { unsupportedPostmanCalls, SUPPORTED_PM_API } from './scripting/postman.js';
export {
  runConnectionTests,
  CONNECTION_TEST_MESSAGE_LIMIT,
  CONNECTION_TEST_DATA_LIMIT,
  type ConnectionTestInput,
  type ConnectionTestResult,
} from './scripting/connectionTests.js';

export type { RunnableRequest } from './runner/collectionRunner.js';
export { runCollection, scopesForRequest, type RunCollectionOptions } from './runner/collectionRunner.js';
export {
  runnableRequestsFromExport,
  type ExportedRequest,
  type ExportRequestSelection,
} from './runner/exportRunner.js';
export { junitReport, type JunitOptions } from './runner/junit.js';

export { CODEGEN_LANGUAGES, generateSnippet } from './codegen/snippets.js';

export { parseCurlCommand } from './import/curl.js';
export { importPostmanCollection } from './import/postmanCollection.js';
export { importPostmanEnvironment } from './import/postmanEnvironment.js';
export {
  importOpenApi,
  parseOpenApiText,
  resolveOpenApiRefs,
  openApiOperation,
  openApiResponseExamples,
  openApiStatus,
  reasonPhrase,
  type ImportOpenApiOptions,
  type OpenApiDocument,
  type OpenApiOperation,
  type OpenApiResponse,
  type OpenApiMediaType,
  type OpenApiSchema,
} from './import/openApi.js';
export {
  importWsdl,
  loadWsdl,
  readWsdlDocument,
  wsdlRequests,
  type LoadWsdlOptions,
  type WsdlImport,
  type WsdlSource,
} from './import/wsdl.js';
export { exportNative, serializeNativeExport, isSecretName } from './export/nativeExport.js';
export { importNative, isNativeExport, previewNativeImport, validateNativeExport } from './import/nativeImport.js';
export { adaptNativeExport } from './import/adaptNativeExport.js';
export { rewriteScriptNamespace } from './scripting/scriptNamespace.js';
export { exampleRequestFrom, defaultExampleMatch, exampleQueryNames } from './request/exampleRequest.js';
export { SSE_CONTENT_TYPE, sseExampleBlocks, sseExampleBody } from './request/sseExample.js';
export {
  GRPC_STREAM_CONTENT_TYPE,
  grpcStreamExampleBody,
  grpcStreamRules,
  isGrpcStreamExample,
  readGrpcStreamExample,
  withGrpcStreamRules,
  type GrpcStreamExample,
  type GrpcStreamKind,
  type GrpcStreamRule,
  type GrpcStreamStep,
} from './request/grpcStreamExample.js';

export { openDatabase } from './storage/db.js';
export { DatabaseTooNewError, schemaVersion } from './storage/migrations.js';
export {
  DEFAULT_HISTORY_BODY_LIMIT,
  addHistoryEntry,
  listHistory,
  getHistoryEntry,
  deleteHistoryEntry,
  clearHistory,
  pruneHistory,
  latestHistoryResponses,
} from './storage/history.js';
export {
  createResponseExample,
  listResponseExamples,
  listWorkspaceResponseExamples,
  listWorkspaceResponseExamplesFull,
  getResponseExample,
  renameResponseExample,
  updateResponseExample,
  deleteResponseExample,
  type ResponseExampleInput,
  type ResponseExampleChanges,
} from './storage/examples.js';
export {
  saveApiSpec,
  listApiSpecs,
  listWorkspaceApiSpecs,
  getApiSpec,
  findApiSpec,
  deleteApiSpec,
  type ApiSpecInput,
} from './storage/specs.js';

export {
  listWorkspaces,
  createWorkspace,
  getOrCreateDefaultWorkspace,
  getWorkspace,
  openWorkspace,
  renameWorkspace,
  deleteWorkspace,
  resetWorkspace,
  DEFAULT_WORKSPACE_NAME,
  createCollectionNode,
  renameCollectionNode,
  setCollectionVariables,
  getCollectionVariables,
  deleteCollectionNode,
  moveCollectionNode,
  reorderCollectionNodes,
  createRequest,
  updateRequest,
  deleteRequest,
  getRequest,
  renameRequest,
  moveRequest,
  reorderRequests,
  listRequestsForNode,
  listEnvironments,
  getEnvironment,
  createEnvironment,
  renameEnvironment,
  updateEnvironmentVariables,
  setEnvironmentSecrets,
  deleteEnvironment,
  getCollectionTree,
  getWebSocketTree,
  getMcpTree,
  listWebSocketConnections,
  getWebSocketConnection,
  createWebSocketConnection,
  renameWebSocketConnection,
  updateWebSocketConnection,
  deleteWebSocketConnection,
  moveWebSocketConnection,
  reorderWebSocketConnections,
  listMcpServerConnections,
  getMcpServerConnection,
  setMcpServerMock,
  setWebSocketMock,
  createMcpServerConnection,
  renameMcpServerConnection,
  updateMcpServerConnection,
  deleteMcpServerConnection,
  moveMcpServerConnection,
  reorderMcpServerConnections,
  getMessagingTree,
  listMessagingConnections,
  getMessagingConnection,
  createMessagingConnection,
  renameMessagingConnection,
  updateMessagingConnection,
  deleteMessagingConnection,
  moveMessagingConnection,
  reorderMessagingConnections,
  COLLECTION_CATEGORIES,
} from './storage/repository.js';
export {
  WORKSPACE_FOLDER_VERSION,
  WorkspaceFolderError,
  workspaceFolderFiles,
  applyWorkspaceFolder,
  findWorkspaceCredentials,
  readWorkspaceFolder,
  writeWorkspaceFolder,
  type WorkspaceFolderErrorReason,
} from './storage/workspaceFolder.js';
export { mergeWorkspaceFolders, resolveWorkspaceMerge } from './storage/workspaceMerge.js';
