/** Quick edit runs element-level suggestions; the panel only asks it to (one surface owns each element edit). */
export const QUICK_EDIT_RUN_EVENT = 'v3:quick-edit-run';
export type QuickEditRunDetail = { elementId: string; option: string };
