import React from 'react';

/**
 * US-EDIT-023 AC9 — model-written text is plain text only. React escapes string children, so markup,
 * markdown links and bare URLs stay literal; never route this through innerHTML or a markdown renderer.
 */
export function AssistantText({ text, className }: { text: string; className?: string }) {
  return <span className={className ?? 'v3-assistant-text'}>{text}</span>;
}
