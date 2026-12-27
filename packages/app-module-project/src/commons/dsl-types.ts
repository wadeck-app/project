/**
 * Response types of the http sources of the views (`response: <Type>`; `app-core-cli check` compiles the bound props against them).
 * Only re-exports: the routes of the backend declare the types and build their answers with them, so route and view share one type.
 */
export type { DeletedResponse, DetailResponse, ProjectsResponse, RelatedResponse, SlotViews, TreeResponse } from '../backend/http/responses.js';
